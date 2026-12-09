import {
  COMMON_TECH_TAXONOMY,
  CandidateMatchingContext,
  canonicalizeSkill,
  containsSkill,
  detectExperienceLevel,
  detectRoleDomain,
  detectWorkMode,
  extractCanonicalResumeSkills,
  isLocationMatch,
  isSameCompany,
} from './ats-client';
import { JobExtractedMetadata, ResumeDocument } from './types';
import { estimateYears } from './xyz-evaluator';

function hashProfilePayload(raw: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const SCORING_VERSION = 2;
export const ENRICHMENT_VERSION = 1;

export type MatchBand = 'strong' | 'good' | 'stretch' | 'weak';

export const GENERIC_SKILL_TOKENS = new Set([
  'oop',
  'object-oriented programming',
  'rest',
  'rest apis',
  'restful apis',
  'sql',
  'design patterns',
  'system design',
  'dsa',
  'data structures',
  'dbms',
  'algorithms',
  'agile',
  'scrum',
  'git',
  'ci/cd',
  'html',
  'css',
  'microservices',
  'cloud',
  'testing',
  'debugging',
]);

// Directional domain affinity matrix [candidateDomain][jobDomain] -> 0..1
const DOMAIN_AFFINITY: Record<string, Record<string, number>> = {
  frontend: {
    frontend: 1.0,
    fullstack: 0.78,
    mobile: 0.45,
    backend: 0.28,
    design: 0.4,
    qa_sdet: 0.32,
    general_tech: 0.45,
  },
  backend: {
    backend: 1.0,
    fullstack: 0.78,
    devops_sre: 0.52,
    data_ai: 0.38,
    security: 0.38,
    frontend: 0.25,
    general_tech: 0.48,
  },
  fullstack: {
    fullstack: 1.0,
    frontend: 0.85,
    backend: 0.85,
    devops_sre: 0.35,
    mobile: 0.35,
    data_ai: 0.22,
    general_tech: 0.45,
  },
  devops_sre: {
    devops_sre: 1.0,
    backend: 0.55,
    security: 0.55,
    fullstack: 0.35,
    data_ai: 0.3,
    general_tech: 0.42,
  },
  data_ai: {
    data_ai: 1.0,
    backend: 0.42,
    fullstack: 0.25,
    devops_sre: 0.28,
    general_tech: 0.35,
  },
  mobile: {
    mobile: 1.0,
    frontend: 0.52,
    fullstack: 0.42,
    general_tech: 0.35,
  },
  qa_sdet: {
    qa_sdet: 1.0,
    fullstack: 0.4,
    frontend: 0.35,
    backend: 0.35,
    devops_sre: 0.35,
    product: 0.25,
    general_tech: 0.45,
    marketing: 0.12,
    sales_bd: 0.12,
    hr_people: 0.12,
    finance_legal: 0.12,
    operations: 0.15,
  },
  security: {
    security: 1.0,
    devops_sre: 0.55,
    backend: 0.42,
    general_tech: 0.35,
  },
  product: {
    product: 1.0,
    design: 0.45,
    operations: 0.4,
    marketing: 0.38,
    general_tech: 0.35,
  },
  design: {
    design: 1.0,
    frontend: 0.45,
    product: 0.45,
    marketing: 0.3,
  },
  marketing: {
    marketing: 1.0,
    sales_bd: 0.52,
    product: 0.42,
    design: 0.35,
    general_tech: 0.2,
    qa_sdet: 0.12,
  },
  sales_bd: {
    sales_bd: 1.0,
    marketing: 0.52,
    operations: 0.4,
    product: 0.32,
    general_tech: 0.2,
    qa_sdet: 0.12,
  },
  hr_people: {
    hr_people: 1.0,
    operations: 0.4,
    general_tech: 0.18,
    qa_sdet: 0.12,
  },
  finance_legal: {
    finance_legal: 1.0,
    operations: 0.38,
    general_tech: 0.18,
    qa_sdet: 0.12,
  },
  operations: {
    operations: 1.0,
    product: 0.38,
    sales_bd: 0.35,
    hr_people: 0.3,
    finance_legal: 0.3,
    general_tech: 0.25,
    qa_sdet: 0.15,
  },
};

function normalizeRoleText(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/([a-z])0([a-z])/g, '$1o$2')
    .replace(/([a-z])1([a-z])/g, '$1i$2')
    .replace(/([a-z])3([a-z])/g, '$1e$2');
}

