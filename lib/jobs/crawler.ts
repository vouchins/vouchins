import { supabaseAdmin } from '@/lib/supabase/admin';
import { cleanJobApplyUrl, isValidJobUrl, BLOCKED_AGGREGATOR_DOMAINS } from './url-cleaner';
import { getGoogleFaviconUrl } from '@/lib/utils';

export interface CrawledJobItem {
  recruiter_id: string;
  title: string;
  company_name: string;
  company_logo?: string;
  location: string;
  description: string;
  requirements?: string;
  job_type: 'full-time' | 'part-time' | 'contract' | 'internship';
  experience_level: 'entry' | 'mid' | 'senior' | 'lead/director';
  category: string;
  salary_range?: string;
  external_apply_url: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CrawlBatchOptions {
  batchIndex?: number;
  batchSize?: number;
  perCompanyLimit?: number;
  companyIds?: string[];
  companyName?: string;
  country?: string; // ISO 2-letter country code (e.g. 'in', 'us', 'gb') or 'all'
  city?: string;    // City filter (e.g. 'Hyderabad', 'Bengaluru', 'San Francisco')
  postedWithinDays?: number; // Filter postings published within N days (1, 2, 3, 5, 10, 15, 30)
  excludedCompanies?: string[]; // Names or domains of companies to restrict/exclude from crawl
}

export interface CrawlJobResult {
  success: boolean;
  batchIndex: number;
  batchSize: number;
  totalBatches: number;
  totalCompanies: number;
  nextBatchIndex: number | null;
  companiesProcessed: string[];
  crawled: number;
  inserted: number;
  skippedDuplicates: number;
  sources: { company: string; platform: string; count: number }[];
  importedJobs: { title: string; company: string; location: string }[];
}

const SYSTEM_RECRUITER_ID = '57d1bab1-1c10-45f8-8835-d1421cab8ca5';

function detectCategory(title: string, rawCategory?: string): string {
  const cat = (rawCategory || '').toLowerCase();
  const t = title.toLowerCase();
  if (cat.includes('data') || t.includes('data') || t.includes('ai') || t.includes('machine learning') || t.includes('ml') || t.includes('scientist')) {
    return 'Data / AI';
  }
  if (cat.includes('product') || t.includes('product manager') || t.includes('product lead') || t.includes('group product')) {
    return 'Product Management';
  }
  if (cat.includes('design') || t.includes('designer') || t.includes('ux') || t.includes('ui') || t.includes('product design')) {
    return 'Design';
  }
  if (cat.includes('sales') || t.includes('sales') || t.includes('account executive') || t.includes('business development') || t.includes('bdr')) {
    return 'Sales';
  }
  if (cat.includes('finance') || t.includes('finance') || t.includes('accounting') || t.includes('tax') || t.includes('audit')) {
    return 'Finance / Risk';
  }
  if (cat.includes('hr') || cat.includes('people') || t.includes('recruiter') || t.includes('talent') || t.includes('people') || t.includes('hr')) {
    return 'HR';
  }
  if (cat.includes('operations') || t.includes('operations') || t.includes('program manager') || t.includes('coordinator')) {
    return 'Operations';
  }
  return 'Engineering';
}

function detectJobType(rawType?: string): 'full-time' | 'part-time' | 'contract' | 'internship' {
  const t = (rawType || '').toLowerCase();
  if (t.includes('intern')) return 'internship';
  if (t.includes('contract') || t.includes('freelance') || t.includes('temp')) return 'contract';
  if (t.includes('part')) return 'part-time';
  return 'full-time';
}

function detectExperienceLevel(
  title: string,
  rawSeniority?: string
): 'entry' | 'mid' | 'senior' | 'lead/director' {
  const s = (rawSeniority || '').toLowerCase();
  const t = title.toLowerCase();

  // Lead / Director / Staff / Principal / Architect / VP / Head of
  if (
    s.includes('principal') ||
    t.includes('principal') ||
    s.includes('director') ||
    t.includes('director') ||
    s.includes('staff') ||
    t.includes('staff') ||
    s.includes('lead') ||
    t.includes('lead') ||
    s.includes('architect') ||
    t.includes('architect') ||
    t.includes('head of') ||
    t.includes('vp') ||
    t.includes('chief')
  ) {
    return 'lead/director';
  }

  // Senior
  if (s.includes('senior') || t.includes('senior') || t.includes('sr.') || t.includes('sr ')) {
    return 'senior';
  }

  // Entry
  if (
    s.includes('entry') ||
    s.includes('junior') ||
    t.includes('junior') ||
    t.includes('jr.') ||
    t.includes('jr ') ||
    t.includes('associate') ||
    s.includes('intern') ||
    t.includes('intern') ||
    t.includes('trainee') ||
    t.includes('fresher') ||
    t.includes('graduate')
  ) {
    return 'entry';
  }

  return 'mid';
}

function cleanHtmlToText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export function doesJobMatchCompany(
  targetCompanyName: string,
  rawJobCompany?: string,
  applyUrl?: string
): boolean {
  if (!targetCompanyName) return false;
  const target = targetCompanyName.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!target) return true;

