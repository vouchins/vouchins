import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyJobsAccess } from "@/lib/jobs/auth-guard";
import { fetchFreehireJobs } from "@/lib/jobs/freehire-client";
import {
  fetchLiveAtsJobs,
  evaluateJobMatch,
  detectExperienceLevel,
  detectWorkMode,
  isLocationMatch,
  LOCATION_ALIASES,
  NormalizedAtsJob,
  COMMON_TECH_TAXONOMY,
  containsSkill,
  isValidGeographicLocation,
  CandidateMatchingContext,
  detectRoleDomain,
  isSameCompany,
  buildPostgrestLocationFilter,
  extractCanonicalResumeSkills,
} from "@/lib/jobs/ats-client";
import { getActiveResumeRow } from "@/lib/jobs/active-resume";
import { getCuratedInsiders } from "@/lib/jobs/corporate-insiders";
import { cleanJobApplyUrl, isValidJobUrl } from "@/lib/jobs/url-cleaner";
import {
  buildCandidateProfile,
  rankMatchedJobs,
  scoreJobV2,
} from "@/lib/jobs/matching-v2";

export const dynamic = "force-dynamic";

const JOB_LIST_COLUMNS =
  "id, title, company_name, company_logo, location, job_type, experience_level, category, salary_range, description, requirements, external_apply_url, ai_extracted_metadata, created_at";

const JOB_POOL_LIGHT_COLUMNS =
  "id, title, company_name, company_logo, location, job_type, experience_level, category, salary_range, requirements, external_apply_url, ai_extracted_metadata, created_at";

const INSIDER_CACHE_TTL_MS = 60_000;
let insiderCache: { expiresAt: number; countMap: Record<string, number> } | null = null;

