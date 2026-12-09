/**
 * @jest-environment node
 */

import {
  buildCandidateProfile,
  extractJobEnrichment,
  extractJobYoERange,
  rankMatchedJobs,
  scoreJobV2,
} from '@/lib/jobs/matching-v2';
/**
 * @jest-environment node
 */

import { createDefaultResumeDocument } from '@/lib/jobs/types';

describe('Job Matching v2 Engine', () => {
  it('extracts YoE ranges from job titles and descriptions accurately', () => {
    expect(extractJobYoERange('Senior Software Engineer', '5-8 years of experience')).toEqual({
      minYoe: 5,
      maxYoe: 8,
    });
    expect(extractJobYoERange('Staff Backend Engineer', 'Requires 7+ years building distributed systems')).toEqual({
      minYoe: 7,
      maxYoe: 11,
    });
    expect(extractJobYoERange('Junior Frontend Developer', '')).toEqual({
      minYoe: 0,
      maxYoe: 2,
    });
  });

  it('normalizes canonical lowercase skills for GIN overlap and down-weights generic skills', () => {
    const base = createDefaultResumeDocument();
    base.contact.location = 'Hyderabad';
    base.skills = [
      { category: 'Core', items: ['ReactJS', 'Java 8', 'TypeScript', 'SQL', 'REST APIs'] },
    ];
    base.experience = [
      {
        id: 'e1',
        company: 'Oracle',
        roleTitle: 'Senior Software Engineer',
        startDate: 'Mar 2018',
        endDate: 'Present',
        isCurrent: true,
        bullets: ['Built React and Java microservices.'],
      },
    ];

    const profile = buildCandidateProfile(base);
    expect(profile.canonicalSkills).toEqual(
      expect.arrayContaining(['react', 'java', 'typescript', 'sql'])
    );
    expect(profile.primaryStack).not.toContain('sql');
    expect(profile.totalYoe).toBeGreaterThanOrEqual(7);

    const reactJavaJob = {
      id: 'j1',
      title: 'Senior Fullstack Engineer (React + Java)',
      location: 'Hyderabad, India',
      requirements: 'React, Java, TypeScript, 5-9 years experience',
    };

    const aimlJob = {
      id: 'j2',
      title: 'AI/ML Engineer (PyTorch, LLMs)',
      location: 'Hyderabad, India',
      requirements: 'Python, PyTorch, TensorFlow, SQL, REST APIs, 5+ years experience',
    };

    const reactScore = scoreJobV2(profile, reactJavaJob);
    const aimlScore = scoreJobV2(profile, aimlJob);

    expect(reactScore.matchScore).toBeGreaterThanOrEqual(84);
    expect(reactScore.isRecommended).toBe(true);
    expect(reactScore.yoeFit).toBe('exact');

    expect(aimlScore.matchScore).toBeLessThan(74);
    expect(aimlScore.isRecommended).toBe(false);
    expect(aimlScore.gatesTriggered).toContain('missing_primary_stack');
  });

  it('triggers YoE mismatch gate when candidate is 4+ years under required minimum', () => {
    const base = createDefaultResumeDocument();
    base.contact.location = 'Bengaluru';
    base.skills = [{ category: 'Core', items: ['React', 'TypeScript'] }];
    base.experience = [
      {
        id: 'e1',
        company: 'Startup',
        roleTitle: 'Frontend Developer',
        startDate: 'Jan 2024',
        endDate: 'Present',
        isCurrent: true,
        bullets: ['Built React components.'],
      },
    ];

    const juniorProfile = buildCandidateProfile(base);
    const staffJob = {
      id: 'j-staff',
      title: 'Staff Frontend Architect',
      location: 'Bengaluru, India',
      requirements: 'React, TypeScript, 8+ years experience',
    };

    const res = scoreJobV2(juniorProfile, staffJob);
    expect(res.yoeFit).toBe('mismatch');
    expect(res.gatesTriggered).toContain('yoe_mismatch');
    expect(res.isRecommended).toBe(false);
    expect(res.matchScore).toBeLessThan(74);
  });

  it('ranks best-matched jobs ahead of newer mismatched jobs (rank-before-paginate)', () => {
    const olderStrong = {
      id: 'old-strong',
      match_score: 92,
      band: 'strong' as const,
      created_at: new Date(Date.now() - 15 * 86400_000).toISOString(),
    };
    const newerWeak = {
      id: 'new-weak',
      match_score: 64,
      band: 'stretch' as const,
      created_at: new Date().toISOString(),
    };

    const ranked = rankMatchedJobs([newerWeak, olderStrong]);
    expect(ranked[0].id).toBe('old-strong');
  });

  it('extracts lowercase requiredSkills for job enrichment', () => {
    const enrichment = extractJobEnrichment({
      title: 'Senior Node.js & ReactJS Developer',
      location: 'Hyderabad (Hybrid)',
      requirements: 'NodeJS, React, PostgreSQL, 4-7 years experience',
    });
    expect(enrichment.requiredSkills).toEqual(
      expect.arrayContaining(['node.js', 'react', 'postgresql'])
    );
    expect(enrichment.minYoe).toBe(4);
    expect(enrichment.maxYoe).toBe(7);
    expect(enrichment.workMode).toBe('Hybrid');
  });

  it('matches QA/Tester with city normalization and typo tolerance while gating Marketing/HR', () => {
    const base = createDefaultResumeDocument();
    base.contact.location = 'Virugambakkam, Chennai, India';
    base.skills = [
      { category: 'QA', items: ['Manual Testing', 'Automation Testing', 'Tosca', 'Regression Testing', 'UAT'] },
    ];
    base.experience = [
      {
        id: '1',
        roleTitle: 'Seni0r Tester',
        company: 'LTI Mindtree',
        startDate: '2017-01',
        endDate: 'Present',
        isCurrent: true,
        location: 'Chennai',
        bullets: ['Led regression testing and Tosca automation'],
      },
    ];

    const profile = buildCandidateProfile(base);
    expect(profile.roleDomain).toBe('qa_sdet');
    expect(profile.homeCity).toBe('Chennai');
    expect(profile.seniorityBand).toBe('Senior');

    const qaJob = scoreJobV2(profile, {
      id: 'qa-1',
      title: 'Senior Test Engineer',
      location: 'Chennai, Tamil Nadu, India',
      requirements: 'Manual Testing, Automation Testing, Regression Testing, 5-10 years experience',
    });
    const marketingJob = scoreJobV2(profile, {
      id: 'mkt-1',
      title: 'Performance Marketing Lead',
      location: 'Chennai, Tamil Nadu, India',
      requirements: 'Meta Ads, Google Ads, ROAS, 5+ years experience',
    });

    expect(qaJob.isRecommended).toBe(true);
    expect(qaJob.matchScore).toBeGreaterThanOrEqual(84);
    expect(marketingJob.isRecommended).toBe(false);
    expect(marketingJob.gatesTriggered).toContain('domain_mismatch');
    expect(marketingJob.gatesTriggered).toContain('missing_primary_stack');
  });

  it('dynamically matches non-hardcoded skills in non-engineering roles', () => {
    const base = createDefaultResumeDocument();
    base.contact.location = 'Hyderabad, Telangana, India';
    base.skills = [{ category: 'Growth', items: ['Meta Ads', 'Google Ads', 'ROAS', 'Attribution'] }];
    base.experience = [
      {
        id: '1',
        roleTitle: 'Performance Marketing Manager',
        company: 'Acme',
        startDate: '2020-01',
        endDate: 'Present',
        isCurrent: true,
        location: 'Hyderabad',
        bullets: ['Scaled Meta Ads and Google Ads campaigns'],
      },
    ];

    const profile = buildCandidateProfile(base);
    expect(profile.roleDomain).toBe('marketing');

    const mktMatch = scoreJobV2(profile, {
      id: 'mkt-2',
      title: 'Performance Marketing Lead',
      location: 'Hyderabad · Onsite',
      requirements: 'Meta Ads, Google Ads, ROAS, 4-8 years experience',
    });

    expect(mktMatch.isRecommended).toBe(true);
    expect(mktMatch.matchScore).toBeGreaterThanOrEqual(80);
    expect(mktMatch.matchingSkills.map((s) => s.toLowerCase())).toEqual(
      expect.arrayContaining(['meta ads', 'google ads', 'roas'])
    );
  });
});