export function detectRoleDomainV2(title: string, skills: string[] = []): string {
  const t = normalizeRoleText(title);
  if (
    /\b(qa|q\.a\.|qe|sdet|tester|test\s+engineer|testing|quality\s+assurance|quality\s+engineer|automation\s+test|manual\s+test|software\s+engineer\s+in\s+test)\b/.test(t)
  ) {
    return 'qa_sdet';
  }
  if (/\b(marketing|seo|sem|growth\s+manager|brand\s+manager|performance\s+marketing|demand\s+gen|content\s+marketing|social\s+media)\b/.test(t)) {
    return 'marketing';
  }
  if (/\b(hr|human\s+resources|hrbp|talent\s+acquisition|recruiter|recruiting|people\s+partner|people\s+operations)\b/.test(t)) {
    return 'hr_people';
  }
  if (/\b(finance|financial|accounting|accountant|chartered\s+accountant|audit|tax|treasury|controller|legal|counsel|compliance)\b/.test(t)) {
    return 'finance_legal';
  }
  if (/\b(sales|business\s+development|bda|bdr|sdr|account\s+executive|account\s+manager|partnerships|revenue)\b/.test(t)) {
    return 'sales_bd';
  }
  if (/\b(operations|supply\s+chain|logistics|procurement|warehouse|motherhub|customer\s+success|customer\s+support|delivery\s+manager)\b/.test(t)) {
    return 'operations';
  }

  const baseDomain = t ? detectRoleDomain(t) : 'general_tech';
  if (baseDomain !== 'general_tech') return baseDomain;

  // Infer from skills when title is generic or empty
  const skillCorpus = skills.join(' ').toLowerCase();
  if (/\b(manual testing|automation testing|regression testing|stlc|uat|selenium|tosca|soap\s*ui|playwright|cypress|qa)\b/.test(skillCorpus)) {
    return 'qa_sdet';
  }
  return 'general_tech';
}

const REGION_OR_COUNTRY_TOKENS = new Set([
  'india',
  'usa',
  'united states',
  'uk',
  'united kingdom',
  'karnataka',
  'telangana',
  'tamil nadu',
  'maharashtra',
  'haryana',
  'uttar pradesh',
  'gujarat',
  'rajasthan',
  'kerala',
  'west bengal',
  'andhra pradesh',
  'madhya pradesh',
]);

