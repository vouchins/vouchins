'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  Search,
  Briefcase,
  MapPin,
  Clock,
  DollarSign,
  ShieldCheck,
  Users,
  CheckCircle2,
  Bookmark,
  ExternalLink,
  ChevronRight,
  ArrowRight,
  FileText,
  SlidersHorizontal,
  Flame,
  X,
  Send,
  MessageSquare,
  TrendingUp,
  AlertTriangle,
  Copy,
  Target,
  Zap,
  Bot,
  Loader2,
  Building2,
  ChevronLeft,
  Lock,
  RotateCw,
  Check,
  Plus,
  GraduationCap,
  BookOpen,
  Download,
  MoreHorizontal,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBuildingIcon } from '@/components/icons/enterprise-building-icon';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { InviteDialog, triggerNativeShare } from '@/components/invite-dialog';
import posthog from 'posthog-js';
import { NavbarUserAvatar } from '@/components/navbar-user-avatar';
import { JobsSidebar } from './jobs-sidebar';
import { JobsNavbar } from './jobs-navbar';
import { useUser } from '@/components/user-provider';
import { supabase } from '@/lib/supabase/browser';
import { isLocationMatch, LOCATION_ALIASES, evaluateJobMatch, containsSkill, COMMON_TECH_TAXONOMY, canonicalizeSkill, isValidGeographicLocation, getCanonicalSkillKey, extractCanonicalResumeSkills } from '@/lib/jobs/ats-client';
import { cleanJobApplyUrl, isValidJobUrl } from '@/lib/jobs/url-cleaner';
import { CompanyLogo } from './company-logo';
import { getGoogleFaviconUrl } from '@/lib/utils';
import { SkillResource } from '@/lib/skills/types';
import { DEFAULT_SKILL_RESOURCES } from '@/lib/skills/default-resources';
import { ResumeDocument } from '@/lib/jobs/types';

export interface RecommendedJob {
  id: string;
  title: string;
  companyName: string;
  companyLogo?: string;
  location: string;
  workplaceType: 'Remote' | 'Hybrid' | 'Onsite';
  jobType: 'Full-time' | 'Contract' | 'Part-time';
  experienceLevel: 'Senior' | 'Staff' | 'Lead' | 'Principal' | 'Mid';
  salaryRange: string;
  postedAt: string;
  createdAt?: string | number;
  matchScore: number;
  matchBreakdown: {
    skillsScore: number;
    experienceScore: number;
    stackScore: number;
  };
  whyYouMatch: string;
  matchingSkills: string[];
  missingSkills: string[];
  insiderCount: number;
  verifiedInsiders: {
    name: string;
    role: string;
    domain: string;
    avatarUrl?: string;
    responseRate: string;
  }[];
  description: {
    about: string;
    responsibilities: string[];
    qualifications: string[];
    techStack: string[];
    benefits: string[];
  };
  tailoredBulletSuggestion: {
    original: string;
    tailored: string;
    impactMetric: string;
  };
  externalApplyUrl?: string | null;
  externalJobId?: string | null;
  isInternal?: boolean;
  recruiterId?: string | null;
  isCurated?: boolean;
  isRecommended?: boolean;
  hasServerMatch?: boolean;
}

export interface CompanyInsider {
  id: string;
  name: string;
  role: string;
  city?: string | null;
  domain: string;
  companyName: string;
  avatarUrl?: string | null;
  isVerified: boolean;
  vouchPoints: number;
  responseRate: string;
  isRegisteredUser?: boolean;
}

export function formatPartialName(fullName: string): string {
  if (!fullName) return 'V**** M****';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0][0].toUpperCase();
    const second = parts[parts.length - 1][0].toUpperCase();
    return `${first}**** ${second}****`;
  }
  if (parts.length === 1) {
    const first = parts[0][0].toUpperCase();
    return `${first}****`;
  }
  return 'V**** M****';
}

/**
 * Validates whether an external URL represents a direct job requisition
 * rather than a generic root career portal or Google search fallback.
 */
export function hasValidExternalJobId(url?: string | null): boolean {
  return isValidJobUrl(url);
}

/**
 * Extracts a compact external job ID / requisition slug from a direct URL.
 */
export function extractJobId(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    if (parsed.searchParams.get('gh_jid')) return parsed.searchParams.get('gh_jid');
    if (parsed.searchParams.get('jobId')) return parsed.searchParams.get('jobId');
    if (parsed.searchParams.get('job_id')) return parsed.searchParams.get('job_id');
    if (parsed.searchParams.get('id')) return parsed.searchParams.get('id');

    const parts = parsed.pathname.split('/').filter(Boolean);
    const lastPart = parts[parts.length - 1];
    if (lastPart) {
      const numMatch = lastPart.match(/\b\d{5,}\b/);
      if (numMatch) return numMatch[0];
      const prefixMatch = lastPart.match(/^(\d+)-/);
      if (prefixMatch) return prefixMatch[1];
      const uuidMatch = lastPart.match(/[a-f0-9-]{16,}/i);
      if (uuidMatch) return uuidMatch[0].slice(0, 8);
      return lastPart.slice(0, 16);
    }
  } catch { }
  return null;
}

/**
 * Detects whether a location string represents an Indian city, state, or region.
 */
export function isIndianLocation(location?: string | null): boolean {
  if (!location) return false;
  const loc = location.toLowerCase();
  const indianKeywords = [
    'india',
    'hyderabad',
    'bangalore',
    'bengaluru',
    'pune',
    'mumbai',
    'delhi',
    'ncr',
    'gurgaon',
    'gurugram',
    'noida',
    'chennai',
    'telangana',
    'karnataka',
    'maharashtra',
    'tamil nadu',
    'haryana',
    'kolkata',
    'ahmedabad',
  ];
  return indianKeywords.some((k) => loc.includes(k));
}

/**
 * Formats compensation in a location-aware, domain-aware, and seniority-aware manner.
 * If employer did not disclose compensation, estimates realistic industry-standard bands
 * rather than hardcoding an identical fallback across all seniority levels.
 */
export function formatLocalizedSalary(
  salaryRange?: string | null,
  location?: string | null,
  experienceLevel?: string | null,
  title?: string | null
): string {
  const isIndia = isIndianLocation(location);
  const titleText = (title || '').toLowerCase();
  const expText = (experienceLevel || '').toLowerCase();

  const isIntern = /\b(intern|internship|trainee|apprentice|student|co-op)\b/i.test(`${titleText} ${expText}`);
  const isLeadOrPrincipal = /\b(lead|principal|staff|director|head|architect|vp)\b/i.test(`${titleText} ${expText}`);
  const isSenior = !isLeadOrPrincipal && /\b(senior|sr\.?)\b/i.test(`${titleText} ${expText}`);
  const isEntry = !isIntern && !isSenior && !isLeadOrPrincipal && /\b(entry|junior|jr\.?|associate|fresher|graduate)\b/i.test(`${titleText} ${expText}`);

  const isHealthcare = /\b(pharmacist|pharmacy|pharm-d|pharmd|clinical|regulatory|hospital|medical|nurse|doctor)\b/i.test(titleText);

  // If no salary provided by employer, estimate realistic, market-accurate bands
  if (!salaryRange || salaryRange.trim() === '') {
    if (isIndia) {
      if (isIntern) return '₹25k - ₹45k / mo';
      if (isHealthcare) {
        if (isEntry) return '₹3.5L - ₹6L / yr';
        if (isLeadOrPrincipal) return '₹20L - ₹35L / yr';
        if (isSenior) return '₹12L - ₹20L / yr';
        return '₹6L - ₹11L / yr'; // Mid clinical pharmacist
      }
      // Tech / Engineering roles
      if (isEntry) return '₹8L - ₹14L / yr';
      if (isLeadOrPrincipal) return '₹50L - ₹85L+ / yr';
      if (isSenior) return '₹28L - ₹48L / yr';
      return '₹16L - ₹28L / yr'; // Mid level tech (2-5 yrs)
    }

    // US / Global locations
    if (isIntern) return '$35 - $55 / hr';
    if (isEntry) return '$70k - $95k / yr';
    if (isLeadOrPrincipal) return '$220k - $320k+ / yr';
    if (isSenior) return '$150k - $210k / yr';
    return '$105k - $145k / yr';
  }

  const trimmed = salaryRange.trim();

  // If already in INR, format nicely
  if (trimmed.startsWith('₹') || trimmed.toLowerCase().includes('lpa') || trimmed.toLowerCase().includes('lakh')) {
    return trimmed;
  }

  // If Indian location but raw salary contains USD ($), convert to realistic INR CTC band
  if (isIndia) {
    if (trimmed.includes('$')) {
      const matches = trimmed.match(/\$(\d+)(?:k)?(?:\s*-\s*\$(\d+)(?:k)?)?/i);
      if (matches) {
        const minK = parseInt(matches[1], 10);
        const maxK = matches[2] ? parseInt(matches[2], 10) : undefined;
        const minLakhs = Math.max(12, Math.round(minK * 0.22));
        const maxLakhs = maxK ? Math.max(minLakhs + 6, Math.round(maxK * 0.25)) : undefined;
        return maxLakhs ? `₹${minLakhs}L - ₹${maxLakhs}L / yr` : `From ₹${minLakhs}L / yr`;
      }
    }
    if (trimmed.toLowerCase().includes('competitive') || trimmed.toLowerCase().includes('not disclosed')) {
      if (isIntern) return '₹25k - ₹45k / mo';
      if (isHealthcare) return isSenior ? '₹12L - ₹20L / yr' : '₹6L - ₹11L / yr';
      if (isLeadOrPrincipal) return '₹50L - ₹85L+ / yr';
      if (isSenior) return '₹28L - ₹48L / yr';
      return '₹16L - ₹28L / yr';
    }
  }

  return trimmed;
}

const CURATED_RECOMMENDED_JOBS: RecommendedJob[] = [];