  if (rawJobCompany) {
    const raw = rawJobCompany.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (raw === target || raw.startsWith(target) || raw.endsWith(target)) {
      return true;
    }
  }

  if (applyUrl) {
    try {
      const parsed = new URL(applyUrl.startsWith('http') ? applyUrl : `https://${applyUrl}`);
      const host = parsed.hostname.toLowerCase();
      const path = parsed.pathname.toLowerCase();
      if (host.includes(target) || path.includes(target)) {
        return true;
      }
    } catch {}
  }

  return false;
}

/**
 * Crawls live tech jobs across companies using Freehire search API in batches,
 * deduplicates against Supabase, and batch-inserts new active jobs.
 */
export async function crawlAndSyncTechJobs(
  optionsOrLimit: number | CrawlBatchOptions = 25
): Promise<CrawlJobResult> {
  const options: CrawlBatchOptions =
    typeof optionsOrLimit === 'number'
      ? { batchSize: optionsOrLimit, perCompanyLimit: 25 }
      : optionsOrLimit || {};

  const batchIndex = Math.max(0, options.batchIndex || 0);
  const batchSize = Math.max(1, Math.min(50, options.batchSize || 25));
  const perCompanyLimit = Math.max(1, Math.min(100, options.perCompanyLimit || 25));

  const crawledItems: CrawledJobItem[] = [];
  const sourceStats: { company: string; platform: string; count: number }[] = [];
  const nowIso = new Date().toISOString();

  // 1. Resolve active recruiter ID for foreign key constraint
  let activeRecruiterId = SYSTEM_RECRUITER_ID;
  try {
    const { data: rec } = await supabaseAdmin
      .from('recruiters')
      .select('id')
      .eq('id', SYSTEM_RECRUITER_ID)
      .maybeSingle();

    if (!rec) {
      const { data: fallbackRec } = await supabaseAdmin
        .from('recruiters')
        .select('id')
        .limit(1)
        .maybeSingle();
      if (fallbackRec?.id) {
        activeRecruiterId = fallbackRec.id;
      }
    }
  } catch {
    // Keep default
  }

  // 2. Fetch companies from the database
  let companiesQuery = supabaseAdmin
    .from('companies')
    .select('id, name, domain', { count: 'exact' })
    .order('name', { ascending: true });

  if (options.companyName) {
    companiesQuery = companiesQuery.ilike('name', `%${options.companyName}%`);
  } else if (options.companyIds && options.companyIds.length > 0) {
    companiesQuery = companiesQuery.in('id', options.companyIds);
  }

  const { data: companiesData, count: dbCount } = await companiesQuery;
  const allCompanies: { id: string; name: string; domain?: string }[] =
    companiesData && companiesData.length > 0
      ? companiesData
      : [
          { id: '1', name: 'Google', domain: 'google.com' },
          { id: '2', name: 'Meta', domain: 'meta.com' },
          { id: '3', name: 'Microsoft', domain: 'microsoft.com' },
          { id: '4', name: 'Amazon', domain: 'amazon.com' },
          { id: '5', name: 'ServiceNow', domain: 'servicenow.com' },
          { id: '6', name: 'Oracle', domain: 'oracle.com' },
          { id: '7', name: 'Salesforce', domain: 'salesforce.com' },
          { id: '8', name: 'Uber', domain: 'uber.com' },
        ];

  // 3. Fetch restricted companies stored in Supabase database
  let dbRestrictedNames: string[] = [];
  try {
    const { data: dbRestricted } = await supabaseAdmin
      .from('crawl_restricted_companies')
      .select('name');
    if (Array.isArray(dbRestricted)) {
      dbRestrictedNames = dbRestricted.map((r: { name: string }) => r.name);
    }
  } catch {
    // Non-fatal if table not yet migrated
  }

  // Combine client parameters with database-level persistent restrictions
  const rawExcluded = [
    ...(options.excludedCompanies || []),
    ...dbRestrictedNames,
  ];
  const normalizedExcluded = Array.from(
    new Set(rawExcluded.map((e) => e.toLowerCase().trim()).filter(Boolean))
  );

  const eligibleCompanies = normalizedExcluded.length === 0
    ? allCompanies
    : allCompanies.filter((comp) => {
        const nameLower = comp.name.toLowerCase().trim();
        const domainLower = (comp.domain || '').toLowerCase().trim();
        for (const excl of normalizedExcluded) {
          if (
            nameLower === excl ||
            nameLower.includes(excl) ||
            excl.includes(nameLower) ||
            (domainLower && (domainLower === excl || domainLower.includes(excl)))
          ) {
            return false;
          }
        }
        return true;
      });

  const totalCompanies = eligibleCompanies.length;
  const totalBatches = Math.max(1, Math.ceil(eligibleCompanies.length / batchSize));
  const startIndex = batchIndex * batchSize;
  const targetCompanies = eligibleCompanies.slice(startIndex, startIndex + batchSize);
  const nextBatchIndex = startIndex + batchSize < eligibleCompanies.length ? batchIndex + 1 : null;

  // 4. Query Freehire API concurrently in batches of 5 companies
  const companyChunks = chunkArray(targetCompanies, 5);
  const seenBatchUrls = new Set<string>();

  for (const chunk of companyChunks) {
    await Promise.all(
      chunk.map(async (company) => {
        try {
          const encodedComp = encodeURIComponent(company.name.trim());
          let url = `https://freehire.me/api/v1/jobs/search?q=${encodedComp}&q_fields=company&limit=${perCompanyLimit}`;
          if (options.country && options.country.toLowerCase() !== 'all') {
            url += `&countries=${encodeURIComponent(options.country.trim().toLowerCase())}`;
          }
          if (options.city && options.city.trim() && options.city.toLowerCase() !== 'all') {
            url += `&cities=${encodeURIComponent(options.city.trim())}`;
          }
          const res = await fetch(url, {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            signal: AbortSignal.timeout(3500),
          });

          if (!res.ok) return;

          const data = await res.json();
          const rawJobs: any[] = Array.isArray(data?.data) ? data.data : [];
          let addedFromComp = 0;

          for (const job of rawJobs) {
            if (!job.title || (!job.url && !job.apply_url && !job.external_apply_url)) continue;

            const applyUrl = job.url || job.apply_url || job.external_apply_url;

            // Strict company match verification to prevent Freehire fuzzy false-positives
            // (e.g. Freehire returning 'quantela-team' when querying 'qvantel')
            if (!doesJobMatchCompany(company.name, job.company, String(applyUrl))) {
              continue;
            }

            // Excluded companies check: ensure no restricted company job is ingested
            if (normalizedExcluded.length > 0) {
              const jobComp = (job.company || company.name || '').toLowerCase().trim();
              const isExcluded = normalizedExcluded.some(
                (excl) => jobComp === excl || jobComp.includes(excl) || excl.includes(jobComp)
              );
              if (isExcluded) continue;
            }

            // Filter out closed or expired requisitions from source ATS
            if (
              job.is_expired ||
              job.is_active === false ||
              job.status === 'closed' ||
              job.status === 'expired' ||
              job.expired === true
            ) {
              continue;
            }

            // Strict geographic verification
            if (options.country && options.country.toLowerCase() !== 'all') {
              const targetCountry = options.country.trim().toLowerCase();
              const isIndiaTarget = targetCountry === 'in' || targetCountry === 'india';
              const isUsTarget = targetCountry === 'us' || targetCountry === 'usa' || targetCountry === 'united states';
              const jobCountries = Array.isArray(job.countries)
                ? job.countries.map((c: any) => String(c).toLowerCase())
                : [];
              const locText = String(job.location || '').toLowerCase();

              const foreignMarkers = /london|united kingdom|\buk\b|germany|berlin|poland|warsaw|france|paris|singapore|australia|sydney|canada|toronto|netherlands|amsterdam|switzerland|zurich|ireland|dublin|japan|tokyo/i;
              const usMarkers = /usa|united states|california|texas|new york|washington|seattle|austin|san francisco|chicago|boston/i;
              const indianMarkers = /india|\bin\b|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad|telangana|karnataka|maharashtra|tamil nadu/i;

              if (isIndiaTarget) {
                // Strictly reject jobs with foreign or US city/country markers
                if (foreignMarkers.test(locText) || usMarkers.test(locText)) {
                  continue;
                }
                const matchesIndia =
                  jobCountries.includes('in') ||
                  jobCountries.includes('india') ||
                  indianMarkers.test(locText);
                if (!matchesIndia) {
                  continue;
                }
              } else if (isUsTarget) {
                if (foreignMarkers.test(locText) || indianMarkers.test(locText)) {
                  continue;
                }
                const matchesUs =
                  jobCountries.includes('us') ||
                  jobCountries.includes('usa') ||
                  usMarkers.test(locText);
                if (!matchesUs) {
                  continue;
                }
              } else {
                const matchesCountry = jobCountries.includes(targetCountry) || locText.includes(targetCountry);
                if (!matchesCountry) {
                  continue;
                }
              }
            }

            if (options.city && options.city.trim() && options.city.toLowerCase() !== 'all') {
              const targetCity = options.city.trim().toLowerCase();
              const jobCities = Array.isArray(job.cities)
                ? job.cities.map((c: any) => String(c).toLowerCase())
                : [];
              const locText = String(job.location || '').toLowerCase();
              const matchesCity =
                jobCities.some((c: string) => c.includes(targetCity) || targetCity.includes(c)) ||
                locText.includes(targetCity);
              if (!matchesCity) continue;
            }

            const cleanedUrl = cleanJobApplyUrl(String(applyUrl).trim());
            if (!cleanedUrl || seenBatchUrls.has(cleanedUrl)) continue;
            seenBatchUrls.add(cleanedUrl);

            // Filter out malformed, broken, or unreachable external URLs
            if (!isValidJobUrl(cleanedUrl)) {
              continue;
            }

            // Derive authentic published/posted date from source ATS listing
            const rawPostedDate =
              job.posted_at ||
              job.published_at ||
              job.date_posted ||
              job.created_at ||
              job.postedDate ||
              job.enrichment?.posted_at;

            let authenticPostedAt = nowIso;
            if (rawPostedDate) {
              const parsed = new Date(rawPostedDate);
              if (!isNaN(parsed.getTime()) && parsed.getTime() <= Date.now()) {
                authenticPostedAt = parsed.toISOString();
              }
            }

            // Filter out jobs older than requested freshness cutoff (default: 30 days / 1 month)
            const maxDays = (typeof options.postedWithinDays === 'number' && options.postedWithinDays > 0)
              ? options.postedWithinDays
              : 30;
            const cutoffMs = maxDays * 24 * 60 * 60 * 1000;

            if (!rawPostedDate && maxDays <= 7) {
              // When admin requests fresh postings (<= 7 days), reject undated stale requisitions
              continue;
            }

            if (Date.now() - new Date(authenticPostedAt).getTime() > cutoffMs) {
              continue;
            }

            const descText = cleanHtmlToText(job.description || job.title).slice(0, 3000);
            const locationStr =
              job.location ||
              (Array.isArray(job.cities) && job.cities.length > 0 ? job.cities.join(', ') : '') ||
              'Remote';

            const cleanDomain = company.domain || `${company.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
            const companyLogo = getGoogleFaviconUrl(cleanDomain, 64);

            const requirements = Array.isArray(job.enrichment?.requirements)
              ? job.enrichment.requirements.map((r: any) => r.text || r).join('\n')
              : 'Distributed systems, Cloud infrastructure, APIs, Strong technical acumen.';

            crawledItems.push({
              recruiter_id: activeRecruiterId,
              title: String(job.title).trim(),
              company_name: company.name,
              company_logo: companyLogo,
              location: locationStr,
              description: descText || `${company.name} is hiring for ${job.title}. Apply directly on their career portal.`,
              requirements,
              job_type: detectJobType(job.enrichment?.employment_type),
              experience_level: detectExperienceLevel(job.title, job.enrichment?.seniority),
              category: detectCategory(job.title, job.enrichment?.category),
              external_apply_url: cleanedUrl,
              is_active: true,
              created_at: authenticPostedAt,
              updated_at: nowIso,
            });

            addedFromComp++;
          }

          if (addedFromComp > 0) {
            sourceStats.push({ company: company.name, platform: 'Freehire (ATS)', count: addedFromComp });
          }
        } catch (err) {
          console.warn(`Freehire crawl note for ${company.name}:`, err);
        }
      })
    );
  }

  // 4. Prune stale jobs older than 30 days and dead aggregators from database
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  try {
    await supabaseAdmin.from('jobs').delete().lt('created_at', thirtyDaysAgo);
    const deleteBuilder = supabaseAdmin.from('jobs').delete() as any;
    if (typeof deleteBuilder?.or === 'function') {
      await deleteBuilder.or(
        BLOCKED_AGGREGATOR_DOMAINS.map((domain) => `external_apply_url.ilike.%${domain}%`).join(',')
      );
    }
  } catch (pruneErr) {
    console.warn('Crawler stale jobs pruning note:', pruneErr);
  }

  // 5. Deduplicate against existing jobs by external_apply_url
  if (crawledItems.length === 0) {
    return {
      success: true,
      batchIndex,
      batchSize,
      totalBatches,
      totalCompanies,
      nextBatchIndex,
      companiesProcessed: targetCompanies.map((c) => c.name),
      crawled: 0,
      inserted: 0,
      skippedDuplicates: 0,
      sources: sourceStats,
      importedJobs: [],
    };
  }

  const allUrls = crawledItems.map((j) => j.external_apply_url);
  const existingUrlSet = new Set<string>();

  // Chunk URL queries in groups of 30 to prevent PostgREST URI length overflow (HTTP 400 Bad Request)
  const urlChunks = chunkArray(allUrls, 30);
  for (const chunk of urlChunks) {
    const { data: existingJobs, error: existingError } = await supabaseAdmin
      .from('jobs')
      .select('external_apply_url')
      .in('external_apply_url', chunk);

    if (existingError) {
      console.warn('Error checking existing job URLs chunk:', existingError);
    } else if (existingJobs) {
      for (const j of existingJobs) {
        if (j.external_apply_url) existingUrlSet.add(j.external_apply_url);
      }
    }
  }

  const newJobsToInsert = crawledItems.filter((j) => !existingUrlSet.has(j.external_apply_url));

  // Enrich newly discovered jobs with deterministic/AI metadata before insert
  let enrichedNewJobs: Array<Record<string, any>> = newJobsToInsert;
  if (newJobsToInsert.length > 0) {
    try {
      const { extractJobMetadataDeterministic } = await import('./job-ai-extractor');
      const { extractJobEnrichment } = await import('./matching-v2');
      const nowIso = new Date().toISOString();
      enrichedNewJobs = newJobsToInsert.map((job) => {
        const aiMeta = extractJobMetadataDeterministic(job);
        const v2 = extractJobEnrichment({ ...job, ai_extracted_metadata: aiMeta });
        return {
          ...job,
          ai_extracted_metadata: aiMeta,
          ai_extracted_at: nowIso,
          required_skills: v2.requiredSkills,
          min_yoe: v2.minYoe,
          max_yoe: v2.maxYoe,
          role_domain: v2.roleDomain,
          work_mode: v2.workMode,
          enrichment_version: v2.enrichmentVersion,
        };
      });
    } catch {
      enrichedNewJobs = newJobsToInsert;
    }
  }

  // 6. Batch Insert newly discovered jobs with individual fallback
  let successfullyInsertedCount = 0;
  if (enrichedNewJobs.length > 0) {
    const insertChunks = chunkArray(enrichedNewJobs, 50);
    for (const chunk of insertChunks) {
      let { error: insertError } = await supabaseAdmin
        .from('jobs')
        .insert(chunk);

      // Graceful fallback if enrichment columns haven't been migrated yet
      if (insertError && insertError.code === '42703') {
        const strippedChunk = chunk.map(
          ({
            ai_extracted_metadata,
            ai_extracted_at,
            required_skills,
            min_yoe,
            max_yoe,
            role_domain,
            work_mode,
            enrichment_version,
            ...rest
          }) => rest
        );
        const retry = await supabaseAdmin.from('jobs').insert(strippedChunk);
        insertError = retry.error;
      }

      if (insertError) {
        console.warn('Batch insert note, falling back to individual inserts:', insertError.message);
        // Resilient fallback: insert individually so one invalid or duplicate row doesn't abort the entire batch
        for (const singleJob of chunk) {
          try {
            let { error: singleErr } = await supabaseAdmin.from('jobs').insert(singleJob);
            if (singleErr && singleErr.code === '42703') {
              const {
                ai_extracted_metadata,
                ai_extracted_at,
                required_skills,
                min_yoe,
                max_yoe,
                role_domain,
                work_mode,
                enrichment_version,
                ...rest
              } = singleJob;
              const retrySingle = await supabaseAdmin.from('jobs').insert(rest);
              singleErr = retrySingle.error;
            }
            if (!singleErr) successfullyInsertedCount++;
          } catch {
            // Ignore single job conflict
          }
        }
      } else {
        successfullyInsertedCount += chunk.length;
      }
    }
  }

  return {
    success: true,
    batchIndex,
    batchSize,
    totalBatches,
    totalCompanies,
    nextBatchIndex,
    companiesProcessed: targetCompanies.map((c) => c.name),
    crawled: crawledItems.length,
    inserted: successfullyInsertedCount,
    skippedDuplicates: crawledItems.length - successfullyInsertedCount,
    sources: sourceStats,
    importedJobs: newJobsToInsert.slice(0, successfullyInsertedCount).map((j) => ({
      title: j.title,
      company: j.company_name,
      location: j.location,
    })),
  };
}