export function extractCityFromLocation(rawLocation?: string | null): string {
  const raw = (rawLocation || '').trim();
  if (!raw) return '';
  const parts = raw
    .split(/[,;|/]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return raw;

  const nonRegionParts = parts.filter((p) => !REGION_OR_COUNTRY_TOKENS.has(p.toLowerCase()));
  if (nonRegionParts.length === 0) return parts[0];
  // When formatted as "Neighborhood, City, State, Country", pick the last non-region token ("City")
  return nonRegionParts[nonRegionParts.length - 1];
}

export interface CandidateProfileV2 {
  userId?: string;
  resumeHash: string;
  canonicalSkills: string[];
  primaryStack: string[];
  totalYoe: number;
  seniorityBand: string;
  roleDomain: string;
  homeCity: string;
  currentRole: string;
  currentCompany: string;
  isStillWorking: boolean;
  hasResume: boolean;
  profileVersion: number;
}

export interface JobEnrichmentV2 {
  requiredSkills: string[];
  preferredSkills: string[];
  minYoe: number | null;
  maxYoe: number | null;
  roleDomain: string;
  workMode: 'Remote' | 'Hybrid' | 'Onsite';
  enrichmentVersion: number;
}

export interface JobMatchV2Result {
  matchScore: number;
  band: MatchBand;
  isRecommended: boolean;
  matchBreakdown: {
    skillsScore: number;
    experienceScore: number;
    stackScore: number;
    locationScore: number;
  };
  matchingSkills: string[];
  missingSkills: string[];
  whyYouMatch: string;
  yoeFit: 'exact' | 'close' | 'stretch' | 'mismatch' | 'unknown';
  gatesTriggered: string[];
}

export function normalizeSkillToken(skill: string): string {
  return canonicalizeSkill(skill).trim().toLowerCase();
}

export function extractJobYoERange(
  title: string,
  description?: string | null,
  requirements?: string | null,
  aiMeta?: JobExtractedMetadata | null,
  experienceLevel?: string | null
): { minYoe: number | null; maxYoe: number | null } {
  const aiMin = (aiMeta as any)?.minYearsExperience;
  const aiMax = (aiMeta as any)?.maxYearsExperience;
  if (typeof aiMin === 'number' && aiMin >= 0 && aiMin <= 25) {
    return {
      minYoe: aiMin,
      maxYoe: typeof aiMax === 'number' && aiMax >= aiMin ? aiMax : Math.min(20, aiMin + 4),
    };
  }

  const corpus = `${title || ''} ${requirements || ''} ${description || ''}`;
  const rangeMatch = corpus.match(/\b(\d{1,2})\s*(?:-|to|–)\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/i);
  if (rangeMatch) {
    const min = Math.min(20, parseInt(rangeMatch[1], 10));
    const max = Math.min(25, Math.max(min, parseInt(rangeMatch[2], 10)));
    return { minYoe: min, maxYoe: max };
  }

  const plusMatch = corpus.match(/\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp)?\b/i);
  if (plusMatch) {
    const min = Math.min(20, parseInt(plusMatch[1], 10));
    return { minYoe: min, maxYoe: Math.min(25, min + 4) };
  }

  const level = (experienceLevel || detectExperienceLevel(title)).toLowerCase();
  if (level.includes('intern') || level.includes('entry') || level.includes('junior')) {
    return { minYoe: 0, maxYoe: 2 };
  }
  if (level.includes('mid')) {
    return { minYoe: 2, maxYoe: 5 };
  }
  if (level.includes('staff') || level.includes('principal') || level.includes('lead') || level.includes('director')) {
    return { minYoe: 7, maxYoe: 15 };
  }
  if (level.includes('senior')) {
    return { minYoe: 4, maxYoe: 9 };
  }
  return { minYoe: null, maxYoe: null };
}