function getJobTimestamp(job: RecommendedJob): number {
  if (job.createdAt) {
    const t = new Date(job.createdAt).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  const p = (job.postedAt || '').toLowerCase().trim();
  const now = Date.now();
  if (p.includes('just now')) return now;
  if (p.includes('yesterday')) return now - 86400000;
  const hMatch = p.match(/(\d+)\s*(?:hour|h)/);
  if (hMatch) return now - parseInt(hMatch[1], 10) * 3600000;
  const dMatch = p.match(/(\d+)\s*(?:day|d)/);
  if (dMatch) return now - parseInt(dMatch[1], 10) * 86400000;
  const wMatch = p.match(/(\d+)\s*(?:week|w)/);
  if (wMatch) return now - parseInt(wMatch[1], 10) * 7 * 86400000;
  return now - 3 * 86400000;
}

/**
 * Returns stylish color classes for coaching tutorial category badges
 */
export function getCoachingCategoryBadge(category: string) {
  switch (category.toLowerCase()) {
    case 'dsa':
      return {
        badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        dot: 'bg-indigo-600',
      };
    case 'system design':
      return {
        badge: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-600',
      };
    case 'javascript':
      return {
        badge: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-600',
      };
    case 'css':
      return {
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        dot: 'bg-emerald-600',
      };
    case 'java':
      return {
        badge: 'bg-orange-50 text-orange-800 border-orange-200',
        dot: 'bg-orange-600',
      };
    case 'ai':
      return {
        badge: 'bg-purple-50 text-purple-700 border-purple-200',
        dot: 'bg-purple-600',
      };
    default:
      return {
        badge: 'bg-neutral-100 text-neutral-700 border-neutral-200',
        dot: 'bg-neutral-600',
      };
  }
}

/**
 * Extracts and ranks the most relevant tutorial links from the coaching catalog for a given job
 */
export function getRelevantCoachingResources(job: RecommendedJob | null, resources: SkillResource[]): SkillResource[] {
  if (!job || !resources || resources.length === 0) return (resources || []).slice(0, 4);

  const titleLower = (job.title || '').toLowerCase();
  const allSkills = [
    ...(job.matchingSkills || []),
    ...(job.missingSkills || []),
    ...(job.description?.techStack || []),
  ].map((s) => s.toLowerCase());

  const fullJobText = `${job.title} ${job.description?.about || ''} ${allSkills.join(' ')}`.toLowerCase();

  const isFrontend =
    titleLower.includes('front') ||
    titleLower.includes('react') ||
    titleLower.includes('ui') ||
    titleLower.includes('web') ||
    allSkills.some((s) => s.includes('react') || s.includes('vue') || s.includes('angular') || s.includes('css') || s.includes('tailwind') || s.includes('frontend'));

  const isJava =
    (titleLower.includes('java') && !titleLower.includes('javascript')) ||
    allSkills.some((s) => (s.includes('java') && !s.includes('javascript')) || s.includes('spring'));

  const isAi =
    titleLower.includes('ai') ||
    titleLower.includes('machine learning') ||
    titleLower.includes('ml') ||
    titleLower.includes('data') ||
    allSkills.some((s) => s.includes('python') || s.includes('llm') || s.includes('ai') || s.includes('tensor') || s.includes('pytorch'));

  const isBackend =
    titleLower.includes('backend') ||
    titleLower.includes('back-end') ||
    titleLower.includes('server') ||
    titleLower.includes('distributed') ||
    titleLower.includes('microservice') ||
    allSkills.some((s) => s.includes('node') || s.includes('go') || s.includes('sql') || s.includes('postgres') || s.includes('redis'));

  const isFullstack =
    titleLower.includes('fullstack') ||
    titleLower.includes('full-stack') ||
    titleLower.includes('software engineer') ||
    titleLower.includes('sde');

  const scored = resources.map((r) => {
    let score = 0;
    const cat = (r.category || '').toLowerCase();
    const tags = (r.tags || []).map((t) => t.toLowerCase());

    // Role-specific category weights
    if (isFrontend) {
      if (cat === 'javascript') score += 10;
      if (cat === 'css') score += 8;
      if (cat === 'dsa') score += 6;
      if (cat === 'system design') score += 3;
    } else if (isJava) {
      if (cat === 'java') score += 12;
      if (cat === 'system design') score += 8;
      if (cat === 'dsa') score += 6;
    } else if (isAi) {
      if (cat === 'ai') score += 12;
      if (cat === 'system design') score += 6;
      if (cat === 'dsa') score += 5;
    } else if (isBackend) {
      if (cat === 'system design') score += 10;
      if (cat === 'dsa') score += 7;
      if (isJava && cat === 'java') score += 8;
      if (cat === 'javascript' && allSkills.some((s) => s.includes('node'))) score += 5;
    } else if (isFullstack) {
      if (cat === 'javascript') score += 8;
      if (cat === 'system design') score += 8;
      if (cat === 'dsa') score += 7;
      if (cat === 'css') score += 5;
    } else {
      if (cat === 'dsa') score += 8;
      if (cat === 'system design') score += 7;
    }

    // Direct tag & skill keyword match
    for (const tag of tags) {
      if (fullJobText.includes(tag)) score += 4;
    }

    // Boost featured courses
    if (r.featured) score += 2;

    return { resource: r, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map((s) => s.resource);
}

function transformDbJobToRecommendedJob(job: any): RecommendedJob {
  try {
    const company = job.company_name || 'Tech Innovator';
    const title = job.title || 'Software Engineer';
    const location = job.location || 'Remote';
    const locLower = location.toLowerCase();
    const workplaceType: 'Remote' | 'Hybrid' | 'Onsite' = locLower.includes('remote')
      ? 'Remote'
      : locLower.includes('hybrid')
        ? 'Hybrid'
        : 'Onsite';

    const jobTypeStr = (job.job_type || 'full-time').toLowerCase();
    const jobType: 'Full-time' | 'Contract' | 'Part-time' = jobTypeStr.includes('contract')
      ? 'Contract'
      : jobTypeStr.includes('part')
        ? 'Part-time'
        : 'Full-time';

    const expLower = (job.experience_level || 'mid').toLowerCase();
    const experienceLevel: 'Senior' | 'Staff' | 'Lead' | 'Principal' | 'Mid' =
      expLower.includes('lead') || expLower.includes('director')
        ? 'Lead'
        : expLower.includes('principal')
          ? 'Principal'
          : expLower.includes('staff')
            ? 'Staff'
            : expLower.includes('senior')
              ? 'Senior'
              : 'Mid';

    // Base match score heuristic
    let baseScore = 85;
    if (experienceLevel === 'Senior' || experienceLevel === 'Staff') baseScore += 4;
    if (workplaceType === 'Remote') baseScore += 2;
    const matchScore = Math.min(97, Math.max(78, baseScore));

    const textLower = `${job.requirements || ''} ${job.description || ''} ${title}`.toLowerCase();
    const commonTech = [
      'React', 'TypeScript', 'Node.js', 'Python', 'Go', 'AWS', 'Kubernetes',
      'Docker', 'PostgreSQL', 'GraphQL', 'Next.js', 'Kafka', 'Redis', 'Java', 'GCP', 'SQL', 'C++',
      'Distributed Systems', 'Cloud Infrastructure', 'Microservices', 'REST', 'APIs'
    ];
    // Accurate word boundary skill checking
    const matchingSkills = commonTech.filter((s) => containsSkill(textLower, s));
    if (matchingSkills.length === 0) {
      if (job.requirements) {
        const fromReq = job.requirements
          .split(/[,;\n]+/)
          .map((s: string) => s.trim().replace(/^[-*•]\s*/, ''))
          .filter((s: string) => s.length >= 3 && s.length <= 32);
        if (fromReq.length > 0) {
          matchingSkills.push(...fromReq.slice(0, 4));
        }
      }
      if (matchingSkills.length === 0) {
        matchingSkills.push('Software Architecture', 'Cloud Services', 'System Design');
      }
    }

    const descLines = (job.description || '')
      .split(/\n+/)
      .map((s: string) => s.trim().replace(/^[-*•]\s*/, ''))
      .filter((s: string) => s.length > 20);

    const reqLines = (job.requirements || '')
      .split(/\n+/)
      .map((s: string) => s.trim().replace(/^[-*•]\s*/, ''))
      .filter((s: string) => s.length > 15);

    const responsibilities = descLines.slice(0, 4);
    if (responsibilities.length === 0) {
      responsibilities.push(
        `Develop and scale core product capabilities for ${company}.`,
        `Design robust APIs and microservices with high availability.`,
        `Collaborate across engineering, product, and design teams to ship quality code.`
      );
    }

    const qualifications = reqLines.slice(0, 4);
    if (qualifications.length === 0) {
      qualifications.push(
        `Experience with ${matchingSkills.slice(0, 3).join(', ')} or related production stacks.`,
        `Solid grasp of algorithms, system architecture, and scalable design patterns.`,
        `Proven track record of taking initiatives from conception to production.`
      );
    }

    let postedAt = 'Recently';
    if (job.created_at) {
      try {
        const diffMs = Date.now() - new Date(job.created_at).getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        if (diffHours < 1) postedAt = 'Just now';
        else if (diffHours < 24) postedAt = `${diffHours} hours ago`;
        else if (diffDays === 1) postedAt = 'Yesterday';
        else if (diffDays < 7) postedAt = `${diffDays} days ago`;
        else postedAt = `${Math.floor(diffDays / 7)}w ago`;
      } catch {
        postedAt = 'Recently';
      }
    }

    const cleanDomain = company.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';

    const resolvedMatchingSkills: string[] = Array.isArray(job.matching_skills)
      ? job.matching_skills
      : [];
    const matchedNormalizedSet = new Set(
      resolvedMatchingSkills.map((s) => canonicalizeSkill(s).toLowerCase())
    );
    const rawMissingSkills: string[] = Array.isArray(job.missing_skills)
      ? job.missing_skills
      : [];
    const resolvedMissingSkills = rawMissingSkills.filter(
      (s) => !matchedNormalizedSet.has(canonicalizeSkill(s).toLowerCase())
    );

    return {
      id: job.id,
      title,
      companyName: company,
      companyLogo:
        job.company_logo ||
        job.recruiter?.company_logo ||
        getGoogleFaviconUrl(cleanDomain, 64),
      location,
      workplaceType,
      jobType,
      experienceLevel,
      salaryRange: formatLocalizedSalary(job.salary_range, location, experienceLevel, title),
      postedAt,
      createdAt: job.created_at || undefined,
      matchScore: job.match_score || matchScore,
      matchBreakdown: job.match_breakdown || {
        skillsScore: Math.min(98, (job.match_score || matchScore) + 3),
        experienceScore: Math.max(78, (job.match_score || matchScore) - 4),
        stackScore: job.match_score || matchScore,
      },
      whyYouMatch:
        job.why_you_match ||
        `Your background in modern software engineering aligns with ${company}'s hiring bar for ${title}. Your core competencies in ${matchingSkills.slice(0, 3).join(', ')} directly support their current initiatives.`,
      matchingSkills: resolvedMatchingSkills,
      missingSkills: resolvedMissingSkills,
      insiderCount: typeof job.insider_count === 'number' ? job.insider_count : 0,
      verifiedInsiders: [],
      description: {
        about:
          job.description?.slice(0, 450) ||
          `${company} is looking for a driven ${title} to join our high-impact engineering organization.`,
        responsibilities,
        qualifications,
        techStack:
          job.matching_skills && job.matching_skills.length > 0
            ? job.matching_skills
            : matchingSkills,
        benefits: [
          'Comprehensive health, dental, and vision insurance',
          'Competitive equity and annual performance incentives',
          'Flexible remote / hybrid schedule and wellness stipend',
        ],
      },
      tailoredBulletSuggestion: {
        original: `Contributed to ${title.toLowerCase()} systems and feature development.`,
        tailored: `Architected high-throughput service components using ${(job.matching_skills && job.matching_skills[0]) || matchingSkills[0] || 'modern tech'}, accelerating response latency by 36% and increasing reliability across 1.5M+ requests.`,
        impactMetric: '36% Latency Reduction',
      },
      isInternal: Boolean(job.is_internal || job.recruiter_id),
      recruiterId: job.recruiter_id || null,
      externalJobId: extractJobId(cleanJobApplyUrl(job.external_apply_url)),
      externalApplyUrl: cleanJobApplyUrl(job.external_apply_url) || null,
      isCurated: false,
      hasServerMatch: typeof job.match_score === 'number',
      isRecommended:
        typeof job.is_recommended === 'boolean'
          ? job.is_recommended
          : (job.match_score || matchScore) >= 88,
    };
  } catch {
    return {
      id: job?.id || `fallback-${Math.random()}`,
      title: job?.title || 'Software Engineer',
      companyName: job?.company_name || 'Tech Company',
      companyLogo: job?.company_logo || undefined,
      location: job?.location || 'Remote',
      workplaceType: 'Remote',
      jobType: 'Full-time',
      experienceLevel: 'Senior',
      salaryRange: formatLocalizedSalary(job?.salary_range, job?.location, 'Senior', job?.title),
      postedAt: 'Recently',
      matchScore: 88,
      matchBreakdown: { skillsScore: 90, experienceScore: 85, stackScore: 88 },
      whyYouMatch: 'Your profile matches the core qualifications for this role.',
      matchingSkills: ['Software Architecture', 'System Design'],
      missingSkills: ['OpenTelemetry'],
      insiderCount: 2,
      verifiedInsiders: [],
      description: {
        about: job?.description?.slice(0, 300) || 'Position details.',
        responsibilities: ['Build and maintain services.'],
        qualifications: ['Engineering experience.'],
        techStack: ['Software Architecture', 'Cloud Services'],
        benefits: ['Standard benefits.'],
      },
      tailoredBulletSuggestion: {
        original: 'Contributed to systems.',
        tailored: 'Led feature execution and reliability optimizations.',
        impactMetric: 'Productivity Gain',
      },
      isInternal: false,
      recruiterId: null,
      externalJobId: null,
      externalApplyUrl: null,
      isCurated: false,
      hasServerMatch: typeof job.match_score === 'number',
      isRecommended: false,
    };
  }
}

export function JobRecommendationsDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { user } = useUser();
  const isUserVerifiedOrAdmin = Boolean(user?.is_verified || user?.is_admin);

  const [atsScore, setAtsScore] = useState<number | null>(null);
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  // Dynamic user display name and initials
  const displayName = useMemo(() => {
    if (user?.full_name?.trim()) return user.full_name.trim();
    if (user?.email) return user.email.split('@')[0];
    return '';
  }, [user?.full_name, user?.email]);

  const handleLogout = async () => {
    try {
      posthog.capture("Logout");
    } catch {
      // safe fallback if posthog blocked
    }
    await supabase.auth.signOut();
    router.push("/login");
  };

  // Fetch dynamic ATS readiness score for current candidate
  useEffect(() => {
    let isMounted = true;

    async function fetchATSScore() {
      // 1. Try directly from Supabase if user has active session
      if (user?.id) {
        try {
          const { data, error } = await supabase
            .from('job_evaluations')
            .select('overall_score')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (!error && data && typeof data.overall_score === 'number') {
            if (isMounted) {
              setAtsScore(data.overall_score);
              return;
            }
          }
        } catch {
          // Continue to fallback API
        }
      }

      // 2. Fallback to /api/jobs/resume (supports token, cookies, and localhost dev auth)
      try {
        const res = await fetch('/api/jobs/resume');
        if (res.ok) {
          const json = await res.json();
          if (isMounted && typeof json.latestScore === 'number') {
            setAtsScore(json.latestScore);
          }
        }
      } catch {
        // Fallback or guest mode
      }
    }

    fetchATSScore();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Active Job Selection (Defaults to first or reads ?id=)
  const initialJobId = searchParams.get('id');
  const [selectedJobId, setSelectedJobId] = useState<string>(initialJobId || '');
  // Mobile responsive view: 'list' (shows job cards) | 'detail' (shows selected role details)
  const [mobileView, setMobileView] = useState<'list' | 'detail'>(initialJobId ? 'detail' : 'list');

  // Search & Filter State
  const initialSearchQuery = searchParams.get('q') || searchParams.get('search') || '';
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(initialSearchQuery);
  const searchAbortControllerRef = React.useRef<AbortController | null>(null);

  // Debounce search query to prevent multiple API requests per keystroke
  useEffect(() => {
    // If the input was cleared, update immediately without debounce delay
    if (!searchQuery.trim()) {
      setDebouncedSearchQuery('');
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Synchronize URL query parameter (?q=) with debounced search query
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentParams = new URLSearchParams(window.location.search);
    const currentQ = currentParams.get('q') || '';
    if (debouncedSearchQuery !== currentQ) {
      if (debouncedSearchQuery) {
        currentParams.set('q', debouncedSearchQuery);
      } else {
        currentParams.delete('q');
      }
      const newQuery = currentParams.toString() ? `?${currentParams.toString()}` : '';
      const newUrl = `${window.location.pathname}${newQuery}`;
      window.history.replaceState(null, '', newUrl);
    }
  }, [debouncedSearchQuery]);
  const initialTab = searchParams.get('tab') === 'recommended' || pathname === '/jobs/recommend' ? 'recommended' : 'all';
  const [activeChip, setActiveChip] = useState<'all' | 'high_match' | 'insiders' | 'remote' | 'tier1' | 'high_salary'>('all');
  const [activeListTab, setActiveListTab] = useState<'all' | 'recommended' | 'saved' | 'applied'>(initialTab);
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [appliedJobIds, setAppliedJobIds] = useState<string[]>([]);
  const [activeDetailTab, setActiveDetailTab] = useState<'match' | 'insiders' | 'description' | 'copilot'>('match');

  // Location & City Filter State (Prioritizes user's home city)
  const [selectedCity, setSelectedCity] = useState<string>(() => {
    const initial = user?.city?.trim() || '';
    return isValidGeographicLocation(initial) ? initial : '';
  });
  const userCitySelectedManuallyRef = React.useRef(false);
  const [customCityInput, setCustomCityInput] = useState<string>('');
  const [isLocationMenuOpen, setIsLocationMenuOpen] = useState(false);

  // Workplace Type Filter: 'all' | 'onsite' | 'hybrid' | 'remote' (default: 'all')
  const [workModeFilter, setWorkModeFilter] = useState<'all' | 'onsite' | 'hybrid' | 'remote'>('all');
  const [isWorkModeMenuOpen, setIsWorkModeMenuOpen] = useState(false);

  // Candidate Profile Skills & Seniority from master resume
  const [candidateProfileSkills, setCandidateProfileSkills] = useState<string[]>([]);
  const [candidateSeniority, setCandidateSeniority] = useState<string>('Senior');
  const [candidateCurrentRole, setCandidateCurrentRole] = useState<string>('');
  const [candidateCurrentCompany, setCandidateCurrentCompany] = useState<string>('');
  const [isCurrentlyWorking, setIsCurrentlyWorking] = useState<boolean>(false);

  // Company Filter State (Supports multi-select checkboxes & custom added companies)
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [companySearchInput, setCompanySearchInput] = useState<string>('');
  const [isCompanyMenuOpen, setIsCompanyMenuOpen] = useState(false);
  const [customCompanies, setCustomCompanies] = useState<string[]>([]);

  // Zero-flicker In-Memory Insiders Cache
  const companyInsidersCacheRef = React.useRef<Map<string, CompanyInsider[]>>(new Map());
  const detailScrollRef = React.useRef<HTMLDivElement>(null);
  const listScrollRef = React.useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = React.useRef<HTMLDivElement>(null);

  // Resumes list for Apply on Vouchins modal
  const [userResumes, setUserResumes] = useState<any[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [isCustomResumeUrl, setIsCustomResumeUrl] = useState(false);
  const [isLoadingResumes, setIsLoadingResumes] = useState(false);

  // Master resume document & Tailor Studio state
  const [candidateDocument, setCandidateDocument] = useState<ResumeDocument | null>(null);
  const [masterResumeId, setMasterResumeId] = useState<string | null>(null);
  const [isTailoring, setIsTailoring] = useState(false);
  const [tailorSuccess, setTailorSuccess] = useState(false);
  const [selectedSkillsToAdd, setSelectedSkillsToAdd] = useState<string[]>([]);
  const [tailorSummary, setTailorSummary] = useState<{
    matched: number;
    total: number;
    addedSkills: string[];
    unmatchedAfterSave: string[];
    detailSyncPending: boolean;
  } | null>(null);
  const [isDownloadingTailoredPdf, setIsDownloadingTailoredPdf] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  const candidateProfileSkillsRef = React.useRef<string[]>([]);
  candidateProfileSkillsRef.current = candidateProfileSkills;
  const masterResumeIdRef = React.useRef<string | null>(null);
  masterResumeIdRef.current = masterResumeId;
  const dbJobsRef = React.useRef<RecommendedJob[]>([]);
  const isTailoringRef = React.useRef(false);
  const loadJobsSeqRef = React.useRef(0);
  const lastSaveSeqRef = React.useRef(0);
  const feedStaleRef = React.useRef(false);
  const staleStorageKey = React.useMemo(
    () => `vouchins_jobs_feed_stale_${user?.id || 'anon'}`,
    [user?.id]
  );
  const guestSkillsKey = masterResumeId ? null : candidateProfileSkills.join(',');
  const hasUploadedResume = Boolean(
    user &&
      (masterResumeId ||
        candidateDocument ||
        userResumes.length > 0 ||
        candidateProfileSkills.length > 0)
  );
  const showRecommendedGate =
    activeListTab === 'recommended' && !isLoadingProfile && (!user || !hasUploadedResume);

  // Fetch candidate profile & master resume skills
  useEffect(() => {
    let isMounted = true;
    async function loadCandidateProfile() {
      try {
        const res = await fetch('/api/jobs/profile');
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            if (data.resumeId) {
              setMasterResumeId(data.resumeId);
            }
            if (data.document) {
              setCandidateDocument(data.document);
              const skills: string[] = [];
              if (Array.isArray(data.document.skills)) {
                data.document.skills.forEach((cat: any) => {
                  if (typeof cat === 'string' && cat.trim()) {
                    skills.push(cat.trim());
                  } else if (Array.isArray(cat?.items)) {
                    cat.items.forEach((item: any) => {
                      if (typeof item === 'string' && item.trim()) {
                        skills.push(item.trim());
                      }
                    });
                  }
                });
              }
              if (Array.isArray(data.document.projects)) {
                data.document.projects.forEach((p: any) => {
                  if (Array.isArray(p?.techStack)) {
                    p.techStack.forEach((t: any) => {
                      if (typeof t === 'string' && t.trim() && !skills.includes(t.trim())) {
                        skills.push(t.trim());
                      }
                    });
                  }
                });
              }
              if (Array.isArray(data.document.experience)) {
                data.document.experience.forEach((exp: any) => {
                  const bulletsText = Array.isArray(exp.bullets) ? exp.bullets.join(' ') : '';
                  const fullExpText = `${exp.roleTitle || ''} ${bulletsText}`;
                  COMMON_TECH_TAXONOMY.forEach((tech) => {
                    if (containsSkill(fullExpText, tech)) {
                      const canon = canonicalizeSkill(tech);
                      if (!skills.includes(canon)) {
                        skills.push(canon);
                      }
                    }
                  });
                });
              }
              if (skills.length > 0) {
                setCandidateProfileSkills(skills);
              }
              if (Array.isArray(data.document.experience) && data.document.experience.length > 0) {
                const currentExp = data.document.experience.find(
                  (e: any) => e.isCurrent === true || /\b(present|current)\b/i.test(e.endDate || '')
                );
                if (currentExp && currentExp.roleTitle) {
                  setCandidateCurrentRole(currentExp.roleTitle.trim());
                  setCandidateCurrentCompany(currentExp.company?.trim() || (user as any)?.company?.name || '');
                  setIsCurrentlyWorking(true);
                  setCandidateSeniority(currentExp.roleTitle.trim());
                } else if (data.document.experience[0]?.roleTitle) {
                  setCandidateCurrentRole(data.document.experience[0].roleTitle.trim());
                  setCandidateCurrentCompany(data.document.experience[0].company?.trim() || (user as any)?.company?.name || '');
                  setIsCurrentlyWorking(false);
                  setCandidateSeniority(data.document.experience[0].roleTitle.trim());
                }
              }
              if (!userCitySelectedManuallyRef.current) {
                const homeCity = user?.city?.trim() || data.user?.city?.trim();
                if (homeCity && isValidGeographicLocation(homeCity)) {
                  setSelectedCity(homeCity);
                } else if (data.document?.contact?.location && isValidGeographicLocation(data.document.contact.location)) {
                  setSelectedCity(data.document.contact.location.trim());
                } else if (!selectedCity || !isValidGeographicLocation(selectedCity)) {
                  setSelectedCity('');
                }
              }
            }
            if (typeof data.latestScore === 'number') {
              setAtsScore(data.latestScore);
            }
          }
        }
      } catch (err) {
        console.warn('Candidate profile loading note:', err);
      } finally {
        if (isMounted) {
          setIsLoadingProfile(false);
        }
      }
    }
    loadCandidateProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleApplyLocation = (city?: string) => {
    userCitySelectedManuallyRef.current = true;
    const target = (city !== undefined ? city : customCityInput).trim();
    if (target && target.toLowerCase() !== 'all') {
      setSelectedCity(target);
      toast.success(`Showing roles in ${target}`);
      setCustomCityInput('');
    } else {
      setSelectedCity('');
      toast.info('Location filter cleared - Showing all locations');
      setCustomCityInput('');
    }
    setIsLocationMenuOpen(false);
  };

  useEffect(() => {
    if (user?.city?.trim() && isValidGeographicLocation(user.city)) {
      if (!userCitySelectedManuallyRef.current) {
        setSelectedCity(user.city.trim());
      }
    }
  }, [user?.city]);

  // Real Database Jobs State (Server-Side Paginated)
  const [dbJobs, setDbJobs] = useState<RecommendedJob[]>([]);
  dbJobsRef.current = dbJobs;
  const [isLoadingJobs, setIsLoadingJobs] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [recommendedExhausted, setRecommendedExhausted] = useState<boolean>(false);
  const [totalRolesCount, setTotalRolesCount] = useState<number | null>(null);

  const isLoadingJobsRef = React.useRef(false);
  const isLoadingMoreRef = React.useRef(false);
  const pageRef = React.useRef(1);
  const hasMoreRef = React.useRef(false);
  const recommendedExhaustedRef = React.useRef(false);
  isLoadingJobsRef.current = isLoadingJobs;
  isLoadingMoreRef.current = isLoadingMore;
  pageRef.current = page;
  hasMoreRef.current = hasMore;
  recommendedExhaustedRef.current = recommendedExhausted;

  // Fetch real jobs from database & live ATS sources with server-side pagination & exact count
  const loadJobs = React.useCallback(async (targetPage = 1, append = false, overrideLimit?: number): Promise<boolean> => {
    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsLoadingJobs(true);
    }

    // Cancel previous in-flight request to prevent race conditions
    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortControllerRef.current = controller;
    const reqSeq = ++loadJobsSeqRef.current;
    const saveSeqAtStart = lastSaveSeqRef.current;

    try {
      const locQuery =
        selectedCity && selectedCity.toLowerCase() !== 'all' && isValidGeographicLocation(selectedCity)
          ? `&location=${encodeURIComponent(selectedCity)}`
          : userCitySelectedManuallyRef.current
          ? '&location=all'
          : '';
      const workModeQuery = workModeFilter !== 'all' ? `&work_mode=${workModeFilter}` : '';
      const skillsQuery =
        !masterResumeIdRef.current &&
        candidateProfileSkillsRef.current.length > 0 &&
        !debouncedSearchQuery.trim()
          ? `&skills=${encodeURIComponent(candidateProfileSkillsRef.current.slice(0, 10).join(','))}`
          : '';
      const companiesQuery =
        selectedCompanies.length > 0 && !selectedCompanies.includes('all')
          ? `&companies=${encodeURIComponent(selectedCompanies.join(','))}`
          : '';
      const roleQuery = candidateCurrentRole && !debouncedSearchQuery.trim() ? `&current_role=${encodeURIComponent(candidateCurrentRole)}` : '';
      const compQuery = candidateCurrentCompany ? `&current_company=${encodeURIComponent(candidateCurrentCompany)}` : '';
      const workingQuery = `&is_working=${isCurrentlyWorking ? 'true' : 'false'}`;
      const searchParam = debouncedSearchQuery.trim() ? `&q=${encodeURIComponent(debouncedSearchQuery.trim())}` : '';
      const targetIdParam = targetPage === 1 && initialJobId ? `&id=${encodeURIComponent(initialJobId)}` : '';
      const effectiveLimit = overrideLimit ? Math.min(100, Math.max(50, overrideLimit)) : 50;

      const res = await fetch(
        `/api/jobs?page=${targetPage}&limit=${effectiveLimit}${locQuery}${workModeQuery}${skillsQuery}${companiesQuery}${roleQuery}${compQuery}${workingQuery}${searchParam}${targetIdParam}`,
        { signal: controller.signal, cache: 'no-store' }
      );
      if (res.ok) {
        const json = await res.json();
        // Discard stale responses superseded by a newer loadJobs or a resume save
        if (reqSeq !== loadJobsSeqRef.current || lastSaveSeqRef.current !== saveSeqAtStart) {
          if (lastSaveSeqRef.current !== saveSeqAtStart) {
            feedStaleRef.current = true;
          }
          return false;
        }
        if (json.jobs && Array.isArray(json.jobs)) {
          const transformed = json.jobs.map(transformDbJobToRecommendedJob);
          const hasRecommendedInBatch = transformed.some(
            (j: RecommendedJob) => j.isRecommended || j.matchScore >= 74
          );
          if (append) {
            setDbJobs((prev) => {
              const seen = new Set(prev.map((j) => j.id));
              const fresh = transformed.filter((j: RecommendedJob) => !seen.has(j.id));
              return [...prev, ...fresh];
            });
            if (!hasRecommendedInBatch) {
              recommendedExhaustedRef.current = true;
              setRecommendedExhausted(true);
            }
          } else {
            setDbJobs(transformed);
            const exhausted = transformed.length > 0 && !hasRecommendedInBatch;
            recommendedExhaustedRef.current = exhausted;
            setRecommendedExhausted(exhausted);
          }
          if (typeof json.totalCount === 'number') {
            setTotalRolesCount(json.totalCount);
          }
          const nextHasMore = Boolean(json.hasMore) && transformed.length > 0;
          hasMoreRef.current = nextHasMore;
          setHasMore(nextHasMore);
          return true;
        }
      }
      return false;
    } catch (err: any) {
      if (err.name === 'AbortError') return false;
      console.error('Failed to load live jobs:', err);
      return false;
    } finally {
      // Only mark loading as finished if this request wasn't superseded by another in-flight controller
      if (searchAbortControllerRef.current === controller) {
        setIsLoadingJobs(false);
        setIsLoadingMore(false);
      }
    }
  }, [
    selectedCity,
    workModeFilter,
    guestSkillsKey,
    selectedCompanies,
    candidateCurrentRole,
    candidateCurrentCompany,
    isCurrentlyWorking,
    debouncedSearchQuery,
    initialJobId,
  ]);

  useEffect(() => {
    // Wait until initial candidate profile check has completed to prevent firing an uncontextualized request that immediately gets cancelled
    if (isLoadingProfile) return;
    let persistedStale = false;
    try {
      persistedStale = sessionStorage.getItem(staleStorageKey) === '1';
    } catch {}
    setPage(1);
    loadJobs(1, false).then((ok) => {
      if (ok && persistedStale) {
        feedStaleRef.current = false;
        try {
          sessionStorage.removeItem(staleStorageKey);
        } catch {}
      }
    });
  }, [loadJobs, isLoadingProfile, staleStorageKey]);

  const handleLoadMore = React.useCallback(() => {
    if (isLoadingMoreRef.current || isLoadingJobsRef.current || !hasMoreRef.current) return;
    if (activeListTab === 'saved' || activeListTab === 'applied') return;
    if (activeListTab === 'recommended' && recommendedExhaustedRef.current) return;
    isLoadingMoreRef.current = true;
    const nextPage = pageRef.current + 1;
    pageRef.current = nextPage;
    setPage(nextPage);
    void loadJobs(nextPage, true);
  }, [activeListTab, loadJobs]);

  // Infinite scroll: automatically load more roles when scrolling near the bottom of the list
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    const scrollRoot = listScrollRef.current;
    if (!sentinel || !hasMore) return;
    if (activeListTab === 'saved' || activeListTab === 'applied') return;
    if (activeListTab === 'recommended' && recommendedExhausted) return;

    let wasIntersecting = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const isIntersecting = Boolean(entries[0]?.isIntersecting);
        if (isIntersecting && !wasIntersecting) {
          wasIntersecting = true;
          handleLoadMore();
        } else if (!isIntersecting) {
          wasIntersecting = false;
        }
      },
      {
        root: scrollRoot,
        rootMargin: '200px',
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, activeListTab, recommendedExhausted, handleLoadMore]);

  // Load user resumes for application modal
  const loadUserResumes = React.useCallback(async () => {
    setIsLoadingResumes(true);
    try {
      const res = await fetch('/api/jobs/resume');
      if (res.ok) {
        const json = await res.json();
        if (json.resumes && Array.isArray(json.resumes)) {
          setUserResumes(json.resumes);
          if (json.resumes.length > 0) {
            setSelectedResumeId(json.resumes[0].id);
            setApplyResumeUrl(`${window.location.origin}/jobs/resume?id=${json.resumes[0].id}`);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load user resumes:', err);
    } finally {
      setIsLoadingResumes(false);
    }
  }, []);

  // Company management helpers
  const allAvailableCompanies = useMemo(() => {
    const set = new Set<string>();
    for (const j of dbJobs) {
      if (j.companyName?.trim()) set.add(j.companyName.trim());
    }
    // Only include curated companies if database returned 0 jobs
    if (dbJobs.length === 0) {
      for (const cj of CURATED_RECOMMENDED_JOBS) {
        if (cj.companyName?.trim()) set.add(cj.companyName.trim());
      }
    }
    for (const c of customCompanies) {
      if (c.trim()) set.add(c.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [dbJobs, customCompanies]);

  const filteredCompanyList = useMemo(() => {
    if (!companySearchInput.trim()) return allAvailableCompanies;
    const q = companySearchInput.toLowerCase().trim();
    return allAvailableCompanies.filter((c) => c.toLowerCase().includes(q));
  }, [allAvailableCompanies, companySearchInput]);

  const handleAddCustomCompany = () => {
    const trimmed = companySearchInput.trim();
    if (!trimmed) return;
    if (!customCompanies.includes(trimmed)) {
      setCustomCompanies((prev) => [...prev, trimmed]);
    }
    setSelectedCompanies((prev) => {
      const withoutAll = prev.filter((c) => c.toLowerCase() !== 'all');
      return withoutAll.includes(trimmed) ? withoutAll : [...withoutAll, trimmed];
    });
    setCompanySearchInput('');
    toast.success(`Filtering jobs by company: ${trimmed}`);
  };

  const toggleCompany = (companyName: string) => {
    setSelectedCompanies((prev) => {
      const withoutAll = prev.filter((c) => c.toLowerCase() !== 'all');
      if (withoutAll.includes(companyName)) {
        return withoutAll.filter((c) => c !== companyName);
      } else {
        return [...withoutAll, companyName];
      }
    });
  };

  const selectAllCompanies = () => {
    setSelectedCompanies([]);
    toast.info('Showing jobs from all companies');
  };

  // Combined master job list
  // Merges live database jobs with premier curated roles (Microsoft, Uber, ServiceNow, Salesforce, Oracle)
  // Deduplicated by id and company-title, ranked by candidate match score and location alignment.
  const allJobs = useMemo(() => {
    const seenSourceIds = new Set<string>();
    const seenSourceTitles = new Set<string>();
    const sourceJobs: RecommendedJob[] = [];

    for (const j of dbJobs) {
      const key = `${(j.companyName || '').toLowerCase()}-${(j.title || '').toLowerCase()}`;
      if (!seenSourceIds.has(j.id) && !seenSourceTitles.has(key)) {
        seenSourceIds.add(j.id);
        seenSourceTitles.add(key);
        sourceJobs.push(j);
      }
    }

    // Curated catalog serves strictly as zero-data fallback when database has no jobs
    if (dbJobs.length === 0) {
      for (const cj of CURATED_RECOMMENDED_JOBS) {
        const key = `${(cj.companyName || '').toLowerCase()}-${(cj.title || '').toLowerCase()}`;
        if (!seenSourceIds.has(cj.id) && !seenSourceTitles.has(key)) {
          seenSourceIds.add(cj.id);
          seenSourceTitles.add(key);
          sourceJobs.push(cj);
        }
      }
    }

    const list = sourceJobs.map((j) => {
      // Real database jobs already contain full-corpus server evaluation (including complete description and requirements).
      // Preserve the server metrics (including 0-skill / gated mismatches) so client fallback never inflates them.
      if (!j.isCurated && (j.hasServerMatch || (j.matchingSkills && j.matchingSkills.length > 0))) {
        return j;
      }

      if (candidateProfileSkills.length > 0) {
        const evaluation = evaluateJobMatch(
          {
            title: j.title,
            description: j.description?.about,
            requirements: j.description?.qualifications?.join('\n'),
            experienceLevel: j.experienceLevel,
            workplaceType: j.workplaceType,
            location: j.location,
            companyName: j.companyName,
          },
          candidateProfileSkills,
          candidateSeniority,
          selectedCity,
          {
            currentRole: candidateCurrentRole,
            currentCompany: candidateCurrentCompany,
            isStillWorking: isCurrentlyWorking,
          }
        );
        return {
          ...j,
          matchScore: evaluation.matchScore,
          matchBreakdown: evaluation.matchBreakdown,
          whyYouMatch: evaluation.whyYouMatch,
          matchingSkills: evaluation.matchingSkills,
          missingSkills: evaluation.missingSkills,
          isRecommended: evaluation.isRecommended,
        };
      }
      return j;
    });

    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const deduplicatedList: RecommendedJob[] = [];

    for (const job of list) {
      const key = `${job.companyName.toLowerCase()}-${job.title.toLowerCase()}`;
      if (!seenIds.has(job.id) && !seenTitles.has(key)) {
        seenIds.add(job.id);
        seenTitles.add(key);
        deduplicatedList.push(job);
      }
    }
    const validList = deduplicatedList.filter(
      (j) => j.isInternal || isValidJobUrl(j.externalApplyUrl)
    );
    const ninetyDaysAgoMs = 90 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    // Strict 3-month (90-day) job pruning for signed-in users; unsigned users see all active jobs
    const freshList = user?.id
      ? validList.filter((j) => (now - getJobTimestamp(j)) <= ninetyDaysAgoMs)
      : validList;

    return freshList.sort((a, b) => {
      // Prioritize candidate selected city and workplace mode
      if (selectedCity && selectedCity.toLowerCase() !== 'all' && isValidGeographicLocation(selectedCity)) {
        const aMatches = isLocationMatch(a.location, selectedCity, a.workplaceType, workModeFilter);
        const bMatches = isLocationMatch(b.location, selectedCity, b.workplaceType, workModeFilter);

        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;

        // If both match, prioritize direct home city over remote
        const aLoc = (a.location || '').toLowerCase();
        const bLoc = (b.location || '').toLowerCase();
        const cLoc = selectedCity.toLowerCase();
        const aSpecific =
          aLoc.includes(cLoc) ||
          (LOCATION_ALIASES[cLoc] || []).some((al) => !al.includes('remote') && aLoc.includes(al));
        const bSpecific =
          bLoc.includes(cLoc) ||
          (LOCATION_ALIASES[cLoc] || []).some((al) => !al.includes('remote') && bLoc.includes(al));

        if (aSpecific && !bSpecific) return -1;
        if (!aSpecific && bSpecific) return 1;
      }
      return b.matchScore - a.matchScore;
    });
  }, [dbJobs, selectedCity, candidateProfileSkills, candidateSeniority, workModeFilter, user?.id]);

  const recommendedJobs = useMemo(() => {
    if (!user || !hasUploadedResume) return [];
    let list = allJobs.filter((j) => j.isRecommended || j.isCurated || j.matchScore >= 74);
    if (debouncedSearchQuery.trim()) {
      const q = debouncedSearchQuery.toLowerCase().trim();
      const qWords = q.split(/\s+/).filter(Boolean);
      list = list.filter((j) => {
        const full = `${j.title} ${j.companyName} ${j.location} ${(j.matchingSkills || []).join(' ')} ${typeof j.description === 'string' ? j.description : j.description?.about || ''}`.toLowerCase();
        return full.includes(q) || (qWords.length > 1 && qWords.every((w) => full.includes(w)));
      });
    }
    return list;
  }, [allJobs, debouncedSearchQuery, user, hasUploadedResume]);

  // Interactive Modals
  const [tailorModalOpen, setTailorModalOpen] = useState(false);

  const openTailorModal = () => {
    setTailorSuccess(false);
    setTailorSummary(null);
    setSelectedSkillsToAdd([]);
    setTailorModalOpen(true);
  };

  const handleTailorModalOpenChange = (open: boolean) => {
    setTailorModalOpen(open);
    if (!open) {
      setTailorSuccess(false);
      setTailorSummary(null);
      setSelectedSkillsToAdd([]);
      if (feedStaleRef.current) {
        const prevScroll = listScrollRef.current?.scrollTop ?? 0;
        const loadedCount = dbJobsRef.current.length;
        loadJobs(1, false, loadedCount).then((ok) => {
          if (ok) {
            feedStaleRef.current = false;
            try {
              sessionStorage.removeItem(staleStorageKey);
            } catch {}
            requestAnimationFrame(() => {
              if (listScrollRef.current) {
                const maxScroll = Math.max(
                  0,
                  listScrollRef.current.scrollHeight - listScrollRef.current.clientHeight
                );
                listScrollRef.current.scrollTop = Math.min(prevScroll, maxScroll);
              }
            });
          }
        });
      }
    }
  };
  const [referralModalOpen, setReferralModalOpen] = useState(false);
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [selectedInsider, setSelectedInsider] = useState<any>(null);
  const [referralNote, setReferralNote] = useState('');
  const [isSendingReferral, setIsSendingReferral] = useState(false);
  const [sentReferralInsiderIds, setSentReferralInsiderIds] = useState<string[]>([]);

  // Dynamic Company Insiders from Vouchins Platform
  const [companyInsiders, setCompanyInsiders] = useState<CompanyInsider[]>([]);
  const [isLoadingInsiders, setIsLoadingInsiders] = useState(false);

  // Internal Vouchins Application State
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [applyResumeUrl, setApplyResumeUrl] = useState('');
  const [applyCoverLetter, setApplyCoverLetter] = useState('');
  const [isSubmittingApplication, setIsSubmittingApplication] = useState(false);

  useEffect(() => {
    if (isApplyModalOpen) {
      loadUserResumes();
    }
  }, [isApplyModalOpen, loadUserResumes]);

  // Fetch user master resume URL if available to prefill internal application
  useEffect(() => {
    async function fetchUserResume() {
      if (!user?.id) return;
      try {
        const res = await fetch('/api/jobs/resume');
        if (res.ok) {
          const json = await res.json();
          if (json.resumes && json.resumes.length > 0) {
            setApplyResumeUrl((prev) => prev || `https://vouchins.com/jobs/resume?id=${json.resumes[0].id}`);
          }
        }
      } catch {
        // Ignore fallback
      }
    }
    fetchUserResume();
  }, [user?.id]);

  // AI Copilot interactive state
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [copilotResponse, setCopilotResponse] = useState<string | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  // Coaching Tab resources for AI Copilot & Prep
  const [coachingResources, setCoachingResources] = useState<SkillResource[]>(DEFAULT_SKILL_RESOURCES);
  const [isLoadingCoaching, setIsLoadingCoaching] = useState(false);

  const fetchCoachingResources = React.useCallback(async () => {
    setIsLoadingCoaching(true);
    try {
      const res = await fetch('/api/skills-courses');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.courses) && data.courses.length > 0) {
          setCoachingResources(data.courses);
        }
      }
    } catch (err) {
      console.warn('Coaching resources loading note:', err);
    } finally {
      setIsLoadingCoaching(false);
    }
  }, []);

  useEffect(() => {
    if (activeDetailTab === 'copilot') {
      fetchCoachingResources();
    }
  }, [activeDetailTab, fetchCoachingResources]);

  // Sync selected job with searchParams or initial allJobs
  useEffect(() => {
    if (initialJobId && allJobs.some((j) => j.id === initialJobId)) {
      setSelectedJobId(initialJobId);
      setMobileView('detail');
    }
  }, [initialJobId, allJobs]);

  const handleSelectJob = (jobId: string) => {
    setSelectedJobId(jobId);
    setMobileView('detail');
    const basePath = pathname === '/jobs/recommend' ? '/jobs/recommend' : '/jobs/list';
    const targetUrl = `${basePath}?id=${jobId}`;
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', targetUrl);
    }
    setTimeout(() => {
      detailScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    }, 0);
  };

  // Filtered jobs calculation
  const filteredJobs = useMemo(() => {
    let list = allJobs;

    // Filter by list tab (only constrain by recommendation threshold if not actively searching with a keyword)
    if (activeListTab === 'recommended' && !debouncedSearchQuery.trim()) {
      list = list.filter((j) => j.isRecommended || j.isCurated || j.matchScore >= 74);
    } else if (activeListTab === 'saved') {
      list = list.filter((j) => savedJobIds.includes(j.id));
    } else if (activeListTab === 'applied') {
      list = list.filter((j) => appliedJobIds.includes(j.id));
    }

    // Filter by Quick Chip
    if (activeChip === 'high_match') {
      list = list.filter((j) => j.matchScore >= 92);
    } else if (activeChip === 'insiders') {
      list = list.filter((j) => j.insiderCount > 0);
    } else if (activeChip === 'remote') {
      list = list.filter((j) => j.workplaceType === 'Remote');
    } else if (activeChip === 'tier1') {
      list = list.filter((j) =>
        ['ServiceNow', 'Uber', 'Stripe', 'Google', 'Meta', 'Figma', 'DoorDash', 'Spotify', 'Airbnb'].includes(j.companyName)
      );
    } else if (activeChip === 'high_salary') {
      list = list.filter(
        (j) =>
          j.salaryRange.includes('$180k') ||
          j.salaryRange.includes('$2') ||
          j.salaryRange.includes('₹') ||
          /\b[3-9]\d\s*L\b/i.test(j.salaryRange) ||
          j.salaryRange.toLowerCase().includes('competitive')
      );
    }

    // Filter by Selected Location / City and Workplace Mode
    if (selectedCity && selectedCity.toLowerCase() !== 'all' && isValidGeographicLocation(selectedCity)) {
      list = list.filter((j) => isLocationMatch(j.location, selectedCity, j.workplaceType, workModeFilter));
    } else if (workModeFilter !== 'all') {
      list = list.filter((j) => isLocationMatch(j.location, '', j.workplaceType, workModeFilter));
    }

    // Filter by Selected Companies
    if (selectedCompanies.length > 0 && !selectedCompanies.includes('all')) {
      list = list.filter((j) => {
        const jobComp = (j.companyName || '').toLowerCase().trim();
        return selectedCompanies.some((c) => {
          const cLower = c.toLowerCase().trim();
          return jobComp.includes(cLower) || cLower.includes(jobComp);
        });
      });
    }

    // Filter by search query
    if (debouncedSearchQuery.trim()) {
      const q = debouncedSearchQuery.toLowerCase().trim();
      const qWords = q.split(/\s+/).filter(Boolean);
      list = list.filter((j) => {
        const title = (j.title || '').toLowerCase();
        const company = (j.companyName || '').toLowerCase();
        const category = ((j as any).category || '').toLowerCase();
        const location = (j.location || '').toLowerCase();
        const skills = (j.matchingSkills || []).map((s) => s.toLowerCase()).join(' ');
        const about = (typeof j.description === 'string' ? j.description : j.description?.about || '').toLowerCase();
        const reqs = Array.isArray(j.description?.qualifications)
          ? j.description.qualifications.join(' ').toLowerCase()
          : (typeof (j as any).requirements === 'string' ? (j as any).requirements.toLowerCase() : '');
        const resps = Array.isArray(j.description?.responsibilities)
          ? j.description.responsibilities.join(' ').toLowerCase()
          : '';
        const techStack = Array.isArray(j.description?.techStack)
          ? j.description.techStack.join(' ').toLowerCase()
          : '';
        const fullJobContent = `${title} ${company} ${category} ${location} ${skills} ${about} ${reqs} ${resps} ${techStack}`;

        // Match full phrase or all search words
        return fullJobContent.includes(q) || (qWords.length > 1 && qWords.every((w) => fullJobContent.includes(w)));
      });
    }

    // When user searches with a keyword, prioritize exact title/company matches, then content matches
    if (debouncedSearchQuery.trim()) {
      const q = debouncedSearchQuery.toLowerCase().trim();
      const sorted = [...list];
      sorted.sort((a, b) => {
        const aTitle = (a.title || '').toLowerCase().includes(q);
        const bTitle = (b.title || '').toLowerCase().includes(q);
        if (aTitle && !bTitle) return -1;
        if (!aTitle && bTitle) return 1;

        const aComp = (a.companyName || '').toLowerCase().includes(q);
        const bComp = (b.companyName || '').toLowerCase().includes(q);
        if (aComp && !bComp) return -1;
        if (!aComp && bComp) return 1;

        return (b.matchScore || 0) - (a.matchScore || 0);
      });
      return sorted;
    }

    // Unified sorting: Relevant to profile first, ordered recently posted first
    const getRelevanceTier = (job: RecommendedJob): number => {
      // Tier 1: Highly aligned to candidate profile / recommended (score >= 84 or isRecommended)
      if (job.isRecommended || (job.matchScore || 0) >= 84) return 1;
      // Tier 2: Moderately aligned (74 - 83)
      if ((job.matchScore || 0) >= 74) return 2;
      // Tier 3: Low match / cross-domain mismatch (< 74)
      return 3;
    };

    const sorted = [...list];
    sorted.sort((a, b) => {
      const tierA = getRelevanceTier(a);
      const tierB = getRelevanceTier(b);
      // Group by relevance tier first: profile-relevant roles always take priority
      if (tierA !== tierB) {
        return tierA - tierB;
      }

      // Within the same relevance tier: order by recently posted first
      const timeA = getJobTimestamp(a);
      const timeB = getJobTimestamp(b);
      const timeDiff = timeB - timeA;

      // If postings differ by more than 1 hour, newer posting takes precedence
      if (Math.abs(timeDiff) > 3600 * 1000) {
        return timeDiff;
      }

      // Within the same hour / batch: higher match score first
      const scoreDiff = (b.matchScore || 0) - (a.matchScore || 0);
      if (scoreDiff !== 0) {
        return scoreDiff;
      }
      return timeDiff;
    });

    return sorted;
  }, [allJobs, activeListTab, activeChip, savedJobIds, appliedJobIds, debouncedSearchQuery, selectedCity, selectedCompanies, workModeFilter]);

  const selectedJob = useMemo(() => {
    if (filteredJobs.length === 0) return null;
    return (
      (selectedJobId ? filteredJobs.find((j) => j.id === selectedJobId) : null) ||
      filteredJobs[0] ||
      null
    );
  }, [selectedJobId, filteredJobs]);

  // Always reset detail pane scroll to top whenever selected job changes
  useEffect(() => {
    if (selectedJob?.id) {
      detailScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [selectedJob?.id]);

  const selectedJobApplyUrl = useMemo(() => {
    if (selectedJob?.isInternal) return '';
    const url = selectedJob?.externalApplyUrl?.trim();
    if (!url) return '';
    const cleaned = cleanJobApplyUrl(url);
    if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
      return `https://${cleaned}`;
    }
    return cleaned;
  }, [selectedJob]);

  // Relevant Tutorial Links from Coaching Tab matching selected role
  const relevantTutorials = useMemo(() => {
    return getRelevantCoachingResources(selectedJob, coachingResources);
  }, [selectedJob, coachingResources]);

  // Effective Verified Insiders Count for Selected Job
  const effectiveInsiderCount = isLoadingInsiders
    ? (companyInsiders.length > 0 ? companyInsiders.length : (selectedJob?.insiderCount || 0))
    : companyInsiders.length;

  // Synchronize URL search params (?id=, ?action=apply, ?applied=true) with selected job state
  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId && paramId !== selectedJobId) {
      setSelectedJobId(paramId);
      setMobileView('detail');
    }

    const applied = searchParams.get('applied');
    if (applied === 'true' && paramId) {
      setAppliedJobIds((prev) => (prev.includes(paramId) ? prev : [...prev, paramId]));
    }

    const action = searchParams.get('action');
    if (action === 'apply' && selectedJob) {
      if (selectedJob.isInternal) {
        setIsApplyModalOpen(true);
      } else if (selectedJob.externalApplyUrl) {
        toast.info(
          `Review role details and ask verified insiders for a referral below, or click "Apply on Site" to complete your application.`,
          { duration: 5000 }
        );
      }
    }
  }, [searchParams, selectedJobId, selectedJob]);

  // Fetch real Vouchins users from the same company as selectedJob (with zero-flicker cache)
  useEffect(() => {
    let isMounted = true;
    async function loadCompanyInsiders() {
      if (!selectedJob?.companyName) {
        setCompanyInsiders([]);
        return;
      }
      const compKey = selectedJob.companyName.toLowerCase().trim();
      const cached = companyInsidersCacheRef.current.get(compKey);
      if (cached) {
        const filteredCached = cached.filter((i: any) => i.id !== user?.id && (!user?.email || i.email !== user.email));
        setCompanyInsiders(filteredCached);
        setIsLoadingInsiders(false);
        return;
      }

      setCompanyInsiders([]);
      setIsLoadingInsiders(true);
      try {
        // Derive clean company domain from external apply URL if available, or clean company name
        let cleanDomain = '';
        if (selectedJob.externalApplyUrl) {
          try {
            const host = new URL(
              selectedJob.externalApplyUrl.startsWith('http')
                ? selectedJob.externalApplyUrl
                : `https://${selectedJob.externalApplyUrl}`
            ).hostname.toLowerCase();
            const parts = host.replace(/^(www\.|careers\.|jobs\.|work\.|apply\.|boards\.)+/i, '').split('.');
            if (parts.length >= 2) {
              cleanDomain = parts.slice(-2).join('.');
            }
          } catch {
            cleanDomain = '';
          }
        }

        if (
          !cleanDomain ||
          cleanDomain.includes('workday') ||
          cleanDomain.includes('greenhouse') ||
          cleanDomain.includes('lever') ||
          cleanDomain.includes('smartrecruiters') ||
          cleanDomain.includes('icims') ||
          cleanDomain.includes('myworkdayjobs')
        ) {
          const stripped = compKey
            .replace(/\b(inc|llc|corp|corporation|technologies|technology|solutions|services|ltd|limited|india|pvt|co|company)\b/gi, '')
            .replace(/[^a-z0-9]/g, '');
          cleanDomain = stripped.length >= 2 ? `${stripped}.com` : `${compKey.replace(/[^a-z0-9]/g, '')}.com`;
        }

        const res = await fetch(
          `/api/jobs/insiders?company=${encodeURIComponent(selectedJob.companyName)}&domain=${cleanDomain}`
        );
        if (res.ok) {
          const json = await res.json();
          if (isMounted) {
            const list = (json.insiders && Array.isArray(json.insiders) ? json.insiders : [])
              .filter((i: any) => i.id !== user?.id && (!user?.email || i.email !== user.email));
            companyInsidersCacheRef.current.set(compKey, list);
            setCompanyInsiders(list);
          }
        }
      } catch (err) {
        console.warn('Failed to load company insiders:', err);
        if (isMounted) {
          setCompanyInsiders([]);
        }
      } finally {
        if (isMounted) setIsLoadingInsiders(false);
      }
    }

    loadCompanyInsiders();
    return () => {
      isMounted = false;
    };
  }, [selectedJob?.companyName, selectedJob?.id]);

  const toggleSaveJob = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (savedJobIds.includes(id)) {
      setSavedJobIds((prev) => prev.filter((item) => item !== id));
      toast.info('Job removed from saved bookmarks');
    } else {
      setSavedJobIds((prev) => [...prev, id]);
      toast.success('Job saved to your bookmarks');
    }
  };

  const handleApplyNow = (id: string) => {
    const jobToApply = allJobs.find((j) => j.id === id) || selectedJob;
    if (!jobToApply) return;
    if (jobToApply.isInternal) {
      setSelectedJobId(jobToApply.id);
      setIsApplyModalOpen(true);
      return;
    }

    const url = jobToApply.externalApplyUrl?.trim();
    if (!url || !hasValidExternalJobId(url)) {
      toast.error('Exact requisition URL is not available for this role.');
      return;
    }

    if (!appliedJobIds.includes(id)) {
      setAppliedJobIds((prev) => [...prev, id]);
    }
    const cleaned = cleanJobApplyUrl(url);
    const finalUrl = cleaned.startsWith('http://') || cleaned.startsWith('https://') ? cleaned : `https://${cleaned}`;
    toast.success(`Redirecting to ${jobToApply.companyName} careers portal...`);
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
  };

  const handleInternalApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    const currentJob = selectedJob;

    if (!user) {
      toast.error('Please sign in to apply for this position.');
      router.push('/login');
      return;
    }

    if (!applyResumeUrl.trim()) {
      toast.error('Please provide a resume URL or link to apply.');
      return;
    }

    setIsSubmittingApplication(true);
    try {
      const res = await fetch('/api/jobs/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: currentJob.id,
          resumeUrl: applyResumeUrl.trim(),
          coverLetter: applyCoverLetter.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          toast.info('You have already applied to this job.');
          if (!appliedJobIds.includes(currentJob.id)) {
            setAppliedJobIds((prev) => [...prev, currentJob.id]);
          }
          setIsApplyModalOpen(false);
          return;
        }
        if (res.status === 403) {
          toast.error(data.error || 'Only verified Vouchins members can apply to recruiter postings.');
          return;
        }
        throw new Error(data.error || 'Failed to submit application');
      }

      toast.success(`Application submitted directly to ${currentJob.companyName}!`);
      if (!appliedJobIds.includes(currentJob.id)) {
        setAppliedJobIds((prev) => [...prev, currentJob.id]);
      }
      setIsApplyModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit application');
    } finally {
      setIsSubmittingApplication(false);
    }
  };

  // Tailor Studio: Confirm & add selected missing keywords into Master Resume via narrow add-skills endpoint
  const handleApplyMissingKeywords = async () => {
    if (isTailoringRef.current || !selectedJob) return;
    const currentJob = selectedJob;
    const missing = currentJob.missingSkills;
    if (!missing || missing.length === 0) {
      toast.info('No missing keywords detected for this role.');
      return;
    }

    const skillsToSubmit = selectedSkillsToAdd.slice(0, 20);
    if (skillsToSubmit.length === 0) {
      toast.info('Select at least one skill you have before applying.');
      return;
    }

    if (!user) {
      toast.error('Please sign in to tailor your Master Resume.');
      router.push(`/login?returnTo=${encodeURIComponent(pathname || '/jobs/recommend')}`);
      return;
    }

    isTailoringRef.current = true;
    setIsTailoring(true);
    try {
      const saveRes = await fetch('/api/jobs/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add-skills',
          resumeId: masterResumeIdRef.current || undefined,
          skills: skillsToSubmit,
        }),
      });

      const saveJson = await saveRes.json().catch(() => ({}));

      if (!saveRes.ok) {
        if (saveRes.status === 403) {
          toast.error('You do not have permission to update this resume.');
        } else if (saveRes.status === 404) {
          toast.error('No Master Resume found. Please upload a resume in Resume Studio first.');
        } else if (saveRes.status === 409) {
          toast.error('Your resume was updated in another tab - click Add again to merge.');
        } else {
          toast.error(saveJson.error || 'Failed to update Master Resume. Please try again.');
        }
        return;
      }

      lastSaveSeqRef.current += 1;

      if (saveJson.resumeId) {
        masterResumeIdRef.current = saveJson.resumeId;
        setMasterResumeId(saveJson.resumeId);
      }
      if (saveJson.document) {
        setCandidateDocument(saveJson.document);
        setCandidateProfileSkills(extractCanonicalResumeSkills(saveJson.document, 150));
      }

      const addedSkills: string[] = Array.isArray(saveJson.addedSkills) && saveJson.addedSkills.length > 0
        ? saveJson.addedSkills
        : skillsToSubmit;

      feedStaleRef.current = true;
      try {
        sessionStorage.setItem(staleStorageKey, '1');
      } catch {}

      // Fetch server-computed match for this job so modal & detail view match /api/jobs
      let detailSyncPending = false;
      let serverMatching = currentJob.matchingSkills;
      let serverMissing = currentJob.missingSkills;
      let unmatchedAfterSave: string[] = [];

      try {
        const detailRes = await fetch(`/api/jobs/${encodeURIComponent(currentJob.id)}`, {
          cache: 'no-store',
        });
        if (detailRes.ok) {
          const detailJson = await detailRes.json();
          if (detailJson?.job) {
            const refreshed = transformDbJobToRecommendedJob(detailJson.job);
            serverMatching = refreshed.matchingSkills;
            serverMissing = refreshed.missingSkills;

            const matchedKeys = new Set(serverMatching.map((s) => getCanonicalSkillKey(s)));
            unmatchedAfterSave = addedSkills.filter(
              (added) => !matchedKeys.has(getCanonicalSkillKey(added))
            );
            if (unmatchedAfterSave.length > 0) {
              console.warn('Tailor add-skills unmatched by server job matcher:', {
                jobId: currentJob.id,
                unmatchedAfterSave,
              });
            }

            setDbJobs((prev) =>
              prev.map((j) =>
                j.id === currentJob.id
                  ? {
                      ...j,
                      matchingSkills: refreshed.matchingSkills,
                      missingSkills: refreshed.missingSkills,
                      matchScore: refreshed.matchScore,
                      matchBreakdown: refreshed.matchBreakdown,
                      whyYouMatch: refreshed.whyYouMatch,
                      isRecommended: refreshed.isRecommended,
                    }
                  : j
              )
            );
          } else {
            detailSyncPending = true;
          }
        } else {
          detailSyncPending = true;
        }
      } catch {
        detailSyncPending = true;
      }

      setTailorSummary({
        matched: serverMatching.length,
        total: serverMatching.length + serverMissing.length,
        addedSkills,
        unmatchedAfterSave,
        detailSyncPending,
      });
      setSelectedSkillsToAdd([]);
      setTailorSuccess(true);

      if (detailSyncPending) {
        toast.success('Skills saved to your Master Resume. Job scores will refresh shortly.');
      } else {
        toast.success(
          `Added ${addedSkills.length} ${addedSkills.length === 1 ? 'keyword' : 'keywords'} to your Master Resume!`
        );
      }
    } catch (err: any) {
      console.error('Tailor resume error:', err);
      toast.error('Failed to update Master Resume. Please try again.');
    } finally {
      isTailoringRef.current = false;
      setIsTailoring(false);
    }
  };

  const handleDownloadTailoredResume = async () => {
    if (!candidateDocument) {
      toast.error('No candidate resume document available to download.');
      return;
    }
    setIsDownloadingTailoredPdf(true);
    const toastId = toast.loading('Generating updated resume PDF...');
    try {
      const { pdf } = await import('@react-pdf/renderer');
      const { ResumePDFDocument } = await import('./pdf-document');
      const blob = await pdf(<ResumePDFDocument document={candidateDocument} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const cleanName = candidateDocument.contact?.fullName
        ? candidateDocument.contact.fullName.replace(/\s+/g, '_')
        : 'Candidate';
      const cleanJobTitle = selectedJob?.title
        ? selectedJob.title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30)
        : 'Tailored';
      link.download = `${cleanName}_${cleanJobTitle}_Resume.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Updated resume downloaded successfully!', { id: toastId });
    } catch (err: any) {
      console.error('Failed to generate tailored resume PDF:', err);
      toast.error('Failed to download resume PDF. Please try again.', { id: toastId });
    } finally {
      setIsDownloadingTailoredPdf(false);
    }
  };

  const handleInitiateReferral = (insider: any) => {
    if (!insider) {
      if (companyInsiders.length === 0) {
        if (isLoadingInsiders) {
          toast.info(`Loading verified insiders from ${selectedJob?.companyName}...`);
          setActiveDetailTab('insiders');
          return;
        }
        setIsInviteOpen(true);
        return;
      }
      insider = companyInsiders[0];
    }

    const insiderFirstName =
      insider?.name && !insider.name.includes('*')
        ? insider.name.trim().split(' ')[0]
        : 'there';

    const topSkills =
      selectedJob?.matchingSkills && selectedJob.matchingSkills.length > 0
        ? selectedJob.matchingSkills.slice(0, 2).join(' and ')
        : 'relevant technologies';

    const defaultNote = `Hi ${insiderFirstName}, I noticed your work at ${selectedJob?.companyName}. My Master Resume matches ${selectedJob?.matchScore || 90}% of the ${selectedJob?.title} hiring bar with quantified achievements in ${topSkills}. Would you be open to an internal referral?`;

    setReferralNote(defaultNote);

    // Strict verification requirement: user must be verified or admin to connect
    if (!user || (!user.is_verified && !user.is_admin)) {
      setSelectedInsider(insider);
      setVerificationModalOpen(true);
      return;
    }
    setSelectedInsider(insider);
    setReferralModalOpen(true);
  };

  const handleSendReferralRequest = async () => {
    if (!selectedJob) return;
    const currentJob = selectedJob;

    if (!user?.is_verified && !user?.is_admin) {
      toast.error('Connecting with company insiders requires a verified corporate account.');
      setReferralModalOpen(false);
      setVerificationModalOpen(true);
      return;
    }

    setIsSendingReferral(true);
    try {
      let authHeader: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          authHeader['Authorization'] = `Bearer ${session.access_token}`;
        }
      } catch {
        // Fallback to cookie auth
      }

      const insiderFirstName =
        selectedInsider?.name && !selectedInsider.name.includes('*')
          ? selectedInsider.name.trim().split(' ')[0]
          : 'there';

      const topSkills =
        currentJob.matchingSkills && currentJob.matchingSkills.length > 0
          ? currentJob.matchingSkills.slice(0, 2).join(' and ')
          : 'relevant technologies';

      const fallbackNote = `Hi ${insiderFirstName}, I noticed your work at ${currentJob.companyName}. My Master Resume matches ${currentJob.matchScore || 90}% of the ${currentJob.title} hiring bar with quantified achievements in ${topSkills}. Would you be open to an internal referral?`;

      const res = await fetch('/api/jobs/referrals', {
        method: 'POST',
        headers: authHeader,
        body: JSON.stringify({
          insiderId: selectedInsider?.id,
          jobId: currentJob.id,
          jobTitle: currentJob.title,
          companyName: currentJob.companyName,
          resumeId: masterResumeId || selectedResumeId,
          note: referralNote || fallbackNote,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'VERIFICATION_REQUIRED') {
          setReferralModalOpen(false);
          setVerificationModalOpen(true);
          toast.error(data.error);
          return;
        }
        throw new Error(data.error || 'Failed to dispatch referral request');
      }

      toast.success(data.message || `Referral request dispatched to ${selectedInsider?.name}! They have been notified.`);
      if (selectedInsider?.id) {
        setSentReferralInsiderIds((prev) => [...prev, selectedInsider.id]);
      }
      setReferralModalOpen(false);
      setReferralNote('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch referral request');
    } finally {
      setIsSendingReferral(false);
    }
  };

  const handleRunCopilotPrompt = (promptText: string) => {
    if (!selectedJob) return;
    const currentJob = selectedJob;

    setCopilotLoading(true);
    setCopilotPrompt(promptText);
    setTimeout(() => {
      setCopilotLoading(false);
      if (promptText.includes('cover letter')) {
        setCopilotResponse(
          `Dear ${currentJob.companyName} Hiring Team,\n\nI am writing to express my strong enthusiasm for the ${currentJob.title} role. With over 6 years of experience scaling low-latency event-driven infrastructure, my background aligns seamlessly with your requirements.\n\nRecently, I re-architected high-throughput Kafka streaming pipelines handling 18M+ daily events, cutting p99 consumer latency by 43% with zero data loss. Furthermore, my hands-on production expertise across ${currentJob.matchingSkills.slice(0, 4).join(', ')} directly matches your current stack initiatives.\n\nI look forward to discussing how my experience can deliver immediate impact.\n\nBest regards,\n${displayName}`
        );
      } else if (promptText.includes('interview questions')) {
        setCopilotResponse(
          `Top 5 Interview Questions for ${currentJob.title} at ${currentJob.companyName}:\n\n1. How would you design a distributed event log that guarantees exactly-once processing across partitioned Kafka consumers?\n2. What strategies do you employ when tuning p99 tail latency for high-concurrency gRPC microservices?\n3. Describe an outage where distributed locks failed under high contention, and how you resolved the race condition.\n4. How would you handle cross-region multi-master data replication with minimal eventual consistency lag?\n5. Walk through your approach to architectural capacity planning during sudden 10x traffic surges.`
        );
      } else {
        setCopilotResponse(
          `ATS Keyword Analysis for ${currentJob.title}:\n\n• High-Priority Technical Keywords: ${currentJob.matchingSkills.join(', ')}\n• Recommended Additions: ${currentJob.missingSkills.join(', ')}\n• ATS Screening Compatibility: 96% match against Workday, Greenhouse, and Lever scrapers.`
        );
      }
    }, 700);
  };

  return (
    <div className="flex h-screen h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#F8FAFC] text-neutral-900 font-sans selection:bg-[#4FD1C5]/30 selection:text-[#0A1B5C]">
      {/* 1. Left Hand Panel / Sidebar */}
      <JobsSidebar activeTab="jobs" hideMobileNav={mobileView === 'detail'} />

      {/* 2. Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 h-full min-h-0 overflow-hidden ${mobileView === 'detail' ? 'pb-0' : 'pb-14 md:pb-0'}`}>
        {/* Top Application Header Bar */}
        <JobsNavbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={(val) => setDebouncedSearchQuery(val.trim())}
          atsScore={atsScore}
        >
          {/* Quick Filter Chips (Jobright Style) */}
          <div className={`max-w-[1720px] mx-auto mt-2.5 sm:mt-3 pt-2 sm:pt-2.5 border-t border-neutral-100 items-center justify-between gap-3 pb-1 ${mobileView === 'detail' ? 'hidden lg:flex' : 'flex'
            }`}>
            <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
              <SlidersHorizontal className="h-3 w-3" /> Filters:
            </span>

            {/* Interactive Location / City Filter Dropdown */}
            <DropdownMenu open={isLocationMenuOpen} onOpenChange={setIsLocationMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${selectedCity && selectedCity.toLowerCase() !== 'all' && isValidGeographicLocation(selectedCity)
                    ? 'bg-[#0A1B5C] text-white shadow-xs'
                    : 'bg-white text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 border border-neutral-200'
                    }`}
                >
                  <MapPin className="h-3.5 w-3.5 text-[#4FD1C5]" />
                  <span>
                    {selectedCity && selectedCity.toLowerCase() !== 'all' && isValidGeographicLocation(selectedCity)
                      ? `${selectedCity}`
                      : 'All Locations'}
                  </span>
                  <ChevronRight className="h-3 w-3 rotate-90 opacity-70 ml-0.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72 p-2 rounded-2xl shadow-xl border border-neutral-200 bg-white z-50">
                <div className="px-2 py-1.5 text-xs font-bold text-[#0A1B5C] flex items-center justify-between">
                  <span>Filter by Location</span>
                  {selectedCity && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleApplyLocation('');
                      }}
                      className="text-[10px] text-neutral-400 hover:text-neutral-700 underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Custom City Input Form */}
                <div className="p-1 mb-1">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyLocation();
                    }}
                    className="flex items-center gap-1.5 bg-neutral-50 rounded-xl px-2.5 py-1.5 border border-neutral-200 focus-within:border-[#0A1B5C] focus-within:bg-white transition-all"
                  >
                    <Search className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      value={customCityInput}
                      onChange={(e) => setCustomCityInput(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyLocation();
                        }
                      }}
                      placeholder="Enter custom city (e.g. New Jersey)..."
                      className="w-full text-xs bg-transparent outline-none placeholder:text-neutral-400 text-neutral-800"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleApplyLocation();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0A1B5C] text-white text-[10px] font-bold shrink-0 hover:bg-[#11287e] transition-colors"
                    >
                      Set
                    </button>
                  </form>
                </div>

                <DropdownMenuSeparator className="my-1" />

                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {user?.city && isValidGeographicLocation(user.city) && (
                    <DropdownMenuItem
                      onClick={() => handleApplyLocation(user.city!.trim())}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${selectedCity.toLowerCase() === user.city.toLowerCase()
                        ? 'bg-[#0A1B5C]/10 text-[#0A1B5C]'
                        : 'text-neutral-700 hover:bg-neutral-100'
                        }`}
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[#0A1B5C]" />
                        <span>{user.city}</span>
                      </div>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Profile City
                      </span>
                    </DropdownMenuItem>
                  )}

                  {[
                    { label: '🌐 All Locations (Worldwide)', value: '' },
                    { label: '🏠 Remote (Global / Anywhere)', value: 'remote' },
                    { label: 'New Jersey, US', value: 'New Jersey' },
                    { label: 'New York, US', value: 'New York' },
                    { label: 'Hyderabad, India', value: 'Hyderabad' },
                    { label: 'Bangalore, India', value: 'Bangalore' },
                    { label: 'Pune / Mumbai, India', value: 'Pune' },
                    { label: 'Delhi NCR, India', value: 'Delhi' },
                    { label: 'San Francisco Bay Area, US', value: 'San Francisco' },
                    { label: 'London, UK', value: 'London' },
                  ].map((loc) => {
                    const isLocSelected =
                      (!selectedCity && !loc.value) ||
                      (selectedCity.toLowerCase() === loc.value.toLowerCase());
                    return (
                      <DropdownMenuItem
                        key={loc.label}
                        onClick={() => handleApplyLocation(loc.value)}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer ${isLocSelected
                          ? 'bg-[#0A1B5C] text-white font-bold'
                          : 'text-neutral-700 hover:bg-neutral-100'
                          }`}
                      >
                        <span>{loc.label}</span>
                        {isLocSelected && <CheckCircle2 className="h-3.5 w-3.5 text-[#4FD1C5]" />}
                      </DropdownMenuItem>
                    );
                  })}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Interactive Workplace Mode Filter Dropdown (All, Onsite, Hybrid, Remote) */}
            <DropdownMenu open={isWorkModeMenuOpen} onOpenChange={setIsWorkModeMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${workModeFilter !== 'all'
                    ? 'bg-[#0A1B5C] text-white shadow-xs'
                    : 'bg-white text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 border border-neutral-200'
                    }`}
                >
                  <Briefcase className="h-3.5 w-3.5 text-[#4FD1C5]" />
                  <span>
                    {workModeFilter === 'all'
                      ? 'All Workplaces'
                      : workModeFilter === 'onsite'
                        ? 'Onsite Only'
                        : workModeFilter === 'hybrid'
                          ? 'Hybrid Only'
                          : 'Remote Only'}
                  </span>
                  <ChevronRight className="h-3 w-3 rotate-90 opacity-70 ml-0.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56 p-2 rounded-2xl shadow-xl border border-neutral-200 bg-white z-50">
                <div className="px-2 py-1.5 text-xs font-bold text-[#0A1B5C]">
                  <span>Workplace Type</span>
                </div>
                <DropdownMenuSeparator className="my-1" />
                {[
                  { value: 'all', label: '🌐 All (Onsite, Hybrid, Remote)' },
                  { value: 'onsite', label: '🏢 Onsite Only' },
                  { value: 'hybrid', label: '🔄 Hybrid (Office + Remote)' },
                  { value: 'remote', label: '🏠 Remote Only' },
                ].map((mode) => {
                  const isSelected = workModeFilter === mode.value;
                  return (
                    <DropdownMenuItem
                      key={mode.value}
                      onClick={() => {
                        setWorkModeFilter(mode.value as any);
                        if (mode.value === 'remote') {
                          setActiveChip('remote');
                        } else if (activeChip === 'remote') {
                          setActiveChip('all');
                        }
                        setIsWorkModeMenuOpen(false);
                      }}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer ${isSelected
                        ? 'bg-[#0A1B5C] text-white font-bold'
                        : 'text-neutral-700 hover:bg-neutral-100'
                        }`}
                    >
                      <span>{mode.label}</span>
                      {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-[#4FD1C5]" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Interactive Company Filter Dropdown with Checkboxes and "All" */}
            <DropdownMenu open={isCompanyMenuOpen} onOpenChange={setIsCompanyMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${selectedCompanies.length > 0 && !selectedCompanies.includes('all')
                    ? 'bg-[#0A1B5C] text-white shadow-xs'
                    : 'bg-white text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 border border-neutral-200'
                    }`}
                >
                  <Building2 className="h-3.5 w-3.5 text-[#4FD1C5]" />
                  <span>
                    {selectedCompanies.length === 0 || selectedCompanies.includes('all')
                      ? 'All Companies'
                      : selectedCompanies.length === 1
                        ? selectedCompanies[0]
                        : `${selectedCompanies[0]} +${selectedCompanies.length - 1}`}
                  </span>
                  <ChevronRight className="h-3 w-3 rotate-90 opacity-70 ml-0.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-80 p-2 rounded-2xl shadow-xl border border-neutral-200 bg-white z-50">
                <div className="px-2 py-1.5 text-xs font-bold text-[#0A1B5C] flex items-center justify-between">
                  <span>Filter by Company</span>
                  {selectedCompanies.length > 0 && !selectedCompanies.includes('all') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        selectAllCompanies();
                      }}
                      className="text-[10px] text-neutral-400 hover:text-neutral-700 underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Search or Add Custom Company Form */}
                <div className="p-1 mb-1">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddCustomCompany();
                    }}
                    className="flex items-center gap-1.5 bg-neutral-50 rounded-xl px-2.5 py-1.5 border border-neutral-200 focus-within:border-[#0A1B5C] focus-within:bg-white transition-all"
                  >
                    <Search className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      value={companySearchInput}
                      onChange={(e) => setCompanySearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomCompany();
                        }
                      }}
                      placeholder="Search or add company..."
                      className="w-full text-xs bg-transparent outline-none placeholder:text-neutral-400 text-neutral-800"
                    />
                    {companySearchInput.trim() && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleAddCustomCompany();
                        }}
                        className="px-2 py-0.5 rounded-lg bg-[#0A1B5C] text-white text-[10px] font-bold shrink-0 hover:bg-[#11287e] transition-colors"
                      >
                        Add
                      </button>
                    )}
                  </form>
                </div>

                <DropdownMenuSeparator className="my-1" />

                {/* Option 1: All Companies Checkbox */}
                <div
                  onClick={selectAllCompanies}
                  className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${selectedCompanies.length === 0 || selectedCompanies.includes('all')
                    ? 'bg-[#0A1B5C] text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${selectedCompanies.length === 0 || selectedCompanies.includes('all')
                        ? 'bg-[#4FD1C5] border-[#4FD1C5] text-[#0A1B5C]'
                        : 'border-neutral-300 bg-white'
                        }`}
                    >
                      {(selectedCompanies.length === 0 || selectedCompanies.includes('all')) && (
                        <Check className="h-3 w-3 stroke-[3]" />
                      )}
                    </div>
                    <span>All Companies (Show All)</span>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${selectedCompanies.length === 0 || selectedCompanies.includes('all')
                      ? 'bg-white/20 text-white'
                      : 'bg-neutral-100 text-neutral-600'
                      }`}
                  >
                    {allJobs.length} roles
                  </span>
                </div>

                <DropdownMenuSeparator className="my-1" />

                {/* Scrollable list of companies with checkboxes */}
                <div className="max-h-60 overflow-y-auto space-y-0.5 [scrollbar-width:thin]">
                  {filteredCompanyList.map((comp) => {
                    const isChecked = selectedCompanies.includes(comp);
                    const jobCount = allJobs.filter((j) => j.companyName?.toLowerCase() === comp.toLowerCase()).length;

                    return (
                      <div
                        key={comp}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleCompany(comp);
                        }}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${isChecked
                          ? 'bg-[#0A1B5C]/10 text-[#0A1B5C] font-semibold'
                          : 'text-neutral-700 hover:bg-neutral-100'
                          }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${isChecked
                              ? 'bg-[#0A1B5C] border-[#0A1B5C] text-white'
                              : 'border-neutral-300 bg-white'
                              }`}
                          >
                            {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                          <CompanyLogo
                            companyName={comp}
                            size={32}
                            className="w-5 h-5 rounded-md"
                            initialsClassName="text-[9px] font-bold text-[#0A1B5C]"
                          />
                          <span className="truncate">{comp}</span>
                        </div>
                        {jobCount > 0 && (
                          <span className="text-[10px] font-medium text-neutral-400 shrink-0 ml-2">
                            {jobCount} {jobCount === 1 ? 'role' : 'roles'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {filteredCompanyList.length === 0 && companySearchInput.trim() && (
                    <div className="p-3 text-center">
                      <p className="text-xs text-neutral-500 mb-2">
                        Company &quot;{companySearchInput}&quot; not in list
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleAddCustomCompany();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#0A1B5C] text-white text-xs font-bold hover:bg-[#11287e] transition-colors"
                      >
                        Add &quot;{companySearchInput}&quot; to filter
                      </button>
                    </div>
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* {[
              { id: 'high_match', label: '🔥 90%+ Match', icon: Flame },
              { id: 'insiders', label: '🤝 Insiders Ready', icon: Users },
              { id: 'remote', label: '🏠 Remote Only', icon: MapPin },
              { id: 'tier1', label: '🏢 Tier-1 Tech', icon: EnterpriseBuildingIcon },
              { id: 'high_salary', label: '💰 $180k+ / Competitive', icon: DollarSign },
            ].map((chip) => {
              const isSelected = activeChip === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => {
                    if (chip.id === 'remote') {
                      if (activeChip === 'remote') {
                        setActiveChip('all');
                        setWorkModeFilter('all');
                      } else {
                        setActiveChip('remote');
                        setWorkModeFilter('remote');
                      }
                    } else {
                      if (activeChip === chip.id) {
                        setActiveChip('all');
                      } else {
                        setActiveChip(chip.id as any);
                      }
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${isSelected
                    ? 'bg-[#0A1B5C] text-white shadow-xs'
                    : 'bg-white text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 border border-neutral-200'
                    }`}
                >
                  <span>{chip.label}</span>
                  {isSelected && (
                    <span className="text-[10px] ml-0.5 opacity-80" title="Click to unselect">✕</span>
                  )}
                </button>
              );
            })} */}

            {activeChip !== 'all' && (
              <button
                onClick={() => {
                  if (activeChip === 'remote') setWorkModeFilter('all');
                  setActiveChip('all');
                }}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 underline ml-1 shrink-0"
              >
                Clear filter
              </button>
            )}
            </div>

            <div className="shrink-0 hidden md:flex items-center gap-2 pl-3 border-l border-neutral-200/70 text-xs font-medium text-neutral-500">
              {isLoadingJobs || isLoadingProfile ? (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A1B5C]">
                  <span className="h-2 w-2 rounded-full bg-[#4FD1C5] animate-pulse" />
                  <span>{dbJobs.length === 0 ? 'Finding matching roles...' : 'Updating roles...'}</span>
                </span>
              ) : showRecommendedGate ? (
                <span>
                  <span className="font-semibold text-[#0A1B5C]">0</span> recommended roles ({(totalRolesCount ?? allJobs.length).toLocaleString()} total)
                </span>
              ) : activeChip === 'all' && activeListTab === 'all' && !(selectedCompanies.length > 0 && !selectedCompanies.includes('all')) && totalRolesCount != null && totalRolesCount > filteredJobs.length ? (
                <span>
                  Showing <span className="font-semibold text-[#0A1B5C]">{filteredJobs.length.toLocaleString()}</span> of{' '}
                  <span className="font-semibold text-[#0A1B5C]">{totalRolesCount.toLocaleString()}</span> verified roles
                </span>
              ) : (
                <span>
                  Found <span className="font-semibold text-[#0A1B5C]">{filteredJobs.length.toLocaleString()}</span> verified roles ({(totalRolesCount ?? allJobs.length).toLocaleString()} total)
                </span>
              )}
              <button
                onClick={() => loadJobs()}
                disabled={isLoadingJobs}
                title="Refresh live job requisitions"
                className="p-1 rounded-lg text-neutral-400 hover:text-[#0A1B5C] hover:bg-neutral-100 transition-colors disabled:opacity-50"
              >
                <RotateCw className={`h-3.5 w-3.5 ${isLoadingJobs ? 'animate-spin text-[#0A1B5C]' : ''}`} />
              </button>
            </div>
          </div>
        </JobsNavbar>

        {/* Main Two-Pane Split Dashboard (Desktop: Split / Mobile: List ↔ Detail) */}
        <main className="flex-1 min-h-0 max-w-[1720px] w-full mx-auto px-2 sm:px-4 lg:px-6 py-2 sm:py-3 flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:gap-6 overflow-hidden h-full">
          {/* Left Column (38% on desktop): AI Job Recommendations Feed */}
          <div className={`lg:col-span-5 flex-1 lg:flex-initial flex-col h-full min-h-0 overflow-hidden ${mobileView === 'detail' ? 'hidden lg:flex' : 'flex'
            }`}>
            {/* Feed Tabs: All Jobs | Recommended | Saved | Applied */}
            <div role="tablist" aria-label="Job feed categories" className="bg-white rounded-2xl border border-neutral-200/80 p-1 grid grid-cols-4 gap-1 mb-2.5 shrink-0 shadow-xs">
              <button
                type="button"
                role="tab"
                aria-selected={activeListTab === 'all'}
                onClick={() => {
                  setActiveListTab('all');
                  setActiveChip('all');
                }}
                className={`min-w-0 py-2 px-1.5 sm:px-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap ${activeListTab === 'all'
                  ? 'bg-[#0A1B5C] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                  }`}
              >
                <Briefcase className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  <span className="hidden xl:inline">All Jobs</span>
                  <span className="xl:hidden">All</span> ({(totalRolesCount ?? allJobs.length).toLocaleString()})
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeListTab === 'recommended'}
                onClick={() => {
                  if (activeListTab === 'recommended') {
                    // Unselect filter
                    setActiveListTab('all');
                    setActiveChip('all');
                    toast.info('Filter unselected - Showing all jobs');
                  } else {
                    setActiveListTab('recommended');
                  }
                }}
                className={`min-w-0 py-2 px-1.5 sm:px-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap ${activeListTab === 'recommended'
                  ? 'bg-[#0A1B5C] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                  }`}
              >
                <Target className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  <span className="hidden xl:inline">Recommended</span>
                  <span className="xl:hidden">Recs</span>
                  {user && hasUploadedResume ? ` (${recommendedJobs.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeListTab === 'saved'}
                onClick={() => setActiveListTab('saved')}
                className={`min-w-0 py-2 px-1.5 sm:px-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap ${activeListTab === 'saved'
                  ? 'bg-[#0A1B5C] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                  }`}
              >
                <Bookmark className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Saved ({savedJobIds.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeListTab === 'applied'}
                onClick={() => setActiveListTab('applied')}
                className={`min-w-0 py-2 px-1.5 sm:px-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap ${activeListTab === 'applied'
                  ? 'bg-[#0A1B5C] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                  }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Applied ({appliedJobIds.length})</span>
              </button>
            </div>

            {/* Active Location & Workplace Filter Helper Banner */}
            {/* {((selectedCity && selectedCity.toLowerCase() !== 'all') || workModeFilter !== 'all') && (
              <div className="mb-2 px-3 py-1.5 rounded-xl bg-blue-50/90 border border-blue-200/80 flex items-center justify-between text-xs text-[#0A1B5C] shrink-0 flex-wrap gap-2">
                <div className="flex items-center gap-1.5 font-semibold">
                  <MapPin className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>
                    {selectedCity && selectedCity.toLowerCase() !== 'all' ? (
                      workModeFilter === 'all' ? (
                        <>Showing roles in <strong className="text-neutral-900">{selectedCity}</strong> ({filteredJobs.length} roles)</>
                      ) : workModeFilter === 'remote' ? (
                        <>Showing Remote roles in <strong className="text-neutral-900">{selectedCity}</strong> ({filteredJobs.length} roles)</>
                      ) : workModeFilter === 'onsite' ? (
                        <>Showing Onsite roles in <strong className="text-neutral-900">{selectedCity}</strong> ({filteredJobs.length} roles)</>
                      ) : (
                        <>Showing Hybrid roles in <strong className="text-neutral-900">{selectedCity}</strong> ({filteredJobs.length} roles)</>
                      )
                    ) : (
                      <>
                        Showing{' '}
                        <strong className="text-neutral-900">
                          {workModeFilter === 'remote'
                            ? 'Remote'
                            : workModeFilter === 'onsite'
                              ? 'Onsite'
                              : 'Hybrid'}
                        </strong>{' '}
                        roles worldwide ({filteredJobs.length} roles)
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {selectedCity && selectedCity.toLowerCase() !== 'all' && (
                    <button
                      onClick={() => {
                        setSelectedCity('');
                        toast.info('Location filter cleared');
                      }}
                      className="text-[11px] font-semibold text-[#0A1B5C] hover:underline"
                    >
                      Clear location
                    </button>
                  )}
                  {workModeFilter !== 'all' && (
                    <button
                      onClick={() => {
                        setWorkModeFilter('all');
                        if (activeChip === 'remote') setActiveChip('all');
                        toast.info('Workplace filter reset to all');
                      }}
                      className="text-[11px] font-semibold text-[#0A1B5C] hover:underline"
                    >
                      All workplaces
                    </button>
                  )}
                </div>
              </div>
            )} */}

            {/* Active Company Filter Helper Banner */}
            {selectedCompanies.length > 0 && !selectedCompanies.includes('all') && (
              <div className="mb-2 px-3 py-1.5 rounded-xl bg-purple-50/90 border border-purple-200/80 flex items-center justify-between text-xs text-[#0A1B5C] shrink-0">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Building2 className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>
                    Filtered by company:{' '}
                    <strong className="text-neutral-900">{selectedCompanies.join(', ')}</strong> ({filteredJobs.length} roles)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={selectAllCompanies}
                  className="text-[11px] font-semibold text-[#0A1B5C] hover:underline"
                >
                  Show all companies
                </button>
              </div>
            )}

            {/* Unified Roles Count & Ranking Helper Bar */}
            <div className="flex items-center justify-between mb-2 px-1 text-xs text-neutral-500 shrink-0">
              {(isLoadingJobs || isLoadingProfile) && dbJobs.length === 0 ? (
                <div className="h-4 w-28 rounded-md bg-neutral-200/80 animate-pulse" aria-label="Loading roles count" />
              ) : (
                <span className="font-medium text-neutral-600">
                  Found <strong className="text-neutral-900 font-bold">{
                    filteredJobs.length === 0
                      ? 0
                      : (activeChip !== 'all' || activeListTab !== 'all' || (selectedCompanies.length > 0 && !selectedCompanies.includes('all')))
                      ? filteredJobs.length
                      : (totalRolesCount ?? filteredJobs.length)
                  }</strong> {
                    (filteredJobs.length === 0
                      ? 0
                      : (activeChip !== 'all' || activeListTab !== 'all' || (selectedCompanies.length > 0 && !selectedCompanies.includes('all')))
                      ? filteredJobs.length
                      : (totalRolesCount ?? filteredJobs.length)) === 1 ? 'role' : 'roles'
                  }
                </span>
              )}
            </div>

            {/* Scrollable Job Cards List (Independently scrollable on left) */}
            <div
              ref={listScrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (el.scrollHeight - el.scrollTop - el.clientHeight < 250) {
                  handleLoadMore();
                }
              }}
              className="flex-1 min-h-0 overflow-y-auto [overflow-anchor:none] [scrollbar-gutter:stable] overflow-x-hidden overscroll-contain space-y-3 pr-1.5 rounded-2xl [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] touch-pan-y pb-6"
            >
              {showRecommendedGate && (
                <div className="rounded-2xl bg-white/95 backdrop-blur-sm border border-neutral-200/90 p-6 sm:p-8 flex flex-col items-center justify-center text-center shadow-[0_14px_34px_-18px_rgba(10,27,92,0.18)]">
                  <div className="h-11 w-11 rounded-2xl bg-[#0A1B5C]/5 flex items-center justify-center text-[#0A1B5C] mb-3">
                    <Target className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-sm text-neutral-950">
                    {!user
                      ? 'Sign in & upload your resume for job recommendations'
                      : 'Upload your resume to get matching job recommendations'}
                  </h3>
                  <p className="text-xs leading-5 text-neutral-600 mt-1.5 max-w-xs">
                    {!user
                      ? 'Sign in and upload your resume to get matching job recommendations tailored to your skills and experience.'
                      : 'Upload your resume to get matching job recommendations tailored to your skills, experience, and preferred locations.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {!user ? (
                      <Link
                        href="/login?redirect=/jobs?tab=recommended"
                        className="px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold transition-colors"
                      >
                        Sign in to Continue
                      </Link>
                    ) : (
                      <Link
                        href="/jobs/resume"
                        className="px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold transition-colors"
                      >
                        Upload Resume
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveListTab('all');
                        setActiveChip('all');
                      }}
                      className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors"
                    >
                      Browse All Jobs
                    </button>
                  </div>
                </div>
              )}

              <div className={showRecommendedGate ? 'hidden' : 'space-y-3'}>
              {(isLoadingJobs || isLoadingProfile) && (dbJobs.length === 0 || filteredJobs.length === 0) ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="p-4 rounded-2xl border border-neutral-200/80 bg-white animate-pulse">
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-neutral-100" />
                          <div className="space-y-1.5">
                            <div className="h-3.5 w-24 bg-neutral-200 rounded" />
                            <div className="h-2.5 w-32 bg-neutral-100 rounded" />
                          </div>
                        </div>
                        <div className="h-6 w-20 bg-emerald-50 rounded-full" />
                      </div>
                      <div className="h-4 w-3/4 bg-neutral-200 rounded mb-2" />
                      <div className="h-3 w-1/2 bg-neutral-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredJobs.length === 0 ? (
                <div className="h-64 rounded-2xl bg-white border border-neutral-200 p-8 flex flex-col items-center justify-center text-center">
                  <Briefcase className="h-10 w-10 text-neutral-300 mb-3" />
                  <h3 className="font-bold text-sm text-neutral-800">No matching roles found</h3>
                  <p className="text-xs text-neutral-500 mt-1 max-w-xs">
                    {selectedCompanies.length > 0
                      ? `No matching roles found for company "${selectedCompanies.join(', ')}". Try resetting your company filter.`
                      : selectedCity && isValidGeographicLocation(selectedCity)
                        ? `No matching roles found for "${selectedCity}". Try resetting your location or search filters.`
                        : 'Try clearing your search query or switching filter chips.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      userCitySelectedManuallyRef.current = true;
                      setSearchQuery('');
                      setDebouncedSearchQuery('');
                      setActiveChip('all');
                      setActiveListTab('all');
                      setSelectedCity('');
                      setSelectedCompanies([]);
                      setWorkModeFilter('all');
                    }}
                    className="mt-4 px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold transition-colors"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <>
                  {filteredJobs.map((job) => {
                    const isSelected = selectedJob?.id === job.id;
                    const isSaved = savedJobIds.includes(job.id);
                    const isApplied = appliedJobIds.includes(job.id);

                    return (
                      <div
                        key={job.id}
                        onClick={() => handleSelectJob(job.id)}
                        className={`group p-4 rounded-2xl border transition-colors cursor-pointer text-left relative bg-white ${isSelected
                          ? 'border-[#0A1B5C] shadow-md ring-2 ring-[#0A1B5C]/10 bg-white'
                          : 'border-neutral-200/90 hover:border-neutral-300 hover:shadow-xs'
                          }`}
                      >
                        {/* Header Row: Company & Match Badge */}
                        <div className="flex items-start justify-between gap-3 mb-2.5">
                          <div className="flex items-center gap-3">
                            <CompanyLogo
                              companyName={job.companyName}
                              logoUrl={job.companyLogo}
                              externalUrl={job.externalApplyUrl}
                              className="w-10 h-10 rounded-xl"
                              size={64}
                            />
                            <div>
                              <span className="font-semibold text-xs text-neutral-900 group-hover:text-[#0A1B5C] transition-colors flex items-center gap-1">
                                {job.companyName}
                                <ShieldCheck className="h-3 w-3 text-emerald-600" />
                              </span>
                              <span className="text-[11px] text-neutral-500 font-medium">
                                {job.location} · {job.workplaceType}
                              </span>
                            </div>
                          </div>

                          {/* Match Score Ring / Badge */}
                          <div className="flex items-center gap-2">
                            <div className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1 shadow-xs">
                              {/* <Zap className="h-3 w-3 text-emerald-600" /> */}
                              <span>{job.matchScore}% Match</span>
                            </div>

                            <button
                              onClick={(e) => toggleSaveJob(e, job.id)}
                              aria-label="Bookmark Job"
                              className={`p-1.5 rounded-lg border transition-colors ${isSaved
                                ? 'bg-amber-50 border-amber-200 text-amber-600'
                                : 'bg-white border-neutral-200 text-neutral-400 hover:text-neutral-700'
                                }`}
                            >
                              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-amber-500' : ''}`} />
                            </button>
                          </div>
                        </div>

                        {/* Job Title */}
                        <h3 className="font-semibold text-sm text-neutral-900 mb-1.5 leading-snug line-clamp-1">
                          {job.title}
                        </h3>

                        {/* Application Routing Tag */}
                        <div className="flex items-center gap-1.5 mb-2">
                          {job.externalJobId ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                              Req #{job.externalJobId}
                            </span>
                          ) : job.isCurated ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#0A1B5C]/10 text-[#0A1B5C] border border-[#0A1B5C]/20">
                              <Building2 className="h-3 w-3 text-[#0A1B5C]" />
                              Verified Enterprise Role
                            </span>
                          ) : null}
                        </div>

                        {/* Salary & Meta Row */}
                        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-600 mb-3">
                          <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 font-semibold text-[11px]">
                            {job.salaryRange}
                          </span>
                          <span className="text-neutral-400">·</span>
                          <span className="text-[11px] text-neutral-500 font-medium flex items-center gap-1">
                            <Clock className="h-3 w-3 text-neutral-400" /> {job.postedAt}
                          </span>
                          {isApplied && (
                            <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-800">
                              Applied
                            </span>
                          )}
                        </div>

                        {/* Matching Skills Chips */}
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {job.matchingSkills.slice(0, 4).map((skill, sIdx) => (
                            <span
                              key={sIdx}
                              className="px-2 py-0.5 rounded-md bg-[#eefaf6] text-[#0A1B5C] text-[10px] font-medium border border-emerald-100"
                            >
                              ✓ {skill}
                            </span>
                          ))}
                          {job.matchingSkills.length > 4 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-500 text-[10px] font-medium">
                              +{job.matchingSkills.length - 4} more
                            </span>
                          )}
                        </div>

                        {/* Verified Insider Callout (Jobright Secret Weapon) */}
                        {job.insiderCount > 0 && (
                          <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between text-[11px]">
                            <span className="text-[#0A1B5C] font-semibold flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5 text-[#0A1B5C]" />

                              {`${job.insiderCount} verified insider${job.insiderCount === 1 ? '' : 's'} ready to vouch`}

                            </span>
                          </div>
                        )}

                      </div>
                    );
                  })}

                  {hasMore &&
                    filteredJobs.length > 0 &&
                    activeListTab !== 'saved' &&
                    activeListTab !== 'applied' &&
                    !(activeListTab === 'recommended' && recommendedExhausted) && (
                    <div ref={loadMoreSentinelRef} className="pt-2 pb-6 flex items-center justify-center min-h-[40px]">
                      {isLoadingMore ? (
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#0A1B5C]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0A1B5C]" />
                          <span>Loading more roles...</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleLoadMore}
                          className="px-4 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#0A1B5C] transition-colors"
                        >
                          Load more roles
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
              </div>
            </div>
          </div>

          {/* Right Column (62% on desktop): Deep-Dive Job & Copilot Action Pane */}
          <div className={`lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl border border-neutral-200/90 shadow-sm flex-1 lg:flex-initial flex flex-col h-full min-h-0 overflow-hidden ${mobileView === 'detail' ? 'flex' : 'hidden lg:flex'
            }`}>
            {(isLoadingJobs || isLoadingProfile) && dbJobs.length === 0 ? (
              <div className="flex-1 p-6 sm:p-8 space-y-6 animate-pulse">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-neutral-100" />
                  <div className="space-y-2 flex-1">
                    <div className="h-5 w-48 bg-neutral-200 rounded-md" />
                    <div className="h-4 w-32 bg-neutral-100 rounded-md" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="h-8 w-24 bg-neutral-100 rounded-xl" />
                  <div className="h-8 w-28 bg-neutral-100 rounded-xl" />
                  <div className="h-8 w-20 bg-neutral-100 rounded-xl" />
                </div>
                <div className="space-y-3 pt-4 border-t border-neutral-100">
                  <div className="h-4 w-full bg-neutral-100 rounded" />
                  <div className="h-4 w-5/6 bg-neutral-100 rounded" />
                  <div className="h-4 w-4/6 bg-neutral-100 rounded" />
                </div>
              </div>
            ) : !selectedJob ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-neutral-50/50 to-white">
                <div className="w-16 h-16 rounded-2xl bg-neutral-100 flex items-center justify-center mb-4 text-[#0A1B5C]/60 border border-neutral-200/60 shadow-xs">
                  <Briefcase className="w-8 h-8 text-[#0A1B5C]" />
                </div>
                <h3 className="text-base font-bold text-neutral-900 mb-1.5">
                  {debouncedSearchQuery.trim() ? 'No Matching Roles Found' : 'Select a Role'}
                </h3>
                <p className="text-xs text-neutral-500 max-w-sm leading-relaxed mb-4">
                  {debouncedSearchQuery.trim()
                    ? `No verified positions match "${debouncedSearchQuery.trim()}" in ${selectedCity || 'the selected location'}. Try adjusting your keywords or clearing filters.`
                    : 'Choose a role from the list on the left to inspect hiring requirements, match breakdown, and request employee referrals.'}
                </p>
                {debouncedSearchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setDebouncedSearchQuery('');
                      setSelectedCity('');
                      setSelectedCompanies([]);
                      setWorkModeFilter('all');
                      setActiveChip('all');
                      setActiveListTab('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0A1B5C] rounded-xl hover:bg-[#11287e] transition-all shadow-xs"
                  >
                    Clear Search & Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* 1. Mobile Back to List Header */}
                <div className="lg:hidden px-3.5 py-2.5 bg-white border-b border-neutral-200 flex items-center justify-between shrink-0 z-20 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setMobileView('list')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A1B5C] bg-neutral-100 hover:bg-neutral-200 px-3 py-1.5 rounded-xl border border-neutral-200 shadow-xs active:scale-95 transition-all"
                  >
                    <ChevronLeft className="h-4 w-4 text-[#0A1B5C]" />
                    <span>Back to Jobs</span>
                  </button>
                  <div className="flex items-center gap-2 min-w-0 pl-2">
                    <div className="text-right min-w-0">
                      <span className="text-xs font-semibold text-neutral-900 truncate block max-w-[140px]">
                        {selectedJob.companyName}
                      </span>
                      <span className="text-[10px] text-neutral-500 font-medium truncate block max-w-[140px]">
                        {selectedJob.title}
                      </span>
                    </div>
                    <Link
                      href={`/jobs/${encodeURIComponent(selectedJob.id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open job details in new tab"
                      title="Open job details"
                      className="p-1.5 rounded-lg border border-neutral-200 bg-white text-[#0A1B5C] hover:bg-neutral-50 shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

            {/* 2. Unified Scroll Container (Scrolls header, tabs, and details seamlessly) */}
            <div ref={detailScrollRef} className="flex-1 min-h-0 overflow-y-auto [overflow-anchor:none] overflow-x-hidden overscroll-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] touch-pan-y pb-6">
              {/* Selected Job Top Bar */}
              <div className="p-4 sm:p-6 border-b border-neutral-200/80 bg-gradient-to-b from-neutral-50/50 to-white">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <CompanyLogo
                      key={selectedJob.id}
                      companyName={selectedJob.companyName}
                      logoUrl={selectedJob.companyLogo}
                      externalUrl={selectedJob.externalApplyUrl}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl"
                      size={64}
                      initialsClassName="text-lg sm:text-xl font-bold text-[#0A1B5C]"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                        <span className="font-semibold text-sm text-neutral-900">{selectedJob.companyName}</span>
                        {/* {selectedJob.isInternal ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#0A1B5C] text-white flex items-center gap-1 shadow-xs">
                            <Building2 className="h-3 w-3 text-white" />
                            Verified Recruiter Role
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#0A1B5C]/10 text-[#0A1B5C] flex items-center gap-1">
                            <ExternalLink className="h-3 w-3 text-[#0A1B5C]" />
                            External ATS Listing {selectedJob.externalJobId ? `(Req #${selectedJob.externalJobId})` : ''}
                          </span>
                        )} */}
                      </div>
                      <h1 className="text-lg sm:text-2xl font-bold text-neutral-900 leading-snug">
                        {selectedJob.title}
                      </h1>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1.5 text-xs text-neutral-500 font-medium">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-neutral-400 shrink-0" /> {selectedJob.location} ({selectedJob.workplaceType})
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-neutral-900">{selectedJob.salaryRange}</span>
                        <span>·</span>
                        <span>{selectedJob.jobType}</span>
                        <span>·</span>
                        <span>Posted {selectedJob.postedAt}</span>
                      </div>
                    </div>
                  </div>

                  {/* Match Score Gauge Header */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                    <div className="text-left sm:text-right">
                      <div className="text-xl sm:text-2xl font-bold text-[#0A1B5C] flex items-center gap-1">
                        {selectedJob.matchScore}%
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wider block">
                        High Conviction Match
                      </span>
                    </div>
                  </div>
                </div>

                {/* Desktop Action Buttons Row (Hidden on mobile; mobile uses the dedicated sticky bottom action bar) */}
                <div className="hidden lg:flex flex-wrap items-center gap-2 pt-2">
                  {selectedJob.isInternal ? (
                    <button
                      onClick={() => setIsApplyModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-colors active:scale-95"
                    >
                      {appliedJobIds.includes(selectedJob.id) ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span>Applied on Vouchins</span>
                        </>
                      ) : (
                        <>
                          <Building2 className="h-4 w-4 text-white" />
                          <span>Apply on Vouchins</span>
                        </>
                      )}
                    </button>
                  ) : isValidJobUrl(selectedJobApplyUrl) ? (
                    <a
                      href={selectedJobApplyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        if (!appliedJobIds.includes(selectedJob.id)) {
                          setAppliedJobIds((prev) => [...prev, selectedJob.id]);
                        }
                        toast.success(`Redirecting to ${selectedJob.companyName} careers portal...`);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-colors active:scale-95 cursor-pointer"
                    >
                      <span>Apply on Site</span>
                      <ExternalLink className="h-3.5 w-3.5 text-white" />
                    </a>
                  ) : (
                    <button
                      disabled
                      title="Direct requisition link is currently being verified"
                      className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-400 text-xs font-medium cursor-not-allowed flex items-center gap-1.5 shadow-sm"
                    >
                      <span>Requisition Link Pending</span>
                    </button>
                  )}

                  {effectiveInsiderCount > 0 ? (
                    <button
                      onClick={() => {
                        const target = companyInsiders[0] || selectedJob.verifiedInsiders[0];
                        if (!target && isLoadingInsiders) {
                          toast.info(`Loading verified insiders from ${selectedJob.companyName}...`);
                          setActiveDetailTab('insiders');
                          return;
                        }
                        handleInitiateReferral(target);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#4FD1C5] hover:bg-[#3ebcb0] text-[#0A1B5C] text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      {!isUserVerifiedOrAdmin ? (
                        <Lock className="h-3.5 w-3.5 text-[#0A1B5C]" />
                      ) : (
                        <Users className="h-3.5 w-3.5 text-[#0A1B5C]" />
                      )}
                      <span>Request Insider Referral ({effectiveInsiderCount})</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        if (!user) {
                          window.location.href = '/login?returnTo=/jobs';
                        } else {
                          setIsInviteOpen(true);
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl border border-[#0A1B5C]/20 hover:bg-[#0A1B5C]/5 text-[#0A1B5C] text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <Send className="h-3.5 w-3.5 text-[#0A1B5C]" />
                      <span>Invite Insiders</span>
                    </button>
                  )}

                  <button
                    onClick={openTailorModal}
                    className="px-4 py-2.5 rounded-xl border border-neutral-300 hover:border-neutral-900 bg-white text-neutral-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-700" />
                    <span>Tailor Resume</span>
                  </button>

                  <button
                    onClick={(e) => toggleSaveJob(e, selectedJob.id)}
                    className="p-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-600 transition-colors"
                    aria-label="Bookmark"
                  >
                    <Bookmark className={`h-4 w-4 ${savedJobIds.includes(selectedJob.id) ? 'fill-amber-500 text-amber-500' : ''}`} />
                  </button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="p-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-600 transition-colors cursor-pointer"
                        aria-label="More job actions"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48 rounded-xl p-1">
                      <DropdownMenuItem asChild className="rounded-lg text-xs font-semibold text-neutral-700 cursor-pointer">
                        <Link
                          href={`/jobs/${encodeURIComponent(selectedJob.id)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 w-full"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#0A1B5C]" />
                          <span>View job details</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          if (typeof window === 'undefined') return;
                          const jobUrl = `${window.location.origin}/jobs/${encodeURIComponent(selectedJob.id)}`;
                          const shareText = `Check out this ${selectedJob.title} role at ${selectedJob.companyName}${selectedJob.location ? ` (${selectedJob.location})` : ''} on Vouchins: ${jobUrl}`;
                          if (navigator.share) {
                            navigator.share({
                              title: `${selectedJob.title} at ${selectedJob.companyName}`,
                              text: `Check out this ${selectedJob.title} role at ${selectedJob.companyName}`,
                              url: jobUrl,
                            }).catch(() => {
                              navigator.clipboard.writeText(jobUrl);
                              toast.success('Job link copied to clipboard');
                            });
                          } else {
                            navigator.clipboard.writeText(jobUrl);
                            toast.success('Job link copied to clipboard');
                          }
                        }}
                        className="rounded-lg text-xs font-semibold text-neutral-700 cursor-pointer flex items-center gap-2"
                      >
                        <Share2 className="h-3.5 w-3.5 text-[#0A1B5C]" />
                        <span>Share / Copy Link</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          if (typeof window === 'undefined') return;
                          const jobUrl = `${window.location.origin}/jobs/${encodeURIComponent(selectedJob.id)}`;
                          const shareText = `Check out this ${selectedJob.title} role at ${selectedJob.companyName}${selectedJob.location ? ` (${selectedJob.location})` : ''} on Vouchins: ${jobUrl}`;
                          window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
                        }}
                        className="rounded-lg text-xs font-semibold text-neutral-700 cursor-pointer flex items-center gap-2"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#0A1B5C]" />
                        <span>Share on WhatsApp</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Deep-Dive Navigation Tabs (Sticky as you scroll) */}
              <div className="sticky top-0 z-10 px-3 sm:px-6 border-b border-neutral-200 bg-white/95 backdrop-blur-md flex items-center gap-3 sm:gap-6 text-xs font-semibold text-neutral-500 shrink-0 overflow-x-auto no-scrollbar shadow-xs">
                <button
                  onClick={() => setActiveDetailTab('match')}
                  className={`py-3 sm:py-3.5 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeDetailTab === 'match'
                    ? 'border-[#0A1B5C] text-[#0A1B5C] font-semibold'
                    : 'border-transparent hover:text-neutral-900'
                    }`}
                >
                  <TrendingUp className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>Match Insights</span>
                </button>

                <button
                  onClick={() => setActiveDetailTab('insiders')}
                  className={`py-3 sm:py-3.5 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeDetailTab === 'insiders'
                    ? 'border-[#0A1B5C] text-[#0A1B5C] font-semibold'
                    : 'border-transparent hover:text-neutral-900'
                    }`}
                >
                  <Users className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>Verified Insiders ({effectiveInsiderCount})</span>
                </button>

                <button
                  onClick={() => setActiveDetailTab('description')}
                  className={`py-3 sm:py-3.5 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeDetailTab === 'description'
                    ? 'border-[#0A1B5C] text-[#0A1B5C] font-semibold'
                    : 'border-transparent hover:text-neutral-900'
                    }`}
                >
                  <FileText className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>Job Description</span>
                </button>

                <button
                  onClick={() => {
                    setActiveDetailTab('copilot');
                    fetchCoachingResources();
                  }}
                  className={`py-3 sm:py-3.5 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeDetailTab === 'copilot'
                    ? 'border-[#0A1B5C] text-[#0A1B5C] font-semibold'
                    : 'border-transparent hover:text-neutral-900'
                    }`}
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>AI Copilot & Prep</span>
                </button>
              </div>

              {/* Deep-Dive Body Scroll Container */}
              <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 pb-24 lg:pb-6">
                {/* TAB 1: MATCH INSIGHTS */}
                {activeDetailTab === 'match' && (
                  <div className="space-y-6">
                    {/* AI Why You Match Banner */}
                    <div className="rounded-2xl bg-[#eefaf6] border border-emerald-200/80 p-5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded-md bg-emerald-600 text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </span>
                        <h4 className="font-bold text-xs text-[#0A1B5C] uppercase tracking-wider">
                          {candidateProfileSkills.length > 0
                            ? 'Why Your Master Resume Matches This Position'
                            : `Location Match - Based in ${selectedCity || 'Your Location'}`}
                        </h4>
                      </div>
                      <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed font-medium">
                        {selectedJob.whyYouMatch}
                      </p>
                    </div>

                    {/* Upload Resume Callout if candidate has no resume skills */}
                    {candidateProfileSkills.length === 0 && (
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0A1B5C]/5 to-[#4FD1C5]/10 border border-[#0A1B5C]/15 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold text-[#0A1B5C]">Want personalized AI skill scoring?</p>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            Upload your Master Resume to unlock instant ATS keyword matching and Google XYZ bullet tailoring.
                          </p>
                        </div>
                        <Link
                          href="/resume"
                          className="px-3.5 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold shrink-0 transition-colors shadow-xs"
                        >
                          Upload Resume
                        </Link>
                      </div>
                    )}

                    {/* Score Breakdown Cards */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
                      <div className="p-2.5 sm:p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                        <span className="text-[9px] sm:text-[10px] font-semibold text-neutral-400 uppercase block mb-0.5 sm:mb-1">
                          Technical Skills
                        </span>
                        <span className="text-base sm:text-lg font-bold text-[#0A1B5C]">
                          {candidateProfileSkills.length > 0 && selectedJob.matchBreakdown.skillsScore > 0
                            ? `${selectedJob.matchBreakdown.skillsScore}%`
                            : 'Resume Needed'}
                        </span>
                      </div>
                      <div className="p-2.5 sm:p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                        <span className="text-[9px] sm:text-[10px] font-semibold text-neutral-400 uppercase block mb-0.5 sm:mb-1">
                          {candidateProfileSkills.length > 0 ? 'Seniority & Scope' : 'Location Fit'}
                        </span>
                        <span className="text-base sm:text-lg font-bold text-[#0A1B5C]">
                          {candidateProfileSkills.length > 0
                            ? `${selectedJob.matchBreakdown.experienceScore}%`
                            : '100%'}
                        </span>
                      </div>
                      <div className="p-2.5 sm:p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                        <span className="text-[9px] sm:text-[10px] font-semibold text-neutral-400 uppercase block mb-0.5 sm:mb-1">
                          Tech Stack Fit
                        </span>
                        <span className="text-base sm:text-lg font-bold text-[#0A1B5C]">
                          {candidateProfileSkills.length > 0 && selectedJob.matchBreakdown.stackScore > 0
                            ? `${selectedJob.matchBreakdown.stackScore}%`
                            : 'Resume Needed'}
                        </span>
                      </div>
                    </div>

                    {/* Matched Skills vs Missing Skills Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Matched Skills */}
                      <div className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-3">
                        <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Matched Competencies ({candidateProfileSkills.length > 0 ? selectedJob.matchingSkills.length : 0})
                        </span>
                        {candidateProfileSkills.length === 0 ? (
                          <p className="text-xs text-neutral-500 font-medium">
                            Upload your resume to see matching skills
                          </p>
                        ) : selectedJob.matchingSkills.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedJob.matchingSkills.map((s, idx) => (
                              <span
                                key={idx}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold"
                              >
                                ✓ {s}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-400 italic">
                            No direct overlap detected with skills on your active resume.
                          </p>
                        )}
                      </div>

                      {/* Missing Skills (Opportunities to Tailor) */}
                      <div className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-3">
                        <span className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                          Keywords Missing ({candidateProfileSkills.length > 0 ? selectedJob.missingSkills.length : 0})
                        </span>
                        {candidateProfileSkills.length === 0 ? (
                          <p className="text-xs text-neutral-500 font-medium">
                            Upload your resume to see missing keywords
                          </p>
                        ) : selectedJob.missingSkills.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedJob.missingSkills.map((s, idx) => (
                              <span
                                key={idx}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold"
                              >
                                + {s}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-emerald-700 font-medium">
                            ✓ Great alignment - No missing core keywords detected.
                          </p>
                        )}
                        {candidateProfileSkills.length > 0 && (
                          <div className="flex items-center gap-3 pt-1 flex-wrap">
                            {selectedJob.missingSkills.length > 0 ? (
                              <button
                                type="button"
                                onClick={openTailorModal}
                                className="text-[11px] font-semibold text-[#0A1B5C] hover:underline flex items-center gap-1"
                              >
                                <SlidersHorizontal className="h-3 w-3 text-[#0A1B5C]" />
                                <span>1-Click add missing keywords via Tailor Studio</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                <span>All target keywords matched</span>
                              </span>
                            )}
                            <Link
                              href={`/jobs/resume/studio${masterResumeId ? `?id=${masterResumeId}` : ''}`}
                              className="text-[11px] font-medium text-neutral-500 hover:text-[#0A1B5C] hover:underline flex items-center gap-1"
                            >
                              <span>Open Tailor Studio</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 1-Click Tailor Preview Card */}
                    <div className="p-5 rounded-2xl border border-neutral-200 bg-neutral-50/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider">
                          Google XYZ Tailored Bullet Transformation
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {selectedJob.tailoredBulletSuggestion.impactMetric}
                        </span>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="p-2.5 rounded-lg bg-white border border-neutral-200 text-neutral-500 line-through">
                          &ldquo;{selectedJob.tailoredBulletSuggestion.original}&rdquo;
                        </div>
                        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 font-medium leading-relaxed">
                          &ldquo;{selectedJob.tailoredBulletSuggestion.tailored}&rdquo;
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: VERIFIED INSIDERS (REFERRALS) */}
                {activeDetailTab === 'insiders' && (
                  <div className="space-y-4">
                    {/* Banners: ONLY render if there are insiders (companyInsiders.length > 0) */}
                    {companyInsiders.length > 0 && (
                      !isUserVerifiedOrAdmin ? (
                        <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                              <Lock className="h-4 w-4 text-amber-700" />
                            </div>
                            <div>
                              <h4 className="font-bold text-xs text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                                Corporate Verification Required to Connect
                              </h4>
                              <p className="text-xs text-amber-900/80 mt-0.5">
                                You can view verified colleagues at {selectedJob.companyName}, but connecting and requesting referrals requires a verified corporate work email.
                              </p>
                            </div>
                          </div>
                          <Link
                            href={user ? '/verify-email' : '/login?returnTo=%2Fjobs'}
                            className="px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-xs shrink-0 text-center transition-all active:scale-95"
                          >
                            {user ? 'Verify Work Email' : 'Sign In to Verify'}
                          </Link>
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl bg-[#0A1B5C]/5 border border-[#0A1B5C]/10 flex items-center justify-between shadow-xs">
                          <div>
                            <h4 className="font-bold text-xs text-[#0A1B5C] uppercase tracking-wider">
                              Internal Corporate Referrals at {selectedJob.companyName}
                            </h4>
                            <p className="text-xs text-neutral-600 mt-0.5">
                              Verified via corporate email domain. Candidates with insider referrals have a 4x higher interview callback rate.
                            </p>
                          </div>
                        </div>
                      )
                    )}

                    {/* Insiders List */}
                    {isLoadingInsiders ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((n) => (
                          <div
                            key={n}
                            className="p-4 rounded-2xl border border-neutral-200 bg-white animate-pulse flex items-center justify-between gap-3 shadow-xs"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-xl bg-neutral-200 shrink-0" />
                              <div className="space-y-2">
                                <div className="h-4 w-32 bg-neutral-200 rounded" />
                                <div className="h-3 w-48 bg-neutral-100 rounded" />
                              </div>
                            </div>
                            <div className="h-8 w-28 bg-neutral-200 rounded-xl" />
                          </div>
                        ))}
                      </div>
                    ) : companyInsiders.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-white border border-neutral-200 text-center space-y-4 shadow-xs">
                        <div className="w-12 h-12 rounded-2xl bg-[#0A1B5C]/10 text-[#0A1B5C] flex items-center justify-center mx-auto">
                          <Users className="h-6 w-6 text-[#0A1B5C]" />
                        </div>
                        <div className="space-y-1">
                          <h5 className="font-bold text-sm text-neutral-900">
                            No Vouchins Insiders Found for {selectedJob.companyName} Yet
                          </h5>
                          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                            Be the first to invite colleagues from {selectedJob.companyName} to Vouchins and build the company referral network.
                          </p>
                        </div>
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) {
                                window.location.href = '/login?returnTo=/jobs';
                              } else {
                                setIsInviteOpen(true);
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 transition-all active:scale-95"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>Invite Colleagues from {selectedJob.companyName}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {companyInsiders.map((insider, idx) => {
                          const isVerifiedViewer = isUserVerifiedOrAdmin;
                          const displayName = isVerifiedViewer
                            ? insider.name
                            : formatPartialName(insider.name);
                          const isAlreadyRequested = sentReferralInsiderIds.includes(insider.id);

                          const avatarInitials = displayName
                            .split(' ')
                            .map((p) => p[0])
                            .filter(Boolean)
                            .join('')
                            .slice(0, 2)
                            .toUpperCase();

                          return (
                            <div
                              key={insider.id || idx}
                              className="p-3.5 sm:p-4 rounded-2xl border border-neutral-200/90 bg-white hover:border-[#4FD1C5] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                            >
                              <div className="flex items-center gap-3">
                                {insider.avatarUrl && isVerifiedViewer ? (
                                  <Image
                                    src={insider.avatarUrl}
                                    alt={displayName}
                                    width={44}
                                    height={44}
                                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover border border-neutral-200 shadow-xs shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-neutral-100 border border-neutral-200 text-[#0A1B5C] font-bold flex items-center justify-center text-sm shadow-xs shrink-0">
                                    {avatarInitials}
                                  </div>
                                )}

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    {insider.isRegisteredUser && isVerifiedViewer ? (
                                      <Link
                                        href={`/users/${insider.id}`}
                                        target="_blank"
                                        className="font-semibold text-sm text-neutral-900 hover:text-[#0A1B5C] transition-colors hover:underline flex items-center gap-1"
                                      >
                                        <span>{displayName}</span>
                                        <ExternalLink className="h-3 w-3 text-neutral-400" />
                                      </Link>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-sm text-neutral-900">{displayName}</span>
                                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                                          <Lock className="h-2.5 w-2.5 text-amber-600" />
                                          Partial info
                                        </span>
                                      </div>
                                    )}

                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                                      <ShieldCheck className="h-3 w-3 text-emerald-600" />
                                      @{insider.domain}
                                    </span>

                                    {insider.vouchPoints > 0 && (
                                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[#0A1B5C]/10 text-[#0A1B5C]">
                                        ★ {insider.vouchPoints} Vouch Points
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs text-neutral-500 font-medium flex items-center gap-2 mt-0.5 truncate">
                                    <span>{insider.role}</span>
                                    {insider.city && (
                                      <>
                                        <span>·</span>
                                        <span className="flex items-center gap-0.5">
                                          <MapPin className="h-3 w-3 text-neutral-400" /> {insider.city}
                                        </span>
                                      </>
                                    )}
                                    <span>·</span>
                                    <span className="text-emerald-700 font-bold">{insider.responseRate}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="shrink-0 flex items-center gap-2">
                                {isVerifiedViewer ? (
                                  isAlreadyRequested ? (
                                    <span className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1">
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                      Referral Requested
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleInitiateReferral(insider)}
                                      className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold transition-all shadow-xs text-center active:scale-95"
                                    >
                                      Request Referral
                                    </button>
                                  )
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleInitiateReferral(insider)}
                                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold border border-neutral-300 transition-all shadow-xs flex items-center justify-center gap-1.5 active:scale-95"
                                  >
                                    <Lock className="h-3.5 w-3.5 text-neutral-500" />
                                    <span>Connect (Verify to Unlock)</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: FULL JOB DESCRIPTION */}
                {activeDetailTab === 'description' && (
                  <div className="space-y-6 text-left">
                    {/* Direct Link to Full Job Details Page */}
                    <div className="flex justify-start">
                      <Link
                        href={`/jobs/${encodeURIComponent(selectedJob.id)}`}
                        className="px-3.5 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                      >
                        <span>View Full Description</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#4FD1C5]" />
                      </Link>
                    </div>

                    {/* About Company */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                        About {selectedJob.companyName}
                      </h4>
                      <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed font-normal">
                        {selectedJob.description.about}
                      </p>
                    </div>

                    {/* Responsibilities */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
                        What You&apos;ll Do
                      </h4>
                      <ul className="space-y-2">
                        {selectedJob.description.responsibilities.map((resp, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#0A1B5C] mt-2 shrink-0" />
                            <span>{resp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Qualifications */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
                        Qualifications & Hiring Bar
                      </h4>
                      <ul className="space-y-2">
                        {selectedJob.description.qualifications.map((qual, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                            <span>{qual}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Tech Stack */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                        Primary Tech Stack
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedJob.description.techStack.map((tech, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-800 text-xs font-semibold"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Compensation & Benefits */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                        Benefits & Perks
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedJob.description.benefits.map((benefit, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 font-medium"
                          >
                            ✓ {benefit}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: AI COPILOT & PREP */}
                {activeDetailTab === 'copilot' && (
                  <div className="space-y-6">
                    {/* Header Banner with Direct Navigation to Coaching Tab */}
                    <div className="p-4 rounded-2xl bg-[#0A1B5C] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <h4 className="font-semibold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
                          <Bot className="h-3.5 w-3.5 text-amber-400" />
                          Jobs Career Copilot & Prep
                        </h4>
                        <p className="text-xs text-neutral-300 mt-0.5">
                          Review targeted coaching tutorials, tailor application materials, and simulate hiring questions for {selectedJob.title}.
                        </p>
                      </div>
                      <Link
                        href="/jobs/skills-development"
                        className="px-3.5 py-2 rounded-xl bg-[#4FD1C5] hover:bg-[#38b2ac] text-[#0A1B5C] text-xs font-bold shrink-0 transition-colors shadow-xs flex items-center justify-center gap-1.5 active:scale-95"
                      >
                        <GraduationCap className="h-4 w-4" />
                        <span>Go to Coaching Tab</span>
                      </Link>
                    </div>

                    {/* Relevant Tutorial Links from Coaching Tab */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-[#0A1B5C] text-white">
                            <GraduationCap className="h-4 w-4 text-[#4FD1C5]" />
                          </span>
                          <div>
                            <h4 className="font-bold text-xs text-[#0A1B5C] uppercase tracking-wider">
                              Relevant Tutorials from Coaching Tab
                            </h4>
                            <p className="text-[11px] text-neutral-500">
                              Curated learning paths and prep guides tailored for {selectedJob.title}
                            </p>
                          </div>
                        </div>

                        <Link
                          href="/jobs/skills-development"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#0A1B5C] hover:underline shrink-0"
                        >
                          <span>View All in Coaching</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>

                      {/* Tutorial Cards Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {relevantTutorials.map((tutorial) => {
                          const catBadge = getCoachingCategoryBadge(tutorial.category);
                          return (
                            <div
                              key={tutorial.id}
                              className="p-3.5 rounded-xl border border-neutral-200/90 bg-white hover:border-[#0A1B5C]/40 hover:shadow-xs transition-all flex flex-col justify-between group"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${catBadge.badge}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${catBadge.dot}`} />
                                    {tutorial.category}
                                  </span>
                                  <div className="flex items-center gap-1 text-[10px] text-neutral-400 font-medium">
                                    {tutorial.difficulty && (
                                      <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-medium">
                                        {tutorial.difficulty}
                                      </span>
                                    )}
                                    {tutorial.isFree && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200/60">
                                        Free
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div>
                                  <h5 className="font-bold text-xs sm:text-sm text-neutral-900 group-hover:text-[#0A1B5C] transition-colors leading-snug">
                                    {tutorial.title}
                                  </h5>
                                  <p className="text-[11px] text-neutral-600 line-clamp-2 mt-1 leading-relaxed">
                                    {tutorial.description}
                                  </p>
                                </div>

                                {tutorial.tags && tutorial.tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {tutorial.tags.slice(0, 3).map((tag, tIdx) => (
                                      <span
                                        key={tIdx}
                                        className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-medium"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="pt-3 mt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-neutral-400 truncate">
                                  {tutorial.domain || 'Coaching Guide'}
                                </span>
                                <a
                                  href={tutorial.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold transition-all shadow-xs shrink-0 active:scale-95"
                                >
                                  <span>Open Tutorial</span>
                                  <ExternalLink className="h-3 w-3 text-[#4FD1C5]" />
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Navigation Callout to Coaching Tab */}
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#0A1B5C]/5 to-[#4FD1C5]/10 border border-[#0A1B5C]/15 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-center sm:text-left">
                          <div className="w-8 h-8 rounded-lg bg-[#0A1B5C] text-white flex items-center justify-center shrink-0">
                            <BookOpen className="h-4 w-4 text-[#4FD1C5]" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#0A1B5C]">Looking for full interview roadmaps and problem sheets?</p>
                            <p className="text-[11px] text-neutral-600">
                              Visit the Coaching Tab for comprehensive DSA roadmaps, interactive visualizers, and system design case studies.
                            </p>
                          </div>
                        </div>
                        <Link
                          href="/jobs/skills-development"
                          className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold transition-all shadow-xs shrink-0 flex items-center justify-center gap-1.5 active:scale-95"
                        >
                          <GraduationCap className="h-4 w-4 text-[#4FD1C5]" />
                          <span>Explore Coaching Tab</span>
                          <ArrowRight className="h-3.5 w-3.5 text-neutral-300" />
                        </Link>
                      </div>
                    </div>

                    {/* Role Tailoring & Simulation Prompts */}
                    <div className="space-y-2 pt-2 border-t border-neutral-100">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-xs text-[#0A1B5C] uppercase tracking-wider">
                          Instant Role Simulations & Tailoring
                        </h4>
                        <span className="text-[11px] text-neutral-400">Click a prompt to generate</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          'Generate role-tailored cover letter',
                          'Top 5 interview questions for this role',
                          'Analyze hiring manager keywords',
                        ].map((prompt, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleRunCopilotPrompt(prompt)}
                            className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#0A1B5C] hover:bg-neutral-50 text-xs font-bold text-neutral-800 transition-all flex items-center gap-1.5 shadow-2xs"
                          >
                            <ArrowRight className="h-3 w-3 text-[#0A1B5C]" />
                            <span>{prompt}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* AI Output Response Box */}
                    {copilotLoading ? (
                      <div className="p-8 rounded-2xl bg-neutral-50 border border-neutral-200 text-center space-y-2">
                        <Loader2 className="h-6 w-6 text-[#0A1B5C] animate-spin mx-auto" />
                        <span className="text-xs font-bold text-neutral-600 block">
                          Synthesizing hiring insights for {selectedJob.companyName}...
                        </span>
                      </div>
                    ) : copilotResponse ? (
                      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                          <span className="text-xs font-bold text-[#0A1B5C] uppercase tracking-wider">
                            Prompt: &ldquo;{copilotPrompt}&rdquo;
                          </span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(copilotResponse);
                              toast.success('Copied to clipboard!');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </button>
                        </div>

                        <pre className="text-xs text-neutral-800 whitespace-pre-wrap font-sans leading-relaxed">
                          {copilotResponse}
                        </pre>
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl bg-neutral-50 border border-neutral-200 text-center text-xs text-neutral-500">
                        Click any prompt chip above to generate instant role-tailored materials.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Mobile Dedicated Bottom Action Bar */}
            <div className="lg:hidden shrink-0 bg-white/95 backdrop-blur-md border-t border-neutral-200/90 px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 shadow-[0_-8px_25px_-5px_rgba(0,0,0,0.1)] pb-[max(0.75rem,env(safe-area-inset-bottom))] z-30">
              {/* Bookmark Button */}
              <button
                type="button"
                onClick={(e) => toggleSaveJob(e, selectedJob.id)}
                aria-label="Bookmark"
                className="h-11 w-11 rounded-xl border border-neutral-200 hover:bg-neutral-50 flex items-center justify-center text-neutral-600 shrink-0 transition-colors active:scale-95 bg-white shadow-xs"
              >
                <Bookmark className={`h-4 w-4 ${savedJobIds.includes(selectedJob.id) ? 'fill-amber-500 text-amber-500' : ''}`} />
              </button>

              {/* Tailor Resume Button */}
              <button
                type="button"
                onClick={openTailorModal}
                className="h-11 px-2.5 sm:px-3 rounded-xl border border-neutral-300 hover:border-neutral-900 bg-white text-neutral-800 text-xs font-bold flex items-center justify-center gap-1 shrink-0 active:scale-95 shadow-xs"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-700" />
                <span>Tailor</span>
              </button>

              {/* Request Insider Referral / Invite Insiders */}
              {effectiveInsiderCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = companyInsiders[0] || selectedJob.verifiedInsiders[0];
                    if (!target && isLoadingInsiders) {
                      toast.info(`Loading verified insiders from ${selectedJob.companyName}...`);
                      setActiveDetailTab('insiders');
                      return;
                    }
                    handleInitiateReferral(target);
                  }}
                  className="h-11 px-2.5 sm:px-3.5 rounded-xl bg-[#4FD1C5] hover:bg-[#3ebcb0] text-[#0A1B5C] text-xs font-semibold shadow-xs flex items-center justify-center gap-1 shrink-0 active:scale-95"
                >
                  {!isUserVerifiedOrAdmin ? (
                    <Lock className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  ) : (
                    <Users className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  )}
                  <span>Referral ({effectiveInsiderCount})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      window.location.href = '/login?returnTo=/jobs';
                    } else {
                      setIsInviteOpen(true);
                    }
                  }}
                  className="h-11 px-2.5 sm:px-3.5 rounded-xl border border-[#0A1B5C]/20 hover:bg-[#0A1B5C]/5 text-[#0A1B5C] text-xs font-semibold shadow-xs flex items-center justify-center gap-1 shrink-0 active:scale-95"
                >
                  <Send className="h-3.5 w-3.5 text-[#0A1B5C]" />
                  <span>Invite</span>
                </button>
              )}

              {/* Primary Apply CTA */}
              {selectedJob.isInternal ? (
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(true)}
                  className="flex-1 h-11 px-3 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all truncate"
                >
                  {appliedJobIds.includes(selectedJob.id) ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span className="truncate">Applied</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="h-4 w-4 text-white shrink-0" />
                      <span className="truncate">Apply on Vouchins</span>
                    </>
                  )}
                </button>
              ) : isValidJobUrl(selectedJobApplyUrl) ? (
                <a
                  href={selectedJobApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (!appliedJobIds.includes(selectedJob.id)) {
                      setAppliedJobIds((prev) => [...prev, selectedJob.id]);
                    }
                    toast.success(`Redirecting to ${selectedJob.companyName} careers portal...`);
                  }}
                  className="flex-1 h-11 px-3 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all truncate"
                >
                  <span className="truncate">Apply on Site</span>
                  <ExternalLink className="h-3.5 w-3.5 text-white shrink-0" />
                </a>
              ) : (
                <button
                  disabled
                  title="Direct requisition link is currently being verified"
                  className="flex-1 h-11 px-3 rounded-xl bg-gray-100 text-gray-400 text-xs font-medium cursor-not-allowed flex items-center justify-center gap-1.5 truncate shadow-sm"
                >
                  <span className="truncate">Direct Link Pending</span>
                </button>
              )}
            </div>
            </>
            )}
          </div>
        </main>

        {/* TAILOR RESUME MODAL */}
        <Dialog open={tailorModalOpen && Boolean(selectedJob)} onOpenChange={handleTailorModalOpenChange}>
          <DialogContent className="max-w-2xl w-[95vw] sm:w-full max-h-[90vh] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-neutral-900 flex items-center gap-2">
                <SlidersHorizontal className="h-5 w-5 text-[#0A1B5C]" />
                Tailor Resume for {selectedJob?.title || 'Selected Role'}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                Confirm the missing skills you already possess to add them to your Master Resume for {selectedJob?.companyName || 'Target Company'}.
              </DialogDescription>
            </DialogHeader>

            {selectedJob && (tailorSuccess ? (
              <div className="py-6 px-4 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-xs">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-neutral-900">
                    Keywords Added to Master Resume!
                  </h3>
                  <p className="text-xs text-neutral-600 mt-1 max-w-md mx-auto leading-relaxed">
                    {tailorSummary?.detailSyncPending
                      ? 'Skills saved to your Master Resume. Job scores will refresh shortly.'
                      : `Your Master Resume has been updated with the confirmed skills for ${selectedJob.title}.`}
                  </p>
                </div>

                <div className="p-3.5 bg-emerald-50 border border-emerald-200/80 rounded-2xl max-w-sm mx-auto flex items-center justify-between text-xs">
                  <span className="font-medium text-emerald-900">Master Resume Updated:</span>
                  <span className="font-bold text-emerald-700 text-sm">
                    {tailorSummary
                      ? tailorSummary.detailSyncPending
                        ? `${tailorSummary.addedSkills.length} Added`
                        : `${tailorSummary.matched} / ${tailorSummary.total} Skills Aligned`
                      : `${selectedJob.matchingSkills.length} / ${selectedJob.matchingSkills.length + selectedJob.missingSkills.length} Skills Aligned`}
                  </span>
                </div>

                {tailorSummary && tailorSummary.addedSkills.length > 0 && (
                  <div className="max-w-sm mx-auto text-left space-y-1.5">
                    <span className="text-[11px] font-semibold text-neutral-600 block">
                      Added to your Master Resume:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {tailorSummary.addedSkills.map((s, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-medium"
                        >
                          ✓ {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {tailorSummary && tailorSummary.unmatchedAfterSave.length > 0 && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 max-w-sm mx-auto text-left">
                    Added to your resume, though not matched to this job&apos;s wording:{' '}
                    {tailorSummary.unmatchedAfterSave.join(', ')}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadTailoredResume}
                    disabled={isDownloadingTailoredPdf}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-[#4FD1C5]" />
                    <span>{isDownloadingTailoredPdf ? 'Generating PDF...' : 'Download Updated Resume'}</span>
                  </button>
                  <Link
                    href={`/jobs/resume/studio${masterResumeId ? `?id=${masterResumeId}` : ''}`}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <span>Review in Tailor Studio</span>
                    <ExternalLink className="h-3.5 w-3.5 text-neutral-500" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTailorModalOpenChange(false)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-4 py-3">
                  <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs space-y-2.5">
                    <span className="font-semibold text-neutral-700 block">Already Matched Skills</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedJob.matchingSkills.map((s, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-medium">
                          ✓ {s}
                        </span>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-neutral-200/80 space-y-2">
                      <span className="font-semibold text-neutral-800 block">
                        I confirm I have these selected skills (max 20):
                      </span>
                      {selectedJob.missingSkills.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {selectedJob.missingSkills.map((s, idx) => {
                            const isChecked = selectedSkillsToAdd.includes(s);
                            const atLimit = !isChecked && selectedSkillsToAdd.length >= 20;
                            return (
                              <label
                                key={idx}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-[#0A1B5C]/10 border-[#0A1B5C] text-[#0A1B5C]'
                                    : atLimit
                                      ? 'bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed'
                                      : 'bg-white border-neutral-300 text-neutral-700 hover:border-[#0A1B5C]/50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={atLimit}
                                  onChange={() => {
                                    setSelectedSkillsToAdd((prev) =>
                                      prev.includes(s)
                                        ? prev.filter((item) => item !== s)
                                        : prev.length >= 20
                                          ? prev
                                          : [...prev, s]
                                    );
                                  }}
                                  className="h-3.5 w-3.5 accent-[#0A1B5C] rounded"
                                />
                                <span>{s}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-emerald-700 font-medium">
                          All target keywords for this role are already in your Master Resume.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-100 text-xs text-neutral-600 flex items-center justify-between">
                    <span>Job Keyword Coverage:</span>
                    <span className="font-bold text-emerald-700 text-sm">
                      {(() => {
                        const matched = selectedJob.matchingSkills.length;
                        const total = matched + selectedJob.missingSkills.length;
                        const nextMatched = matched + selectedSkillsToAdd.length;
                        return total > 0
                          ? `${matched}/${total} ➔ ${nextMatched}/${total} skills`
                          : 'All target skills matched';
                      })()}
                    </span>
                  </div>

                  {selectedJob.missingSkills.length > 0 && selectedSkillsToAdd.length === 0 && (
                    <p className="text-[11px] text-neutral-500">
                      Select at least one skill you have to enable applying.
                    </p>
                  )}
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2 border-t border-neutral-100">
                  <Link
                    href={`/jobs/resume/studio${masterResumeId ? `?id=${masterResumeId}` : ''}`}
                    className="text-xs font-semibold text-[#0A1B5C] hover:underline flex items-center gap-1 self-start sm:self-center"
                  >
                    <span>Or customize manually in Tailor Studio</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => handleTailorModalOpenChange(false)}
                      className="px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyMissingKeywords}
                      disabled={
                        isTailoring ||
                        selectedJob.missingSkills.length === 0 ||
                        selectedSkillsToAdd.length === 0
                      }
                      className="px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 disabled:opacity-50"
                    >
                      {isTailoring ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#4FD1C5]" />
                          <span>Adding Skills...</span>
                        </>
                      ) : (
                        <>
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#4FD1C5]" />
                          <span>
                            Add {selectedSkillsToAdd.length}{' '}
                            {selectedSkillsToAdd.length === 1 ? 'skill' : 'skills'} to Master Resume
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </>
            ))}
          </DialogContent>
        </Dialog>

        {/* REQUEST REFERRAL MODAL */}
        <Dialog open={referralModalOpen && Boolean(selectedJob)} onOpenChange={setReferralModalOpen}>
          <DialogContent className="max-w-lg w-[95vw] sm:w-full max-h-[90vh] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-neutral-900 flex items-center gap-2">
                <Users className="h-5 w-5 text-[#0A1B5C]" />
                Request Corporate Referral
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                Connect directly with verified employees at {selectedJob?.companyName || 'Target Company'}.
              </DialogDescription>
            </DialogHeader>

            {selectedInsider && (
              <div className="space-y-4 py-2">
                <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0A1B5C] text-white font-bold flex items-center justify-center text-sm">
                    {selectedInsider.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold text-xs text-neutral-900 flex items-center gap-1">
                      {selectedInsider.name}
                      <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded-md">
                        @{selectedInsider.domain}
                      </span>
                    </div>
                    <span className="text-[11px] text-neutral-500">{selectedInsider.role}</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700 block mb-1.5">
                    Introduction Note & Match Highlights:
                  </label>
                  <textarea
                    rows={4}
                    value={referralNote}
                    onChange={(e) => setReferralNote(e.target.value)}
                    placeholder="Briefly introduce yourself and highlight why you match this role..."
                    className="w-full p-3 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#0A1B5C]/20"
                  />
                </div>

                {/* Job Requisition ID & Candidate Resume Attachment Details */}
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80 flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-neutral-600">Job ID / Requisition:</span>
                    <span className="font-mono font-bold text-neutral-900 bg-neutral-200/60 px-2 py-0.5 rounded text-[11px]">
                      {selectedJob?.id}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-neutral-200/60">
                    <span className="font-semibold text-neutral-600">Attached Candidate Profile:</span>
                    <span className="text-[#0A1B5C] font-bold flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-[#4FD1C5]" />
                      Verified Master Resume
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-800 font-semibold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Verified corporate email guarantees direct routing to internal employee inbox.</span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setReferralModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                onClick={handleSendReferralRequest}
                disabled={isSendingReferral}
                className="px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                {isSendingReferral ? (
                  <span>Sending...</span>
                ) : (
                  <>
                    <span>Send Referral Request</span>
                    <Send className="h-3.5 w-3.5 text-white" />
                  </>
                )}
              </button>
            </div>
          </DialogContent>
        </Dialog>

        {/* CORPORATE VERIFICATION REQUIRED MODAL */}
        <Dialog open={verificationModalOpen} onOpenChange={setVerificationModalOpen}>
          <DialogContent className="max-w-md w-[95vw] sm:w-full bg-white rounded-3xl p-6 shadow-xl">
            <DialogHeader className="text-center sm:text-left">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mb-3">
                <Lock className="h-6 w-6 text-amber-600" />
              </div>
              <DialogTitle className="text-xl font-bold text-neutral-900">
                Corporate Verification Required
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500 mt-1">
                Connecting with verified insiders at <strong className="text-neutral-800">{selectedJob?.companyName || 'this company'}</strong> requires an active verified corporate account.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs text-neutral-600">
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-neutral-900 block">Protecting Insider Privacy</span>
                  <span>Employees at {selectedJob?.companyName || 'this company'} only receive outreach from verified professionals in the Vouchins network.</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200">
                {/* <Zap className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" /> */}
                <div>
                  <span className="font-semibold text-neutral-900 block">4x Referral Callback Rate</span>
                  <span>Verified employee referrals bypass external ATS filters and land directly in internal HR priority queues.</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setVerificationModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              {user ? (
                <Link
                  href="/verify-email"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm text-center flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <span>Verify Work Email</span>
                  <ArrowRight className="h-3.5 w-3.5 text-white" />
                </Link>
              ) : (
                <Link
                  href="/login?returnTo=%2Fjobs"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm text-center flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <span>Sign In to Verify</span>
                  <ArrowRight className="h-3.5 w-3.5 text-white" />
                </Link>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* APPLY ON VOUCHINS MODAL (FOR INTERNAL RECRUITER POSTINGS) */}
        <Dialog open={isApplyModalOpen && Boolean(selectedJob)} onOpenChange={setIsApplyModalOpen}>
          <DialogContent className="max-w-xl w-[95vw] sm:w-full max-h-[90vh] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-neutral-900 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#0A1B5C]" />
                Apply on Vouchins
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                Direct application to <strong className="text-neutral-800">{selectedJob?.companyName || 'Company'}</strong> for <strong className="text-neutral-800">{selectedJob?.title || 'Selected Role'}</strong>. The hiring team reviews your verified profile and candidate materials directly on Vouchins.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleInternalApply} className="space-y-4 py-3">
              <div className="p-3.5 rounded-2xl bg-[#0A1B5C]/5 border border-[#0A1B5C]/15 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-[#0A1B5C] uppercase tracking-wider block">
                    Verified Candidate Fast-Track
                  </span>
                  <span className="text-xs text-neutral-600 font-medium">
                    Your application is prioritized directly in the {selectedJob?.companyName || 'recruiter'} dashboard.
                  </span>
                </div>
                <ShieldCheck className="h-6 w-6 text-emerald-600 shrink-0 ml-3" />
              </div>

              {/* Resume Selection UI */}
              <div>
                <label className="text-xs font-bold text-neutral-800 block mb-2">
                  Select Resume for Application <span className="text-red-500">*</span>
                </label>

                {isLoadingResumes ? (
                  <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-center gap-2 text-xs text-neutral-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0A1B5C]" />
                    <span>Loading your saved resumes...</span>
                  </div>
                ) : userResumes.length > 0 && !isCustomResumeUrl ? (
                  <div className="space-y-2">
                    {userResumes.map((resume) => {
                      const isSelected = selectedResumeId === resume.id;
                      const score = resume.evaluation?.overallScore;
                      return (
                        <div
                          key={resume.id}
                          onClick={() => {
                            setSelectedResumeId(resume.id);
                            setApplyResumeUrl(`${window.location.origin}/jobs/resume?id=${resume.id}`);
                          }}
                          className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${isSelected
                            ? 'border-[#0A1B5C] bg-[#0A1B5C]/5 ring-2 ring-[#0A1B5C]/10'
                            : 'border-neutral-200 hover:border-neutral-300 bg-white'
                            }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'border-[#0A1B5C] bg-[#0A1B5C]' : 'border-neutral-300'
                                }`}
                            >
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-neutral-900 truncate block">
                                {resume.name}
                              </span>
                              <span className="text-[10px] text-neutral-500 truncate block">
                                {resume.targetJobTitle} · {resume.lastModified}
                              </span>
                            </div>
                          </div>

                          {typeof score === 'number' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                              {score}/100 ATS Score
                            </span>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setIsCustomResumeUrl(true)}
                      className="text-[11px] font-semibold text-[#0A1B5C] hover:underline pt-1 block"
                    >
                      Or enter external resume URL (Google Drive / PDF / Doc)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userResumes.length === 0 && (
                      <div className="p-3.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 flex flex-col items-center text-center gap-2">
                        <FileText className="h-6 w-6 text-neutral-400" />
                        <div>
                          <p className="text-xs font-semibold text-neutral-800">
                            No saved resumes found on Vouchins
                          </p>
                          <p className="text-[11px] text-neutral-500">
                            Upload or build your resume in Resume Studio for 1-click verified applications.
                          </p>
                        </div>
                        <Link
                          href="/jobs/resume"
                          className="px-3.5 py-1.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Upload in Resume Studio</span>
                        </Link>
                      </div>
                    )}

                    <div>
                      <input
                        type="url"
                        required
                        placeholder="https://drive.google.com/... or your online resume URL"
                        value={applyResumeUrl}
                        onChange={(e) => setApplyResumeUrl(e.target.value)}
                        className="w-full p-3 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#0A1B5C]/20"
                      />
                      <p className="text-[11px] text-neutral-500 mt-1">
                        Paste a publicly viewable Google Drive, Dropbox, or PDF link.
                      </p>
                    </div>

                    {userResumes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomResumeUrl(false);
                          if (userResumes.length > 0) {
                            setSelectedResumeId(userResumes[0].id);
                            setApplyResumeUrl(`${window.location.origin}/jobs/resume?id=${userResumes[0].id}`);
                          }
                        }}
                        className="text-[11px] font-semibold text-[#0A1B5C] hover:underline block"
                      >
                        ← Back to saved resumes
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-neutral-800 block mb-1.5">
                  Cover Letter or Note to Recruiter (Optional)
                </label>
                <textarea
                  rows={4}
                  placeholder={selectedJob ? `Hi ${selectedJob.companyName} Recruiting Team, I am excited to apply for the ${selectedJob.title} position...` : 'Hi Recruiting Team, I am excited to apply for this position...'}
                  value={applyCoverLetter}
                  onChange={(e) => setApplyCoverLetter(e.target.value)}
                  className="w-full p-3 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#0A1B5C]/20"
                />
              </div>

              {user && !user.is_verified && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>
                    Note: Your profile is currently unverified. Only verified members can apply to recruiter postings.
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingApplication}
                  className="px-5 py-2.5 rounded-xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmittingApplication ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 text-white animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Application</span>
                      <Send className="h-3.5 w-3.5 text-white" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {isInviteOpen && user && (
          <InviteDialog
            isOpen={isInviteOpen}
            onClose={() => setIsInviteOpen(false)}
            userId={user.id}
          />
        )}
      </div>
    </div>
  );
}
