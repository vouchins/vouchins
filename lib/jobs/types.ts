import { z } from 'zod';

// ============================================================================
// 1. Resume Document Canonical Schemas
// ============================================================================

export const ContactInfoSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional().default(''),
  location: z.string().optional().default(''),
  linkedinUrl: z.string().optional().default(''),
  githubUrl: z.string().optional().default(''),
  portfolioUrl: z.string().optional().default(''),
  leetcodeUrl: z.string().optional(),
});

export const WorkExperienceItemSchema = z.object({
  id: z.string(),
  company: z.string().min(1, 'Company name is required'),
  roleTitle: z.string().min(1, 'Role title is required'),
  location: z.string().optional(),
  startDate: z.string().default(''),
  endDate: z.string().default('Present'),
  isCurrent: z.boolean().default(false),
  bullets: z.array(z.string()).min(1, 'At least one bullet point is required'),
});

export const EducationItemSchema = z.object({
  id: z.string(),
  institution: z.string().min(1, 'Institution is required'),
  degree: z.string().min(1, 'Degree is required'),
  fieldOfStudy: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().default(''),
  gpaOrHonors: z.string().optional(),
});

export const SkillCategorySchema = z.object({
  category: z.string(),
  items: z.array(z.string()),
});

export const ProjectItemSchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Project title is required'),
  techStack: z.array(z.string()).default([]),
  liveUrl: z.string().optional(),
  repoUrl: z.string().optional(),
  bullets: z.array(z.string()).default([]),
});

export const CandidateExtractedProfileSchema = z.object({
  fullName: z.string().default(''),
  location: z.string().default(''),
  currentJobTitle: z.string().default(''),
  currentCompany: z.string().default(''),
  totalYearsExperience: z.number().min(0).default(0),
  seniorityLevel: z
    .enum(['Entry', 'Mid', 'Senior', 'Staff', 'Lead', 'Principal'])
    .default('Mid'),
  workTypePreference: z
    .enum(['Remote', 'Hybrid', 'Onsite', 'Any'])
    .default('Any'),
  skills: z.array(z.string()).default([]),
  toolsAndPlatforms: z.array(z.string()).default([]),
  highestEducationLevel: z.string().default(''),
  fieldsOfStudy: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
});

export type CandidateExtractedProfile = z.infer<typeof CandidateExtractedProfileSchema>;

export const ResumeDocumentSchema = z.object({
  contact: ContactInfoSchema,
  summary: z.string().default(''),
  skills: z.array(SkillCategorySchema).default([]),
  experience: z.array(WorkExperienceItemSchema).default([]),
  education: z.array(EducationItemSchema).default([]),
  projects: z.array(ProjectItemSchema).optional().default([]),
  certifications: z.array(z.string()).optional().default([]),
  extractedProfile: CandidateExtractedProfileSchema.optional(),
});

export type ContactInfo = z.infer<typeof ContactInfoSchema>;
export type WorkExperienceItem = z.infer<typeof WorkExperienceItemSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type SkillCategory = z.infer<typeof SkillCategorySchema>;
export type ProjectItem = z.infer<typeof ProjectItemSchema>;
export type ResumeDocument = z.infer<typeof ResumeDocumentSchema>;

// ============================================================================
// 2. Evaluation & Suggestion Schemas
// ============================================================================

export const PillarScoresSchema = z.object({
  impact: z.union([z.number(), z.string().transform((s) => parseFloat(s) || 75)]).pipe(z.number().min(0).max(100)),
  relevance: z.union([z.number(), z.string().transform((s) => parseFloat(s) || 75)]).pipe(z.number().min(0).max(100)),
  brevity: z.union([z.number(), z.string().transform((s) => parseFloat(s) || 75)]).pipe(z.number().min(0).max(100)),
});