export function extractJobEnrichment(job: {
  title: string;
  description?: string | null;
  requirements?: string | null;
  location?: string | null;
  experience_level?: string | null;
  ai_extracted_metadata?: JobExtractedMetadata | null;
  required_skills?: string[] | null;
  min_yoe?: number | null;
  max_yoe?: number | null;
  role_domain?: string | null;
  work_mode?: string | null;
}): JobEnrichmentV2 {
  const aiMeta = job.ai_extracted_metadata;
  const reqSet = new Set<string>();
  const prefSet = new Set<string>();

  if (Array.isArray(job.required_skills) && job.required_skills.length > 0) {
    job.required_skills.forEach((s) => {
      const tok = normalizeSkillToken(s);
      if (tok) reqSet.add(tok);
    });
  } else {
    if (aiMeta?.requiredSkills) {
      aiMeta.requiredSkills.forEach((s) => {
        const tok = normalizeSkillToken(s);
        if (tok) reqSet.add(tok);
      });
    }
    if (aiMeta?.toolsAndPlatforms) {
      aiMeta.toolsAndPlatforms.forEach((s) => {
        const tok = normalizeSkillToken(s);
        if (tok && !reqSet.has(tok)) prefSet.add(tok);
      });
    }

    const titleAndReqs = `${job.title || ''} ${job.requirements || ''}`.toLowerCase();
    const fullText = `${titleAndReqs} ${(job.description || '').slice(0, 2500)}`.toLowerCase();

    // 1. Dynamically extract comma/pipe/bullet-separated phrases from requirements (works for all industries)
    if (job.requirements) {
      const reqPhrases = job.requirements
        .split(/[,;\n|•]+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 2 && p.length <= 40 && !/^\d+\s*\+?\s*(?:years?|yrs?)/i.test(p));
      for (const phrase of reqPhrases) {
        const wordCount = phrase.split(/\s+/).length;
        if (wordCount <= 4) {
          const tok = normalizeSkillToken(phrase);
          if (tok) reqSet.add(tok);
        }
      }
    }

    // 2. Scan taxonomy + cross-functional domain terms as normalizer
    const techCorpus = [
      ...COMMON_TECH_TAXONOMY,
      'pytorch',
      'tensorflow',
      'scikit-learn',
      'langchain',
      'llm',
      'llms',
      'rag',
      'fastapi',
      'qa',
      'manual testing',
      'automation testing',
      'regression testing',
      'functional testing',
      'performance testing',
      'api testing',
      'selenium',
      'playwright',
      'cypress',
      'tosca',
      'soapui',
      'postman',
      'jmeter',
      'appium',
      'uat',
      'stlc',
      'jira',
      'sap',
      'salesforce',
      'excel',
      'power bi',
      'tableau',
      'seo',
      'sem',
      'performance marketing',
      'hrbp',
      'talent acquisition',
    ];
    for (const tech of techCorpus) {
      if (containsSkill(titleAndReqs, tech)) {
        reqSet.add(normalizeSkillToken(tech));
      } else if (containsSkill(fullText, tech)) {
        const tok = normalizeSkillToken(tech);
        if (!reqSet.has(tok)) prefSet.add(tok);
      }
    }
  }

  const yoe =
    typeof job.min_yoe === 'number'
      ? { minYoe: job.min_yoe, maxYoe: job.max_yoe ?? job.min_yoe + 4 }
      : extractJobYoERange(job.title, job.description, job.requirements, aiMeta, job.experience_level);

  const detectedDomain = detectRoleDomainV2(job.title || '', Array.from(reqSet));
  const roleDomain =
    job.role_domain && job.role_domain !== 'general_tech'
      ? job.role_domain
      : detectedDomain;
  const workMode =
    job.work_mode === 'Remote' || job.work_mode === 'Hybrid' || job.work_mode === 'Onsite'
      ? job.work_mode
      : detectWorkMode(job.location || '');

  return {
    requiredSkills: Array.from(reqSet),
    preferredSkills: Array.from(prefSet),
    minYoe: yoe.minYoe,
    maxYoe: yoe.maxYoe,
    roleDomain,
    workMode,
    enrichmentVersion: ENRICHMENT_VERSION,
  };
}

