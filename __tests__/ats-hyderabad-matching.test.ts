/**
 * @jest-environment node
 */

jest.mock('@/lib/jobs/auth-guard', () => ({
  verifyJobsAccess: jest.fn().mockResolvedValue({ allowed: false, userId: null }),
}));

jest.mock('@/lib/supabase/admin', () => {
  const now = Date.now();
  const companies = ['Oracle', 'Microsoft', 'ServiceNow', 'Salesforce', 'Uber', 'Adobe', 'Qualcomm', 'Atlassian', 'Stripe', 'Google'];
  const mockJobs = companies.map((company, idx) => ({
    id: `hyd-job-${idx + 1}`,
    title: idx % 2 === 0 ? 'Senior Java Backend Engineer' : 'Staff Software Engineer (Spring Boot)',
    company_name: company,
    company_logo: '',
    location: idx < 8 ? 'Hyderabad, India (Hybrid)' : 'Hyderabad, India',
    job_type: 'Full-time',
    experience_level: 'Senior',
    category: 'Engineering',
    salary_range: '₹35L - ₹55L',
    description: 'Build distributed Java, Spring Boot, MySQL, SQL, REST APIs, and Python microservices in Hyderabad.',
    requirements: 'Java, Spring Boot, Hibernate, JDBC, MySQL, SQL, REST APIs, Python, Data Structures, DBMS',
    external_apply_url: `https://${company.toLowerCase()}.com/careers/job-${idx + 1}`,
    ai_extracted_metadata: null,
    created_at: new Date(now - idx * 3600 * 1000).toISOString(),
  }));

  const createBuilder = (table: string) => {
    let orFilter = '';
    const builder: any = {
      select: () => builder,
      eq: () => builder,
      neq: () => builder,
      not: () => builder,
      gte: () => builder,
      ilike: () => builder,
      or: (clause: string) => {
        orFilter = clause;
        return builder;
      },
      order: () => builder,
      range: () => builder,
      limit: () => builder,
      maybeSingle: async () => ({ data: null, error: null }),
      then: (resolve: any) => {
        if (table === 'jobs') {
          const rows = orFilter.includes('hybrid')
            ? mockJobs.filter((j) => j.location.toLowerCase().includes('hybrid'))
            : mockJobs;
          return Promise.resolve({ data: rows, error: null, count: rows.length }).then(resolve);
        }
        return Promise.resolve({ data: [], error: null, count: 0 }).then(resolve);
      },
    };
    return builder;
  };

  return {
    supabaseAdmin: {
      from: (table: string) => createBuilder(table),
    },
  };
});

import { GET } from '@/app/api/jobs/route';
import { clearAtsBoardCache } from '@/lib/jobs/ats-client';

jest.setTimeout(15000);

describe('Hyderabad Location & Resume Tech Stack Job Matching', () => {
  beforeEach(() => {
    clearAtsBoardCache();
  });

  it('GET /api/jobs returns matching jobs in Hyderabad for Java / Spring Boot candidate', async () => {
    const candidateSkills = [
      'Python',
      'SQL',
      'Data Structures',
      'DBMS',
      'MySQL',
      'Spring Boot',
      'Hibernate',
      'JDBC',
      'REST APIs',
      'Java',
    ].join(',');

    const req = new Request(
      `http://localhost:3000/api/jobs?limit=50&location=Hyderabad&skills=${encodeURIComponent(
        candidateSkills
      )}&sort=relevance`
    );

    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.jobs.length).toBeGreaterThanOrEqual(8);

    // Top job should match Hyderabad
    const topJob = data.jobs[0];
    expect(topJob.location.toLowerCase()).toContain('hyderabad');
    expect(topJob.match_score).toBeGreaterThanOrEqual(90);
    expect(topJob.matching_skills.length).toBeGreaterThanOrEqual(1);
    expect(topJob.external_apply_url).toBeTruthy();

    // Verify company names are real premier employers, never placeholder
    const topCompanies = data.jobs.slice(0, 8).map((j: any) => j.company_name);
    expect(topCompanies).not.toContain('Vouchins');
    expect(topCompanies.length).toBeGreaterThanOrEqual(1);
  });

  it('honors workplace filter (hybrid vs remote) in Hyderabad', async () => {
    const candidateSkills = 'Java,Spring Boot,MySQL,SQL';
    const req = new Request(
      `http://localhost:3000/api/jobs?limit=50&location=Hyderabad&work_mode=hybrid&skills=${encodeURIComponent(
        candidateSkills
      )}`
    );

    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    // All returned jobs should match hybrid work mode
    for (const job of data.jobs) {
      expect(job.workplace_type.toLowerCase()).toBe('hybrid');
    }
  });

  it('returns all location jobs for users without a resume without dummy skills filtering', async () => {
    // When a user has no resume and provides no skills, GET /api/jobs should return all jobs for Hyderabad
    // with server-side pagination, exact count, without restricting to dummy TS/React skills
    const req = new Request('http://localhost:3000/api/jobs?page=1&limit=50&location=Hyderabad');
    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.page).toBe(1);
    expect(data.limit).toBe(50);
    expect(typeof data.totalCount).toBe('number');
    expect(data.totalCount).toBeGreaterThanOrEqual(8);
    expect(data.candidateProfile.hasMasterResume).toBe(false);
    expect(data.candidateProfile.resolvedSkills).toEqual([]);
    expect(data.candidateProfile.resolvedLocation).toBe('Hyderabad');

    // All jobs in the current page should be in Hyderabad (or remote)
    expect(data.jobs.length).toBeGreaterThanOrEqual(8);
    for (const job of data.jobs) {
      const loc = job.location.toLowerCase();
      const isHyd = loc.includes('hyderabad') || loc.includes('remote') || loc.includes('anywhere');
      expect(isHyd).toBe(true);
    }

    // Honest match explanation indicates city match
    const hydJob = data.jobs.find((j: any) => j.location.toLowerCase().includes('hyderabad'));
    expect(hydJob).toBeDefined();
    expect(hydJob.why_you_match).toContain('Hyderabad');
  });
});