export const ResumeSuggestionSchema = z.object({
  id: z.string().default(() => `sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
  roleIndex: z.union([z.number().int().nonnegative(), z.string().transform((s) => parseInt(s, 10) || 0)]),
  bulletIndex: z.union([z.number().int().nonnegative(), z.string().transform((s) => parseInt(s, 10) || 0)]),
  pillar: z.string().transform((s) => s.toLowerCase() as 'impact' | 'relevance' | 'brevity'),
  severity: z.string().transform((s) => s.toLowerCase() as 'critical' | 'recommended' | 'optional'),
  originalText: z.string(),
  suggestedRewrite: z.string(),
  rationale: z.string(),
  applied: z.boolean().default(false),
});

export const JobMatchVectorsSchema = z.object({
  detectedRole: z.string().default('Software Engineer'),
  seniority: z.string().default('Senior Software Engineer'),
  primarySkills: z.union([z.array(z.string()), z.string().transform((s) => [s])]).default([]),
  secondarySkills: z.union([z.array(z.string()), z.string().transform((s) => [s])]).default([]),
  estimatedYearsExperience: z.union([z.number(), z.string().transform((s) => parseFloat(s) || 3)]).default(3),
  targetCompanyTier: z.union([z.array(z.string()), z.string().transform((s) => [s])]).default(['Tier 1 Tech']),
  preferredLocations: z.union([z.array(z.string()), z.string().transform((s) => [s])]).default(['Remote']),
});

export const MissingDetailItemSchema = z.object({
  field: z.enum(['summary', 'skills', 'experience', 'metrics', 'contact', 'education']),
  label: z.string(),
  prompt: z.string(),
  impactPoints: z.number().min(1).max(25),
  section: z.string(),
});

export type MissingDetailItem = z.infer<typeof MissingDetailItemSchema>;

export const ResumeEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  pillarScores: PillarScoresSchema,
  domain: z.string().optional(),
  detectedSeniority: z.string(),
  targetRole: z.string(),
  strengths: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  missingDetails: z.array(MissingDetailItemSchema).optional(),
  suggestions: z.array(ResumeSuggestionSchema),
  jobMatchVectors: JobMatchVectorsSchema,
});

export type PillarScores = z.infer<typeof PillarScoresSchema>;
export type ResumeSuggestion = z.infer<typeof ResumeSuggestionSchema>;
export type JobMatchVectors = z.infer<typeof JobMatchVectorsSchema>;
export type ResumeEvaluation = z.infer<typeof ResumeEvaluationSchema>;

// ============================================================================
// 3. Subscription & Rate Limiting Types
// ============================================================================

export type SubscriptionPlanType =
  | 'jobs_pro'
  | 'accelerator_pro'
  | 'premium_bundle'
  | 'fast_lane_free'
  | 'job_pass_free'
  | 'job_pass_pro'
  | 'job_pass_elite'
  | 'free';
export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'expired'
  | 'none'
  | 'free';

export interface SubscriptionInfo {
  hasAccess: boolean;
  status: SubscriptionStatus;
  planType?: SubscriptionPlanType;
  currentPeriodEnd?: string;
  isAdmin?: boolean;
  isPro?: boolean;
  isElite?: boolean;
}

/**
 * Checks whether a user holds active Pro or Elite privileges.
 * Recognizes platform admins, explicit Pro/Elite flags, active/trialing status,
 * and Pro/Elite plan tiers (jobs_pro, premium_bundle, accelerator_pro, job_pass_pro, job_pass_elite).
 */
export function isUserProOrElite(sub?: SubscriptionInfo | null): boolean {
  if (!sub) return false;
  if (sub.isAdmin === true) return true;
  if (sub.isPro === true) return true;
  if (sub.isElite === true) return true;

  const activeStatuses: SubscriptionStatus[] = ['active', 'trialing'];
  if (sub.status && activeStatuses.includes(sub.status)) {
    return true;
  }

  const proPlans: SubscriptionPlanType[] = [
    'jobs_pro',
    'accelerator_pro',
    'premium_bundle',
    'job_pass_pro',
    'job_pass_elite',
  ];
  if (sub.planType && proPlans.includes(sub.planType)) {
    return true;
  }

  return false;
}

export interface UserSubscriptionGuard {
  allowed: boolean;
  userId?: string;
  reason?: 'UNAUTHENTICATED' | 'SUBSCRIPTION_REQUIRED';
  isAdmin?: boolean;
  isPro?: boolean;
}

// ============================================================================
// 4. Default Constructor Utilities
// ============================================================================

export function createDefaultResumeDocument(partial?: Partial<ResumeDocument>): ResumeDocument {
  return {
    contact: {
      fullName: '',
      email: '',
      phone: '',
      location: '',
      linkedinUrl: '',
      githubUrl: '',
      portfolioUrl: '',
      leetcodeUrl: '',
      ...(partial?.contact || {}),
    },
    summary: partial?.summary || '',
    skills: partial?.skills || [],
    experience: partial?.experience || [],
    education: partial?.education || [],
    projects: partial?.projects || [],
    certifications: partial?.certifications || [],
  };
}

// ============================================================================
// 5. Resume Export Configuration (ATS Customization)
// ============================================================================

export type ResumeTemplateId = 'standard' | 'compact' | 'centered' | 'structured' | 'executive' | 'modern';
export type ResumePageSize = 'LETTER' | 'A4';
export type ResumeFontFamily =
  | 'Helvetica'
  | 'Times-Roman'
  | 'Arial'
  | 'Calibri'
  | 'Georgia'
  | 'Garamond'
  | 'Cambria'
  | 'Verdana'
  | 'Courier';
export type ResumeAccentScope = 'all' | 'titles' | 'name';
export type ResumeDateFormat = 'short' | 'full' | 'numeric' | 'year';
export type ResumeBulletStyle = '•' | '-' | '▪' | '▸';

export interface ResumeExportConfig {
  pageSize: ResumePageSize;
  template: ResumeTemplateId;
  accentColor: string;
  accentScope: ResumeAccentScope;
  fontFamily: ResumeFontFamily;
  fontSizes: {
    name: number;
    sectionHeaders: number;
    subHeaders: number;
    bodyText: number;
  };
  dateFormat: ResumeDateFormat;
  bulletStyle: ResumeBulletStyle;
}

export const DEFAULT_EXPORT_CONFIG: ResumeExportConfig = {
  pageSize: 'A4',
  template: 'standard',
  accentColor: '#0A1B5C',
  accentScope: 'all',
  fontFamily: 'Times-Roman',
  fontSizes: {
    name: 21,
    sectionHeaders: 12,
    subHeaders: 11,
    bodyText: 10,
  },
  dateFormat: 'short',
  bulletStyle: '•',
};

// ============================================================================
// 6. AI-Extracted Job Intelligence Schema
// ============================================================================

export const JobExtractedMetadataSchema = z.object({
  normalizedTitle: z.string().default(''),
  locations: z.array(z.string()).default([]),
  companyName: z.string().default(''),
  minYearsExperience: z.number().min(0).nullable().default(null),
  requiredSkills: z.array(z.string()).default([]),
  toolsAndPlatforms: z.array(z.string()).default([]),
  preferredCertifications: z.array(z.string()).default([]),
  workType: z
    .enum(['Remote', 'Hybrid', 'Onsite', 'Unspecified'])
    .default('Unspecified'),
  seniority: z
    .enum(['Entry', 'Mid', 'Senior', 'Staff', 'Lead', 'Principal'])
    .default('Mid'),
  educationRequirement: z.string().default(''),
});

export type JobExtractedMetadata = z.infer<typeof JobExtractedMetadataSchema>;