export function buildCandidateProfile(
  doc?: ResumeDocument | null,
  options?: {
    userId?: string;
    explicitSkills?: string[];
    fallbackLocation?: string;
    fallbackRole?: string;
    fallbackCompany?: string;
    isStillWorking?: boolean;
    profileVersion?: number;
  }
): CandidateProfileV2 {
  const hasResume = Boolean(doc);
  const rawSkills = doc
    ? extractCanonicalResumeSkills(doc, 150)
    : options?.explicitSkills || [];

  const extractedProfile = doc?.extractedProfile;
  const combinedSkills = Array.from(
    new Set([
      ...rawSkills,
      ...(extractedProfile?.skills || []),
      ...(extractedProfile?.toolsAndPlatforms || []),
    ].filter(Boolean))
  );

  const canonicalSkills = Array.from(
    new Set(combinedSkills.map(normalizeSkillToken).filter(Boolean))
  );
  const primaryStack = canonicalSkills.filter((s) => !GENERIC_SKILL_TOKENS.has(s)).slice(0, 15);

  let currentRole = options?.fallbackRole?.trim() || '';
  let currentCompany = options?.fallbackCompany?.trim() || '';
  let isStillWorking = options?.isStillWorking ?? false;

  if (doc) {
    if (!currentRole && extractedProfile?.currentJobTitle?.trim()) {
      currentRole = extractedProfile.currentJobTitle.trim();
    }
    if (!currentCompany && extractedProfile?.currentCompany?.trim()) {
      currentCompany = extractedProfile.currentCompany.trim();
    }
    if (Array.isArray(doc.experience) && doc.experience.length > 0) {
      const currentExp = doc.experience.find(
        (e) => e.isCurrent === true || /\b(present|current)\b/i.test(e.endDate || '')
      );
      const chosen = currentExp || doc.experience[0];
      if (!currentRole && chosen?.roleTitle?.trim()) currentRole = chosen.roleTitle.trim();
      if (!currentCompany && chosen?.company?.trim()) currentCompany = chosen.company.trim();
      if (currentExp && options?.isStillWorking === undefined) isStillWorking = true;
    }
    if (!currentRole && (doc as any).targetJobTitle?.trim()) {
      currentRole = (doc as any).targetJobTitle.trim();
    }
  }

  const totalYoe = doc
    ? (typeof extractedProfile?.totalYearsExperience === 'number' && extractedProfile.totalYearsExperience > 0
        ? extractedProfile.totalYearsExperience
        : estimateYears(doc))
    : 3;

  const normalizedRole = normalizeRoleText(currentRole);
  let seniorityBand = normalizedRole
    ? detectExperienceLevel(normalizedRole)
    : totalYoe >= 7
    ? 'Staff'
    : totalYoe >= 4
    ? 'Senior'
    : totalYoe >= 2
    ? 'Mid'
    : 'Entry';
  if (seniorityBand === 'Mid' && totalYoe >= 7) {
    seniorityBand = 'Senior';
  }

  const roleDomain = detectRoleDomainV2(currentRole, canonicalSkills);
  const rawHomeCity =
    options?.fallbackLocation?.trim() ||
    extractedProfile?.location?.trim() ||
    doc?.contact?.location?.trim() ||
    '';
  const homeCity = extractCityFromLocation(rawHomeCity);

  const resumeHash = doc
    ? hashProfilePayload(JSON.stringify({ canonicalSkills, totalYoe, currentRole, homeCity }))
    : '';

  return {
    userId: options?.userId,
    resumeHash,
    canonicalSkills,
    primaryStack,
    totalYoe,
    seniorityBand,
    roleDomain,
    homeCity,
    currentRole,
    currentCompany,
    isStillWorking,
    hasResume,
    profileVersion: options?.profileVersion ?? 1,
  };
}

function getDomainAffinity(candidateDomain: string, jobDomain: string): number {
  if (candidateDomain === 'general_tech' || jobDomain === 'general_tech') return 0.65;
  if (candidateDomain === jobDomain) return 1.0;
  return DOMAIN_AFFINITY[candidateDomain]?.[jobDomain] ?? 0.2;
}