async function getCompanyInsiderCountMap(): Promise<Record<string, number>> {
  const now = Date.now();
  if (insiderCache && insiderCache.expiresAt > now) {
    return insiderCache.countMap;
  }

  const countMap: Record<string, number> = {};
  const { data: companiesData } = await supabaseAdmin
    .from("companies")
    .select("id, name");

  if (companiesData && companiesData.length > 0) {
    const { data: verifiedUsers } = await supabaseAdmin
      .from("users")
      .select("company_id")
      .eq("is_verified", true)
      .not("company_id", "is", null);

    if (verifiedUsers) {
      const countPerCompanyId = new Map<string, number>();
      for (const u of verifiedUsers) {
        if (u.company_id) {
          countPerCompanyId.set(u.company_id, (countPerCompanyId.get(u.company_id) || 0) + 1);
        }
      }
      for (const c of companiesData) {
        const count = countPerCompanyId.get(c.id) || 0;
        if (count > 0 && c.name) {
          countMap[c.name.toLowerCase()] = count;
        }
      }
    }
  }

  insiderCache = { expiresAt: now + INSIDER_CACHE_TTL_MS, countMap };
  return countMap;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const queryStr = searchParams.get("q") || "";
    const targetJobId = searchParams.get("id")?.trim() || "";
    const category = searchParams.get("category") || "all";
    const jobType = searchParams.get("job_type") || "all";
    const experienceLevel = searchParams.get("experience_level") || "all";
    const locationParam = searchParams.get("location") || "";
    const workModeParam = (searchParams.get("work_mode") || searchParams.get("workMode") || "all").toLowerCase();
    const skillsParam = searchParams.get("skills") || "";
    const companiesParam = searchParams.get("companies") || "";
    const sortParam = searchParams.get("sort") || "relevance"; // "relevance" | "date"
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
    const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "50", 10), 5), 100);
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const selectedCompanies =
      companiesParam && companiesParam !== "all"
        ? companiesParam.split(",").map((c) => c.trim()).filter(Boolean)
        : [];

    // 1. Resolve candidate skills, seniority, role, company, and preferred location from query or user profile / master resume
    const currentRoleParam = searchParams.get("current_role") || searchParams.get("role") || "";
    const currentCompanyParam = searchParams.get("current_company") || searchParams.get("company") || "";
    const isWorkingParam = searchParams.get("is_working");

    let candidateCurrentRole = currentRoleParam.trim();
    let candidateCurrentCompany = currentCompanyParam.trim();
    let isCurrentlyWorking = isWorkingParam !== null ? isWorkingParam === "true" : false;

    let candidateSkills: string[] = skillsParam
      ? skillsParam.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    let detectedSeniority = experienceLevel !== "all" ? experienceLevel : "Senior";
    let candidateLocation =
      locationParam && locationParam !== "all" && isValidGeographicLocation(locationParam)
        ? locationParam.trim()
        : "";
    const explicitAllLocations = locationParam.trim().toLowerCase() === "all";
    let hasMasterResume = false;
    let isAuthenticated = false;
    let candidateExtractedProfile: any = null;
    let latestResumeDoc: any = null;
    let authUserId: string | undefined;

    try {
      const authCheck = await verifyJobsAccess(request);
      if (authCheck.allowed && authCheck.userId) {
        isAuthenticated = true;
        authUserId = authCheck.userId;
        // Fetch user registered city/company and active resume in parallel
        const [{ data: userData }, { row: latestResume, error: resumeErr }] = await Promise.all([
          supabaseAdmin
            .from("users")
            .select("city, company_id, company:companies(name)")
            .eq("id", authCheck.userId)
            .maybeSingle(),
          getActiveResumeRow(supabaseAdmin, authCheck.userId),
        ]);

        if (!explicitAllLocations && !candidateLocation && userData?.city?.trim() && isValidGeographicLocation(userData.city)) {
          candidateLocation = userData.city.trim();
        }

        const userRegisteredCompany = (userData as any)?.company?.name?.trim() || "";
        if (!candidateCurrentCompany && userRegisteredCompany) {
          candidateCurrentCompany = userRegisteredCompany;
        }

        if (resumeErr) {
          console.error("Active resume lookup error in /api/jobs:", resumeErr);
          return NextResponse.json({ error: "Failed to load active resume" }, { status: 500 });
        }

        if (latestResume?.document_schema) {
          hasMasterResume = true;
          const docSchema = latestResume.document_schema;
          latestResumeDoc = docSchema;
          if (docSchema.extractedProfile) {
            candidateExtractedProfile = docSchema.extractedProfile;
            if (!candidateCurrentRole && docSchema.extractedProfile.currentJobTitle?.trim()) {
              candidateCurrentRole = docSchema.extractedProfile.currentJobTitle.trim();
            }
            if (!candidateCurrentCompany && docSchema.extractedProfile.currentCompany?.trim()) {
              candidateCurrentCompany = docSchema.extractedProfile.currentCompany.trim();
            }
            if (!explicitAllLocations && !candidateLocation && docSchema.extractedProfile.location?.trim() && isValidGeographicLocation(docSchema.extractedProfile.location)) {
              candidateLocation = docSchema.extractedProfile.location.trim();
            }
          }

          // If location is still not set, fallback to resume contact location
          if (!explicitAllLocations && !candidateLocation && docSchema.contact?.location?.trim() && isValidGeographicLocation(docSchema.contact.location)) {
            candidateLocation = docSchema.contact.location.trim();
          }

          // Extract candidate's current or last role & company from work experience
          if (Array.isArray(docSchema.experience) && docSchema.experience.length > 0) {
            // Find active/current position if candidate is still working there
            const currentExp = docSchema.experience.find(
              (e: any) => e.isCurrent === true || /\b(present|current)\b/i.test(e.endDate || "")
            );

            if (currentExp && currentExp.roleTitle?.trim()) {
              if (!candidateCurrentRole) candidateCurrentRole = currentExp.roleTitle.trim();
              if (!candidateCurrentCompany && currentExp.company?.trim()) {
                candidateCurrentCompany = currentExp.company.trim();
              }
              if (isWorkingParam === null) isCurrentlyWorking = true;
            } else {
              // Last company / most recent experience entry if not currently working
              const latestExp = docSchema.experience[0];
              if (latestExp?.roleTitle?.trim()) {
                if (!candidateCurrentRole) candidateCurrentRole = latestExp.roleTitle.trim();
                if (!candidateCurrentCompany && latestExp.company?.trim()) {
                  candidateCurrentCompany = latestExp.company.trim();
                }
                if (isWorkingParam === null) isCurrentlyWorking = false;
              }
            }
          }

          if (!candidateCurrentRole && docSchema.targetJobTitle?.trim()) {
            candidateCurrentRole = docSchema.targetJobTitle.trim();
          }

          // Database Master Resume is authoritative for authenticated users; ignore ?skills=
          candidateSkills = extractCanonicalResumeSkills(docSchema, 150);

          // Automatically detect candidate seniority from current role, latest job title, or experience breadth
          if (experienceLevel === "all") {
            const roleForSeniority = candidateCurrentRole || docSchema.experience?.[0]?.roleTitle;
            if (roleForSeniority) {
              detectedSeniority = detectExperienceLevel(roleForSeniority);
              if (detectedSeniority === "Mid" && Array.isArray(docSchema.experience) && docSchema.experience.length >= 3) {
                detectedSeniority = "Senior";
              }
            } else if (Array.isArray(docSchema.experience) && docSchema.experience.length === 0) {
              detectedSeniority = "Entry";
            }
          }
        }
      }
    } catch (authErr) {
      console.warn("User candidate profile resolution note:", authErr);
    }

    if (experienceLevel === "all" && candidateCurrentRole && detectedSeniority === "Senior") {
      detectedSeniority = detectExperienceLevel(candidateCurrentRole);
    }

    const candidateProfileV2 = buildCandidateProfile(latestResumeDoc, {
      userId: authUserId,
      explicitSkills: !hasMasterResume ? candidateSkills : undefined,
      fallbackLocation: candidateLocation,
      fallbackRole: candidateCurrentRole,
      fallbackCompany: candidateCurrentCompany,
      isStillWorking: isCurrentlyWorking,
    });
    if (hasMasterResume && candidateProfileV2.canonicalSkills.length > 0) {
      candidateSkills = candidateProfileV2.canonicalSkills;
    }

    // 2. Fetch active jobs from Supabase database within 30 days (1 month)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    let rawDbJobs: any[] = [];

    // Extract top core tech keywords from candidateSkills and current/last role to build a skill-targeted query
    const skillKeywords: string[] = [];
    if (candidateCurrentRole) {
      const roleDomain = detectRoleDomain(candidateCurrentRole);
      if (roleDomain === 'frontend' && !skillKeywords.includes('Frontend')) skillKeywords.push('Frontend');
      if (roleDomain === 'backend' && !skillKeywords.includes('Backend')) skillKeywords.push('Backend');
      if (roleDomain === 'devops_sre' && !skillKeywords.includes('DevOps')) skillKeywords.push('DevOps');
      if (roleDomain === 'data_ai' && !skillKeywords.includes('Data')) skillKeywords.push('Data');
      if (roleDomain === 'mobile' && !skillKeywords.includes('Mobile')) skillKeywords.push('Mobile');
      if (roleDomain === 'qa_sdet' && !skillKeywords.includes('QA')) skillKeywords.push('QA');
      if (roleDomain === 'product' && !skillKeywords.includes('Product')) skillKeywords.push('Product');
    }

    for (const s of candidateSkills) {
      const lower = s.toLowerCase();
      if (lower.includes('react') && !skillKeywords.includes('React')) skillKeywords.push('React');
      if ((lower.includes('front') || lower.includes('ui')) && !skillKeywords.includes('Frontend')) skillKeywords.push('Frontend');
      if (lower.includes('javascript') && !skillKeywords.includes('JavaScript')) skillKeywords.push('JavaScript');
      if (lower.includes('typescript') && !skillKeywords.includes('TypeScript')) skillKeywords.push('TypeScript');
      if (lower.includes('node') && !skillKeywords.includes('Node')) skillKeywords.push('Node');
      if (lower.includes('python') && !skillKeywords.includes('Python')) skillKeywords.push('Python');
      if (lower.includes('java') && !lower.includes('script') && !skillKeywords.includes('Java')) skillKeywords.push('Java');
      if ((lower.includes('golang') || lower === 'go') && !skillKeywords.includes('Go')) skillKeywords.push('Go');
    }

    let skillOrFilter = '';
    if (skillKeywords.length > 0) {
      const parts: string[] = [];
      for (const kw of skillKeywords.slice(0, 4)) {
        parts.push(`title.ilike."%${kw}%"`);
        parts.push(`requirements.ilike."%${kw}%"`);
      }
      skillOrFilter = parts.join(',');
    }

    // When the user explicitly searches by keyword, respect the keyword as the primary directive.
    // Do not restrict keyword search results by background resume skills.
    const isKeywordSearch = Boolean(queryStr.trim());
    const effectiveSkillFilter = isKeywordSearch ? '' : skillOrFilter;

    const activeLocation = (locationParam && locationParam !== 'all')
      ? locationParam.trim()
      : (candidateLocation && candidateLocation.toLowerCase() !== 'all')
      ? candidateLocation.trim()
      : '';

    const locationOrFilter = activeLocation ? buildPostgrestLocationFilter(activeLocation) : '';
    const locFilterWithRemote = locationOrFilter
      ? (workModeParam === 'onsite'
          ? locationOrFilter
          : `${locationOrFilter},location.ilike."%remote%",location.ilike."%anywhere%"`)
      : '';

    // Collect all compound OR filter groups to combine into a single coherent PostgREST boolean clause.
    // In PostgREST, multiple separate .or() calls overwrite each other. Combining them via and(or(...),or(...))
    // guarantees that Search AND Location AND Company AND Skills are all honored simultaneously.
    const compoundOrGroups: string[] = [];

    // Search query group (avoid full-body description ILIKE scans that cause sequential scans/timeouts)
    if (queryStr.trim()) {
      const cleanQ = queryStr.trim().replace(/["%,]/g, "");
      const words = cleanQ.split(/\s+/).filter((w) => w.length > 1);
      const searchParts: string[] = [
        `title.ilike."%${cleanQ}%"`,
        `company_name.ilike."%${cleanQ}%"`,
        `category.ilike."%${cleanQ}%"`,
        `requirements.ilike."%${cleanQ}%"`,
      ];

      if (words.length > 1) {
        const orderedWildcard = words.join("%");
        const reversedWildcard = [...words].reverse().join("%");
        searchParts.push(`title.ilike."%${orderedWildcard}%"`);
        searchParts.push(`title.ilike."%${reversedWildcard}%"`);
      }

      if (/\bsoftware\s+developer\b/i.test(cleanQ)) {
        searchParts.push(`title.ilike."%software engineer%"`);
        searchParts.push(`title.ilike."%software development engineer%"`);
      } else if (/\bsoftware\s+engineer\b/i.test(cleanQ)) {
        searchParts.push(`title.ilike."%software developer%"`);
      }

      compoundOrGroups.push(searchParts.join(","));
    }

    // Company filter group
    if (selectedCompanies.length > 0) {
      const compFilters = selectedCompanies.map(
        (c) => `company_name.ilike."%${c.replace(/["%,]/g, "")}%"`
      );
      compoundOrGroups.push(compFilters.join(","));
    }

    // Location filter group
    if (locFilterWithRemote) {
      compoundOrGroups.push(locFilterWithRemote);
    }

    // Skill filter group (only when not searching with a specific keyword)
    if (effectiveSkillFilter) {
      compoundOrGroups.push(effectiveSkillFilter);
    }

    // Work mode OR groups (added to compoundOrGroups so they are not overwritten by later .or() calls)
    if (workModeParam === "remote") {
      compoundOrGroups.push("location.ilike.%remote%,location.ilike.%anywhere%,location.ilike.%virtual%");
    } else if (workModeParam === "hybrid") {
      compoundOrGroups.push("location.ilike.%hybrid%");
    }

    const usePoolRetrieval =
      candidateProfileV2.canonicalSkills.length > 0 && sortParam !== "date" && from < 600;
    const poolLimit = 600;

    const buildBaseDbQuery = (withCount = false, lightProjection = false) => {
      const countMode = isKeywordSearch || compoundOrGroups.length > 0 ? "estimated" : "exact";
      let q = supabaseAdmin
        .from("jobs")
        .select(lightProjection ? JOB_POOL_LIGHT_COLUMNS : JOB_LIST_COLUMNS, withCount ? { count: countMode } : undefined)
        .eq("is_active", true);

      if (isAuthenticated) {
        q = q.gte("created_at", thirtyDaysAgo);
      }

      if (category !== "all") {
        q = q.ilike("category", `%${category}%`);
      }
      if (jobType !== "all") {
        q = q.ilike("job_type", `%${jobType.toLowerCase()}%`);
      }
      if (experienceLevel !== "all") {
        q = q.ilike("experience_level", `%${experienceLevel.toLowerCase()}%`);
      }

      if (workModeParam === "onsite") {
        q = q.not("location", "ilike", "%remote%").not("location", "ilike", "%anywhere%");
      }

      if (compoundOrGroups.length === 1) {
        q = q.or(compoundOrGroups[0]);
      } else if (compoundOrGroups.length > 1) {
        q = q.or(`and(${compoundOrGroups.map((g) => `or(${g})`).join(',')})`);
      }

      return q;
    };

    let totalCount = 0;

    if (usePoolRetrieval) {
      let rpcMatchedIds: string[] = [];
      if (typeof (supabaseAdmin as any).rpc === "function") {
        try {
          const locPatterns = activeLocation
            ? [`%${activeLocation}%`, ...(LOCATION_ALIASES[activeLocation.toLowerCase()] || []).map((a) => `%${a}%`), ...(workModeParam === "onsite" ? [] : ["%remote%", "%anywhere%"])]
            : [];
          const compPatterns = selectedCompanies.map((c) => `%${c}%`);
          const { data: rpcRows, error: rpcErr } = await (supabaseAdmin as any).rpc("match_jobs_pool", {
            p_primary_skills: candidateProfileV2.primaryStack,
            p_all_skills: candidateProfileV2.canonicalSkills,
            p_candidate_yoe: candidateProfileV2.totalYoe,
            p_role_domain: candidateProfileV2.roleDomain,
            p_work_mode: workModeParam,
            p_location_patterns: locPatterns,
            p_company_patterns: compPatterns,
            p_search_query: queryStr.trim(),
            p_since: isAuthenticated ? thirtyDaysAgo : null,
            p_pool_limit: poolLimit,
          });
          if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0) {
            rpcMatchedIds = rpcRows.map((r: any) => r.id).filter(Boolean);
          }
        } catch {
          // Graceful fallback if match_jobs_pool RPC is not yet migrated
        }
      }

      if (rpcMatchedIds.length > 0) {
        const [{ data: poolData }, { count: estCount }] = await Promise.all([
          supabaseAdmin
            .from("jobs")
            .select(JOB_POOL_LIGHT_COLUMNS)
            .in("id", rpcMatchedIds),
          buildBaseDbQuery(true, true).limit(1),
        ]);
        rawDbJobs = poolData || [];
        totalCount = typeof estCount === "number" ? estCount : rawDbJobs.length;
      } else {
        const { data: dbData, count: dbCount, error: dbError } = await buildBaseDbQuery(true, true)
          .order("created_at", { ascending: false })
          .range(0, poolLimit - 1);
        if (dbError) {
          console.warn("Error querying DB jobs pool:", dbError);
        }
        rawDbJobs = dbData || [];
        totalCount = typeof dbCount === "number" ? dbCount : rawDbJobs.length;
      }
    } else {
      const { data: dbData, count: dbCount, error: dbError } = await buildBaseDbQuery(true, false)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (dbError) {
        console.warn("Error querying DB jobs with compound filters:", dbError);
      }
      rawDbJobs = dbData || [];
      totalCount = typeof dbCount === "number" ? dbCount : rawDbJobs.length;
    }

    // If a specific job ?id= was requested on page 1 and isn't in the current page slice, fetch and include it
    if (page === 1 && targetJobId && !rawDbJobs.some((j: any) => j.id === targetJobId)) {
      try {
        const { data: targetJob } = await supabaseAdmin
          .from("jobs")
          .select("*")
          .eq("id", targetJobId)
          .maybeSingle();
        if (targetJob) {
          rawDbJobs = [targetJob, ...rawDbJobs];
        }
      } catch (err) {
        console.warn("Could not fetch target job by id:", err);
      }
    }

    // ========================================================================
    // Parallel Live ATS & Freehire Fetchers (Commented per user request)
    // The Supabase database contains 11,000+ active crawled jobs.
    // Uncomment these sections when multi-source parallel live fetching
    // is desired with Vercel Pro.
    // ========================================================================
    /*
    const atsWorkMode =
      workModeParam !== "all"
        ? workModeParam
        : locationParam.toLowerCase().includes("remote")
        ? "remote"
        : "all";

    const [liveAtsJobs, freehireJobs] = await Promise.all([
      fetchLiveAtsJobs({
        skills: candidateSkills,
        seniority: detectedSeniority,
        query: queryStr,
        workMode: atsWorkMode as any,
        location: candidateLocation,
        companies: selectedCompanies,
        limit: Math.min(limit, 60),
      }),
      fetchFreehireJobs(
        {
          skills: candidateSkills,
          seniority: detectedSeniority.toLowerCase() as any,
          workMode: atsWorkMode as any,
          query: queryStr,
          limit: Math.min(limit, 30),
        },
        candidateSkills
      ),
    ]);
    */
    const liveAtsJobs: NormalizedAtsJob[] = [];
    const freehireJobs: any[] = [];

    // 4. Lookup cached verified insider counts in Vouchins
    let companyInsiderCountMap: Record<string, number> = {};
    if (rawDbJobs.length > 0) {
      try {
        companyInsiderCountMap = await getCompanyInsiderCountMap();
      } catch (err) {
        console.warn("Could not calculate company insider counts:", err);
      }
    }

    const getInsiderCount = (compName: string): number => {
      const lower = (compName || "").toLowerCase();
      for (const key of Object.keys(companyInsiderCountMap)) {
        if (lower.includes(key) || key.includes(lower)) {
          if (companyInsiderCountMap[key] > 0) {
            return companyInsiderCountMap[key];
          }
        }
      }
      const curated = getCuratedInsiders(compName);
      if (curated && curated.length > 0) {
        return curated.length;
      }
      return 0;
    };

    // 5. Augment DB jobs with v2 match calculation (skills, YoE, domain, location) and insider counts
    const augmentedDbJobs = rawDbJobs.map((j: any) => {
      const count = getInsiderCount(j.company_name || "");
      const workplaceType = detectWorkMode(j.location || "");
      const matchEvaluation =
        candidateProfileV2.canonicalSkills.length > 0
          ? scoreJobV2(candidateProfileV2, j)
          : evaluateJobMatch(
              {
                title: j.title,
                description: j.description,
                requirements: j.requirements,
                experienceLevel: j.experience_level || j.ai_extracted_metadata?.seniority,
                workplaceType,
                location: j.location,
                companyName: j.company_name,
                aiExtractedMetadata: j.ai_extracted_metadata || null,
              },
              candidateSkills,
              detectedSeniority,
              candidateLocation,
              {
                currentRole: candidateCurrentRole,
                currentCompany: candidateCurrentCompany,
                isStillWorking: isCurrentlyWorking,
                extractedProfile: candidateExtractedProfile,
              }
            );

      return {
        id: j.id,
        title: j.title,
        company_name: j.company_name,
        company_logo: j.company_logo || "",
        location: j.location,
        workplace_type: workplaceType,
        job_type: j.job_type || "Full-time",
        experience_level: j.experience_level || "Mid",
        category: j.category || "Engineering",
        salary_range: j.salary_range || "",
        description: j.description || "",
        requirements: j.requirements || "",
        external_apply_url: cleanJobApplyUrl(j.external_apply_url),
        is_internal: false,
        match_score: matchEvaluation.matchScore,
        match_breakdown: matchEvaluation.matchBreakdown,
        why_you_match: matchEvaluation.whyYouMatch,
        matching_skills: matchEvaluation.matchingSkills,
        missing_skills: matchEvaluation.missingSkills,
        band: (matchEvaluation as any).band,
        yoe_fit: (matchEvaluation as any).yoeFit,
        gates_triggered: (matchEvaluation as any).gatesTriggered,
        tailored_bullet_suggestion: (matchEvaluation as any).tailoredBulletSuggestion,
        is_recommended: candidateProfileV2.canonicalSkills.length > 0 ? matchEvaluation.isRecommended : false,
        insider_count: count,
        created_at: j.created_at,
      };
    });

    // 6. Augment Live ATS jobs with insider counts (commented - see above)
    const augmentedAtsJobs = liveAtsJobs.map((j) => {
      const count = getInsiderCount(j.company_name);
      return {
        ...j,
        external_apply_url: cleanJobApplyUrl(j.external_apply_url),
        insider_count: count,
      };
    });

    // 7. Convert Freehire normalized jobs to DB-compatible jobs (commented - see above)
    const convertedFreehireJobs = freehireJobs.map((fh) => {
      const count = getInsiderCount(fh.companyName);
      return {
        id: fh.id,
        title: fh.title,
        company_name: fh.companyName,
        company_logo: fh.companyLogo,
        location: fh.location,
        job_type: fh.jobType,
        experience_level: fh.experienceLevel,
        salary_range: fh.salaryRange,
        description: fh.description.about,
        requirements: fh.description.qualifications.join("\n"),
        external_apply_url: cleanJobApplyUrl(fh.externalApplyUrl),
        is_internal: false,
        match_score: fh.matchScore,
        match_breakdown: fh.matchBreakdown,
        why_you_match: fh.whyYouMatch,
        matching_skills: fh.matchingSkills,
        missing_skills: fh.missingSkills,
        tailored_bullet_suggestion: fh.tailoredBulletSuggestion,
        is_recommended: fh.isRecommended,
        insider_count: count,
        created_at: new Date().toISOString(),
      };
    });

    // 8. Deduplicate and merge:
    // Internal / DB jobs take primary priority
    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const combined: any[] = [];

    const addJobIfUnique = (job: any) => {
      const url = job.external_apply_url?.trim();
      const titleKey = `${(job.company_name || "").toLowerCase()}-${(job.title || "").toLowerCase()}`;

      // Filter out invalid application URLs
      if (url && !isValidJobUrl(url)) {
        return;
      }

      if (!seenTitles.has(titleKey) && (!url || !seenUrls.has(url))) {
        seenTitles.add(titleKey);
        if (url) seenUrls.add(url);
        combined.push(job);
      }
    };

    // Priority 1: Supabase Database jobs (11,000+ active crawled listings)
    for (const job of augmentedDbJobs) {
      addJobIfUnique(job);
    }

    // Priority 2: Live ATS jobs (commented - see above)
    /*
    for (const job of augmentedAtsJobs) {
      addJobIfUnique(job);
    }
    */

    // Priority 3: Freehire jobs (commented - see above)
    /*
    for (const job of convertedFreehireJobs) {
      addJobIfUnique(job);
    }
    */

    if (totalCount === 0) {
      totalCount = combined.length;
    } else {
      totalCount = Math.max(totalCount, combined.length);
    }

    // 9. Prune stale jobs (> 90 days) and apply workplace mode & location matching
    const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();

    const freshCombined = combined.filter((job) => {
      // Strict 3-month (90-day) pruning check for authenticated feed; unsigned users see all active jobs
      if (isAuthenticated && job.created_at) {
        const jobTime = new Date(job.created_at).getTime();
        if (!isNaN(jobTime) && nowMs - jobTime > ninetyDaysMs) {
          return false;
        }
      }

      // Workplace mode filter check
      if (workModeParam !== "all") {
        const matchesWorkMode = isLocationMatch(
          job.location || "",
          candidateLocation || "all",
          job.workplace_type,
          workModeParam as any
        );
        if (!matchesWorkMode) return false;
      }

      return true;
    });

    // 10. Unified Ranking: Relevant to profile first, ordered recently posted first
    freshCombined.sort((a, b) => {
      if (queryStr.trim()) {
        const q = queryStr.trim().toLowerCase();
        const aTitle = (a.title || "").toLowerCase();
        const bTitle = (b.title || "").toLowerCase();
        const aTitleMatch = aTitle.includes(q);
        const bTitleMatch = bTitle.includes(q);
        if (aTitleMatch && !bTitleMatch) return -1;
        if (!aTitleMatch && bTitleMatch) return 1;

        const aComp = (a.company_name || "").toLowerCase();
        const bComp = (b.company_name || "").toLowerCase();
        const aCompMatch = aComp.includes(q);
        const bCompMatch = bComp.includes(q);
        if (aCompMatch && !bCompMatch) return -1;
        if (!aCompMatch && bCompMatch) return 1;
      }

      if (sortParam === "date") {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (timeB !== timeA) return timeB - timeA;
        return (b.match_score || 0) - (a.match_score || 0);
      }

      // Relevance Tiers:
      // Tier 1: Highly aligned to candidate profile (is_recommended or match_score >= 84)
      // Tier 2: Moderately aligned (match_score >= 74)
      // Tier 3: Domain mismatch / low alignment (< 74)
      const getTier = (job: any): number => {
        if (job.is_recommended || (job.match_score || 0) >= 84) return 1;
        if ((job.match_score || 0) >= 74) return 2;
        return 3;
      };

      const tierA = getTier(a);
      const tierB = getTier(b);

      if (tierA !== tierB) {
        return tierA - tierB;
      }

      // Within the same relevance tier: order by recently posted first
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      const timeDiff = timeB - timeA;

      // If postings differ by more than 1 hour, newer posting takes precedence
      if (Math.abs(timeDiff) > 3600 * 1000) {
        return timeDiff;
      }

      // Within the same hour / batch: evaluate title & domain role relevance
      const computeTitleRelevance = (title: string, compName: string): number => {
        const t = (title || "").toLowerCase();
        let weight = 0;
        for (const kw of skillKeywords) {
          if (t.includes(kw.toLowerCase())) weight += 3;
        }

        if (candidateCurrentRole) {
          const candDomain = detectRoleDomain(candidateCurrentRole);
          const jobDomain = detectRoleDomain(title);
          if (candDomain !== 'general_tech' && jobDomain !== 'general_tech') {
            if (candDomain === jobDomain) {
              weight += 8;
            } else if (
              (candDomain === 'fullstack' && (jobDomain === 'frontend' || jobDomain === 'backend')) ||
              (jobDomain === 'fullstack' && (candDomain === 'frontend' || candDomain === 'backend')) ||
              (candDomain === 'backend' && (jobDomain === 'devops_sre' || jobDomain === 'data_ai')) ||
              (candDomain === 'devops_sre' && (jobDomain === 'security' || jobDomain === 'backend'))
            ) {
              weight += 4;
            } else {
              weight -= 8;
            }
          }
        } else {
          if (t.includes("front-end") || t.includes("frontend") || t.includes("ui")) {
            weight += 4;
          } else if (t.includes("fullstack") || t.includes("full-stack") || t.includes("full stack")) {
            weight += 2;
          }

          // Penalize mismatched titles for candidates with frontend/react background
          const isFrontendCandidate = skillKeywords.some((k) => {
            const lk = k.toLowerCase();
            return lk.includes("react") || lk.includes("front") || lk.includes("ui");
          });

          if (isFrontendCandidate) {
            if (
              t.includes(".net") ||
              (t.includes("java") && !t.includes("script")) ||
              t.includes("pega") ||
              t.includes("automation") ||
              t.includes("relationship manager")
            ) {
              weight -= 4;
            }
          }
        }

        if (candidateCurrentCompany && isSameCompany(compName, candidateCurrentCompany)) {
          weight += isCurrentlyWorking ? 5 : 3;
        }

        return weight;
      };

      const aWeight = computeTitleRelevance(a.title, a.company_name);
      const bWeight = computeTitleRelevance(b.title, b.company_name);
      if (bWeight !== aWeight) {
        return bWeight - aWeight;
      }

      // Match Score tie-breaker
      const scoreDiff = (b.match_score || 0) - (a.match_score || 0);
      if (scoreDiff !== 0) {
        return scoreDiff;
      }

      // Number of Matched Competencies
      const aMatchedCount = Array.isArray(a.matching_skills) ? a.matching_skills.length : 0;
      const bMatchedCount = Array.isArray(b.matching_skills) ? b.matching_skills.length : 0;
      if (bMatchedCount !== aMatchedCount) {
        return bMatchedCount - aMatchedCount;
      }

      // Location preference: Candidate home city over generic remote
      if (candidateLocation && candidateLocation.toLowerCase() !== "all") {
        const aLoc = (a.location || "").toLowerCase();
        const bLoc = (b.location || "").toLowerCase();
        const cLoc = candidateLocation.toLowerCase();
        const aSpecific =
          aLoc.includes(cLoc) ||
          (LOCATION_ALIASES[cLoc] || []).some((al) => !al.includes("remote") && aLoc.includes(al));
        const bSpecific =
          bLoc.includes(cLoc) ||
          (LOCATION_ALIASES[cLoc] || []).some((al) => !al.includes("remote") && bLoc.includes(al));

        if (aSpecific && !bSpecific) return -1;
        if (!aSpecific && bSpecific) return 1;
      }

      return timeDiff;
    });

    let finalCombined =
      candidateProfileV2.canonicalSkills.length > 0 && sortParam !== "date" && !queryStr.trim()
        ? rankMatchedJobs(freshCombined)
        : freshCombined;
    if (selectedCompanies.length > 0) {
      const lowerComps = selectedCompanies.map((c) => c.toLowerCase());
      finalCombined = finalCombined.filter((j) => {
        const comp = (j.company_name || "").toLowerCase();
        return lowerComps.some((c) => comp.includes(c) || c.includes(comp));
      });
    }

    if (page === 1 && targetJobId) {
      const targetIdx = finalCombined.findIndex((j) => j.id === targetJobId);
      if (targetIdx > 0) {
        const [targetItem] = finalCombined.splice(targetIdx, 1);
        finalCombined.unshift(targetItem);
      }
    }

    let finalJobs = usePoolRetrieval
      ? finalCombined.slice(from, to + 1)
      : finalCombined.slice(0, limit);

    // If the ranked pool had fewer unique rows than `from` while more DB rows exist,
    // seamlessly continue into offset-paginated active jobs so infinite scroll never stalls.
    if (usePoolRetrieval && finalJobs.length === 0 && totalCount > from) {
      try {
        const { data: overflowRows } = await buildBaseDbQuery(false, true)
          .order("created_at", { ascending: false })
          .range(from, to);
        if (Array.isArray(overflowRows) && overflowRows.length > 0) {
          const seenPoolIds = new Set(finalCombined.map((j) => j.id));
          finalJobs = overflowRows
            .filter((j: any) => !seenPoolIds.has(j.id))
            .map((job: any) => {
              const v2 = scoreJobV2(candidateProfileV2, job);
              return {
                ...job,
                workplace_type: detectWorkMode(job.location),
                match_score: v2.matchScore,
                band: v2.band,
                is_recommended: v2.isRecommended,
                match_breakdown: v2.matchBreakdown,
                why_you_match: v2.whyYouMatch,
                matching_skills: v2.matchingSkills,
                missing_skills: v2.missingSkills,
                insider_count: 0,
              };
            });
        }
      } catch {
        // Non-fatal fallback
      }
    }

    // Phase B: Hydrate full descriptions only for the paginated winner rows
    const idsNeedingDescription = finalJobs
      .filter((j) => !j.description && j.id)
      .map((j) => j.id);
    if (idsNeedingDescription.length > 0) {
      try {
        const { data: descRows } = await supabaseAdmin
          .from("jobs")
          .select("id, description")
          .in("id", idsNeedingDescription);
        if (Array.isArray(descRows) && descRows.length > 0) {
          const descMap = new Map(descRows.map((r: any) => [r.id, r.description || ""]));
          finalJobs.forEach((j) => {
            if (!j.description && descMap.has(j.id)) {
              j.description = descMap.get(j.id) || "";
            }
          });
        }
      } catch {
        // Non-fatal if description hydration fails
      }
    }

    const hasMore = usePoolRetrieval
      ? finalCombined.length > to + 1 || totalCount > to + 1
      : rawDbJobs.length >= limit && totalCount > to + 1;
    const effectiveTotalCount =
      page === 1 && !hasMore
        ? finalJobs.length
        : Math.max(totalCount, from + finalJobs.length);

    return NextResponse.json({
      success: true,
      jobs: finalJobs,
      totalCount: effectiveTotalCount,
      page,
      limit,
      hasMore,
      sourceBreakdown: {
        database: totalCount,
        ats: 0,
        freehire: 0,
      },
      candidateProfile: {
        hasMasterResume,
        detectedSeniority,
        totalYoe: candidateProfileV2.totalYoe,
        resolvedSkills: candidateSkills.slice(0, 10),
        resolvedLocation: candidateLocation,
        currentRole: candidateCurrentRole || null,
        currentCompany: candidateCurrentCompany || null,
        isStillWorking: isCurrentlyWorking,
      },
    });
  } catch (error: any) {
    console.error("GET jobs error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch jobs" }, { status: 500 });
  }
}