export function scoreJobV2(
  candidate: CandidateProfileV2,
  job: {
    id?: string;
    title: string;
    description?: string | null;
    requirements?: string | null;
    location?: string | null;
    company_name?: string | null;
    experience_level?: string | null;
    ai_extracted_metadata?: JobExtractedMetadata | null;
    required_skills?: string[] | null;
    min_yoe?: number | null;
    max_yoe?: number | null;
    role_domain?: string | null;
    work_mode?: string | null;
  }
): JobMatchV2Result {
  const enriched = extractJobEnrichment(job);
  const candSet = new Set(candidate.canonicalSkills);
  const hasCandidateSkills = candidate.canonicalSkills.length > 0;

  // Dynamically check candidate's own canonical skills against job corpus so non-hardcoded skills always match
  const titleAndReqsLower = `${job.title || ''} ${job.requirements || ''}`.toLowerCase();
  const fullJobCorpus = `${titleAndReqsLower} ${(job.description || '').slice(0, 3500).toLowerCase()}`;
  const existingJobSkillSet = new Set([...enriched.requiredSkills, ...enriched.preferredSkills]);
  for (const candSkill of candidate.canonicalSkills) {
    if (candSkill.length < 2 || existingJobSkillSet.has(candSkill)) continue;
    if (containsSkill(titleAndReqsLower, candSkill)) {
      enriched.requiredSkills.push(candSkill);
      existingJobSkillSet.add(candSkill);
    } else if (containsSkill(fullJobCorpus, candSkill)) {
      enriched.preferredSkills.push(candSkill);
      existingJobSkillSet.add(candSkill);
    }
  }

  // 1. Skills scoring (45%) — generic skills weighted 0.35x, non-generic 1.0x
  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];
  let requiredWeightTotal = 0;
  let requiredWeightMatched = 0;
  let nonGenericRequiredTotal = 0;
  let nonGenericRequiredMatched = 0;

  const allJobSkills = Array.from(new Set([...enriched.requiredSkills, ...enriched.preferredSkills]));
  for (const tok of enriched.requiredSkills) {
    const isGeneric = GENERIC_SKILL_TOKENS.has(tok);
    const weight = isGeneric ? 0.35 : 1.0;
    requiredWeightTotal += weight;
    if (!isGeneric) nonGenericRequiredTotal++;

    if (candSet.has(tok)) {
      requiredWeightMatched += weight;
      if (!isGeneric) nonGenericRequiredMatched++;
      matchingSkills.push(canonicalizeSkill(tok));
    } else if (missingSkills.length < 4 && !isGeneric) {
      missingSkills.push(canonicalizeSkill(tok));
    }
  }

  // Also check preferred skills for bonus & display
  let preferredBonus = 0;
  for (const tok of enriched.preferredSkills) {
    if (candSet.has(tok)) {
      if (!matchingSkills.some((m) => m.toLowerCase() === canonicalizeSkill(tok).toLowerCase())) {
        matchingSkills.push(canonicalizeSkill(tok));
      }
      preferredBonus += GENERIC_SKILL_TOKENS.has(tok) ? 0.03 : 0.08;
    } else if (missingSkills.length < 4 && !GENERIC_SKILL_TOKENS.has(tok)) {
      missingSkills.push(canonicalizeSkill(tok));
    }
  }

  let skillsRatio = 0;
  if (!hasCandidateSkills) {
    skillsRatio = 0.25;
  } else if (requiredWeightTotal > 0) {
    skillsRatio = Math.min(1, requiredWeightMatched / requiredWeightTotal + Math.min(0.15, preferredBonus));
    if (
      !candidate.hasResume &&
      candidate.canonicalSkills.length <= 5 &&
      nonGenericRequiredMatched >= Math.min(2, candidate.canonicalSkills.length)
    ) {
      const candidateQueryRatio =
        (nonGenericRequiredMatched / Math.max(1, candidate.canonicalSkills.length)) * 0.92 +
        Math.min(0.08, preferredBonus);
      skillsRatio = Math.max(skillsRatio, Math.min(1, candidateQueryRatio));
    }
  } else if (allJobSkills.length > 0) {
    const matchedAny = allJobSkills.filter((t) => candSet.has(t)).length;
    skillsRatio = Math.min(1, matchedAny / Math.min(5, allJobSkills.length));
  } else {
    skillsRatio = 0.45;
  }
  const skillsScore = Math.round(skillsRatio * 100);

  // 2. Years of Experience & Seniority fit (20%)
  let yoeFit: JobMatchV2Result['yoeFit'] = 'unknown';
  let yoeScore = 85;
  let yoeGapYears = 0;

  if (!candidate.hasResume) {
    // No resume uploaded to measure true YoE; avoid penalizing explicit ?skills= queries
    yoeScore = 95;
  } else if (enriched.minYoe !== null) {
    const min = enriched.minYoe;
    const max = enriched.maxYoe ?? min + 4;
    if (candidate.totalYoe >= min && candidate.totalYoe <= max) {
      yoeFit = 'exact';
      yoeScore = 100;
    } else if (candidate.totalYoe < min) {
      yoeGapYears = min - candidate.totalYoe;
      if (yoeGapYears <= 1.5) {
        yoeFit = 'close';
        yoeScore = 82;
      } else if (yoeGapYears <= 3) {
        yoeFit = 'stretch';
        yoeScore = 58;
      } else {
        yoeFit = 'mismatch';
        yoeScore = Math.max(20, Math.round(50 - (yoeGapYears - 3) * 8));
      }
    } else {
      yoeGapYears = candidate.totalYoe - max;
      if (yoeGapYears <= 2) {
        yoeFit = 'close';
        yoeScore = 86;
      } else if (yoeGapYears <= 4) {
        yoeFit = 'stretch';
        yoeScore = 66;
      } else {
        yoeFit = 'mismatch';
        yoeScore = Math.max(35, Math.round(60 - (yoeGapYears - 4) * 5));
      }
    }
  }

  // 3. Domain affinity (20%)
  const domainAffinity = candidate.currentRole
    ? getDomainAffinity(candidate.roleDomain, enriched.roleDomain)
    : skillsRatio >= 0.6
    ? 0.9
    : 0.65;
  const stackScore = Math.round(domainAffinity * 100);

  // 4. Location & Work Mode (15%)
  const locMatched = candidate.homeCity
    ? isLocationMatch(job.location || '', candidate.homeCity, enriched.workMode, 'all')
    : true;
  const locationScore = candidate.homeCity ? (locMatched ? 100 : 25) : 75;

  // Weighted raw score (0-100, no base-76 inflation)
  let rawScore = Math.round(
    skillsScore * 0.45 + yoeScore * 0.2 + stackScore * 0.2 + locationScore * 0.15
  );

  // Hard gates
  const gatesTriggered: string[] = [];
  if (!hasCandidateSkills) {
    gatesTriggered.push('no_candidate_skills');
    rawScore = Math.min(rawScore, 62);
  }
  if (
    (nonGenericRequiredTotal >= 2 &&
      nonGenericRequiredMatched / nonGenericRequiredTotal < 0.5) ||
    (nonGenericRequiredTotal === 1 && nonGenericRequiredMatched === 0)
  ) {
    gatesTriggered.push('missing_primary_stack');
    rawScore = Math.min(rawScore, 71);
  }
  if (yoeFit === 'mismatch') {
    gatesTriggered.push('yoe_mismatch');
    rawScore = Math.min(rawScore, 72);
  }
  if (domainAffinity < 0.35 && candidate.roleDomain !== 'general_tech') {
    gatesTriggered.push('domain_mismatch');
    rawScore = Math.min(rawScore, 68);
  }
  if (candidate.homeCity && !locMatched) {
    gatesTriggered.push('location_mismatch');
    rawScore = Math.min(rawScore, 73);
  }

  const matchScore = Math.max(15, Math.min(99, rawScore));
  const band: MatchBand =
    matchScore >= 84
      ? 'strong'
      : matchScore >= 74
      ? 'good'
      : matchScore >= 60
      ? 'stretch'
      : 'weak';
  const isRecommended =
    hasCandidateSkills && gatesTriggered.length === 0 && matchScore >= 74;

  // Concise, truthful explanation
  const reasonParts: string[] = [];
  if (matchingSkills.length > 0) {
    reasonParts.push(`Matches ${matchingSkills.slice(0, 4).join(', ')}`);
  }
  if (yoeFit === 'exact' && enriched.minYoe !== null) {
    reasonParts.push(`${candidate.totalYoe} yrs exp fits ${enriched.minYoe}-${enriched.maxYoe ?? enriched.minYoe + 4} yrs`);
  } else if (yoeFit === 'mismatch' && enriched.minYoe !== null) {
    reasonParts.push(`Requires ${enriched.minYoe}+ yrs exp (profile: ${candidate.totalYoe} yrs)`);
  }
  if (candidate.currentCompany && job.company_name && isSameCompany(candidate.currentCompany, job.company_name)) {
    reasonParts.push(
      candidate.isStillWorking
        ? `Internal mobility at ${job.company_name}`
        : `Alumni opportunity at ${job.company_name}`
    );
  } else if (candidate.homeCity && locMatched) {
    reasonParts.push(`Located in ${candidate.homeCity} / compatible remote`);
  }

  const whyYouMatch =
    reasonParts.length > 0
      ? `${reasonParts.join(' · ')}.`
      : candidate.homeCity
      ? `Active role in ${job.location || candidate.homeCity}.`
      : 'Active role matching your search filters.';

  return {
    matchScore,
    band,
    isRecommended,
    matchBreakdown: {
      skillsScore,
      experienceScore: yoeScore,
      stackScore,
      locationScore,
    },
    matchingSkills: matchingSkills.slice(0, 8),
    missingSkills: missingSkills.slice(0, 4),
    whyYouMatch,
    yoeFit,
    gatesTriggered,
  };
}

const BAND_ORDER: Record<MatchBand, number> = {
  strong: 0,
  good: 1,
  stretch: 2,
  weak: 3,
};

export function rankMatchedJobs<
  T extends { id: string; match_score?: number | null; band?: MatchBand; created_at?: string | null }
>(jobs: T[]): T[] {
  return [...jobs].sort((a, b) => {
    const bandA = BAND_ORDER[a.band || 'weak'];
    const bandB = BAND_ORDER[b.band || 'weak'];
    if (bandA !== bandB) return bandA - bandB;

    const scoreA = a.match_score ?? 0;
    const scoreB = b.match_score ?? 0;
    if (scoreB !== scoreA) return scoreB - scoreA;

    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;

    return String(a.id).localeCompare(String(b.id));
  });
}

export async function syncCandidateProfileToDb(
  supabase: any,
  userId: string,
  resumeId: string | null,
  doc: ResumeDocument,
  fallbackLocation?: string,
  fallbackRole?: string
): Promise<void> {
  try {
    const profile = buildCandidateProfile(doc, {
      userId,
      fallbackLocation,
      fallbackRole,
    });

    const { data: existing } = await supabase
      .from('candidate_profiles')
      .select('resume_hash, profile_version')
      .eq('user_id', userId)
      .maybeSingle();

    const nextVersion =
      existing && existing.resume_hash !== profile.resumeHash
        ? (existing.profile_version || 1) + 1
        : existing?.profile_version || 1;

    await supabase.from('candidate_profiles').upsert(
      {
        user_id: userId,
        resume_id: resumeId,
        resume_hash: profile.resumeHash,
        canonical_skills: profile.canonicalSkills,
        primary_stack: profile.primaryStack,
        total_yoe: profile.totalYoe,
        seniority_band: profile.seniorityBand,
        role_domain: profile.roleDomain,
        home_city: profile.homeCity,
        profile_version: nextVersion,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  } catch {
    // Non-fatal if candidate_profiles table is not yet migrated
  }
}

export function buildCandidateContextFromProfile(
  profile: CandidateProfileV2
): CandidateMatchingContext {
  return {
    currentRole: profile.currentRole,
    currentCompany: profile.currentCompany,
    isStillWorking: profile.isStillWorking,
  };
}
