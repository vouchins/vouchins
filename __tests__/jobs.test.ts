/**
 * @jest-environment node
 */

jest.mock('@/lib/jobs/auth-guard', () => {
  const actual = jest.requireActual('@/lib/jobs/auth-guard');
  return {
    ...actual,
    checkIsUserPro: jest.fn((userId: string) => Promise.resolve(userId.includes('pro'))),
  };
});

jest.mock('@/lib/supabase/admin', () => {
  const createQueryBuilder = () => {
    const builder: any = {
      select: jest.fn(() => builder),
      eq: jest.fn(() => builder),
      neq: jest.fn(() => builder),
      in: jest.fn(() => builder),
      gt: jest.fn(() => builder),
      gte: jest.fn(() => builder),
      order: jest.fn(() => builder),
      limit: jest.fn(() => builder),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
      insert: jest.fn().mockResolvedValue({ data: null, error: null }),
      update: jest.fn().mockResolvedValue({ data: null, error: null }),
      delete: jest.fn().mockResolvedValue({ data: null, error: null }),
      then: (resolve: any) => Promise.resolve({ data: [], error: null, count: 0 }).then(resolve),
    };
    return builder;
  };

  return {
    supabaseAdmin: {
      from: jest.fn(() => createQueryBuilder()),
    },
  };
});

import {
  ResumeDocument,
  ResumeDocumentSchema,
  ResumeEvaluationSchema,
  JobMatchVectorsSchema,
  createDefaultResumeDocument,
} from '@/lib/jobs/types';
import {
  evaluateResumeHeuristically,
  parseRawTextToDocument,
  sanitizeBulletText,
} from '@/lib/jobs/xyz-evaluator';
import {
  computeContentHash,
  checkAILlmRateLimit,
  checkAICostGuard,
  resetAIRateLimit,
} from '@/lib/jobs/cost-guard';
import { evaluateResumeAI } from '@/lib/jobs/ai-client';
import { matchJobsForProfile } from '@/lib/jobs/job-matcher';
import {
  SAMPLE_STAFF_RESUME,
  SAMPLE_STAFF_EVALUATION,
} from '@/components/jobs/sample-resumes';

describe('Jobs: Resume Intelligence & Interactive Editor', () => {
  describe('Canonical Schemas & Types', () => {
    it('should validate sample staff resume document schema successfully', () => {
      const parsed = ResumeDocumentSchema.safeParse(SAMPLE_STAFF_RESUME);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.contact.fullName).toBe('John Doe');
        expect(parsed.data.experience.length).toBeGreaterThan(0);
        expect(parsed.data.skills.length).toBeGreaterThan(0);
      }
    });

    it('should validate sample evaluation schema successfully', () => {
      const parsed = ResumeEvaluationSchema.safeParse(SAMPLE_STAFF_EVALUATION);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.overallScore).toBe(84);
        expect(parsed.data.pillarScores.impact).toBe(78);
        expect(parsed.data.pillarScores.relevance).toBe(91);
        expect(parsed.data.suggestions.length).toBeGreaterThan(0);
      }
    });

    it('should reject invalid document schema with missing full name', () => {
      const invalidDoc = {
        ...SAMPLE_STAFF_RESUME,
        contact: {
          ...SAMPLE_STAFF_RESUME.contact,
          fullName: '',
        },
      };
      const parsed = ResumeDocumentSchema.safeParse(invalidDoc);
      expect(parsed.success).toBe(false);
    });

    it('should construct valid default resume document', () => {
      const defaultDoc = createDefaultResumeDocument({
        contact: {
          fullName: 'Test Candidate',
          email: 'test@example.com',
          phone: '',
          location: '',
          linkedinUrl: '',
          githubUrl: '',
          portfolioUrl: '',
        },
      });
      const parsed = ResumeDocumentSchema.safeParse(defaultDoc);
      expect(parsed.success).toBe(true);
      expect(defaultDoc.contact.fullName).toBe('Test Candidate');
    });
  });

  describe('Google XYZ Evaluator & Heuristic Engine', () => {
    it('should detect weak passive verbs and generate Google XYZ rewrite suggestions', () => {
      const docWithWeakVerb = {
        ...SAMPLE_STAFF_RESUME,
        experience: [
          {
            id: 'exp-test',
            company: 'Test Corp',
            roleTitle: 'Software Engineer',
            startDate: '2022',
            endDate: 'Present',
            isCurrent: true,
            bullets: [
              'Worked on backend APIs and database queries.',
              'Responsible for maintaining customer analytics pipeline.',
            ],
          },
        ],
      };

      const evaluation = evaluateResumeHeuristically(docWithWeakVerb);
      expect(evaluation.overallScore).toBeGreaterThanOrEqual(0);
      expect(evaluation.overallScore).toBeLessThanOrEqual(100);
      expect(evaluation.suggestions.length).toBeGreaterThanOrEqual(2);

      const firstSuggestion = evaluation.suggestions[0];
      expect(firstSuggestion.pillar).toBe('impact');
      expect(firstSuggestion.roleIndex).toBe(0);
      expect(firstSuggestion.bulletIndex).toBe(0);
      // Verify rewrite contains quantifiable metric / Google XYZ structure
      expect(firstSuggestion.suggestedRewrite).toMatch(/latency|requests|efficiency|throughput/i);
    });

    it('should increase readiness and impact scores when Google XYZ rewrites are applied', () => {
      const initialDoc = {
        ...SAMPLE_STAFF_RESUME,
        experience: [
          {
            id: 'exp-test',
            company: 'Test Corp',
            roleTitle: 'Software Engineer',
            startDate: '2022',
            endDate: 'Present',
            isCurrent: true,
            bullets: [
              'Worked on backend APIs and database queries.',
              'Responsible for maintaining customer analytics pipeline.',
              'Helped with bug fixes and code refactoring.',
            ],
          },
        ],
      };

      const initialEval = evaluateResumeHeuristically(initialDoc);

      // Apply first suggestion rewrite
      const updatedDoc = {
        ...initialDoc,
        experience: [
          {
            ...initialDoc.experience[0],
            bullets: [
              initialEval.suggestions[0].suggestedRewrite,
              initialDoc.experience[0].bullets[1],
              initialDoc.experience[0].bullets[2],
            ],
          },
        ],
      };

      const updatedEval = evaluateResumeHeuristically(updatedDoc);

      // Verify that impact score and overall readiness score increase
      expect(updatedEval.pillarScores.impact).toBeGreaterThan(initialEval.pillarScores.impact);
      expect(updatedEval.overallScore).toBeGreaterThanOrEqual(initialEval.overallScore);
    });

    it('should maintain or increase score when re-analyzing an already improved resume state', async () => {
      const initialDoc: ResumeDocument = {
        ...createDefaultResumeDocument(),
        contact: {
          fullName: 'Alex Rivera',
          email: 'alex@example.com',
          phone: '123',
          location: 'NYC',
          linkedinUrl: '',
          githubUrl: '',
          portfolioUrl: '',
        },
        summary: 'Software engineer building web apps with React and Node.js.',
        skills: [
          { category: 'Frontend', items: ['React', 'TypeScript', 'Next.js'] },
          { category: 'Backend', items: ['Node.js', 'PostgreSQL', 'Redis'] },
        ],
        experience: [
          {
            id: 'exp-1',
            company: 'Acme Inc',
            roleTitle: 'Software Engineer',
            startDate: '2021',
            endDate: 'Present',
            isCurrent: true,
            bullets: [
              'Worked on customer dashboard to improve user experience.',
              'Assisted with database query optimization.',
              'Responsible for fixing bugs in the frontend application.',
            ],
          },
        ],
      };

      const initialEval = evaluateResumeHeuristically(initialDoc);

      // Apply first two suggestions
      const improvedDoc: ResumeDocument = {
        ...initialDoc,
        experience: [
          {
            ...initialDoc.experience[0],
            bullets: [
              initialEval.suggestions[0].suggestedRewrite,
              initialEval.suggestions[1].suggestedRewrite,
              initialDoc.experience[0].bullets[2],
            ],
          },
        ],
      };

      const improvedHeuristic = evaluateResumeHeuristically(improvedDoc);
      expect(improvedHeuristic.overallScore).toBeGreaterThan(initialEval.overallScore);

      // Re-analyze the improved resume
      const reanalyzed = await evaluateResumeAI({
        userId: 'test-user-reanalyze',
        rawText: JSON.stringify(improvedDoc),
        existingDoc: improvedDoc,
        baselineScore: improvedHeuristic.overallScore,
        previousSuggestions: initialEval.suggestions,
        forceHeuristic: true,
      });

      // The re-analyzed score must not regress below the improved score
      expect(reanalyzed.evaluation.overallScore).toBeGreaterThanOrEqual(improvedHeuristic.overallScore);
      // Previously applied suggestions must remain marked as applied
      const appliedCount = reanalyzed.evaluation.suggestions.filter((s) => s.applied).length;
      expect(appliedCount).toBeGreaterThanOrEqual(2);
    });

    it('should parse raw plaintext resume into structured document schema', () => {
      const sampleRawText = `
Jane Doe
jane.doe@example.com | (555) 123-4567 | San Francisco, CA | linkedin.com/in/janedoe

Professional Summary
Senior Software Engineer with 7 years of experience building distributed systems and high-throughput web APIs.

Technical Skills
Languages: TypeScript, Go, Python, SQL
Frameworks: React, Next.js, Node.js
Databases: PostgreSQL, Redis, DynamoDB

Experience
Acme Cloud Tech
Lead Software Engineer
2021 - Present
- Architected microservices handling 2M requests daily with 99.99% availability.
- Reduced p99 database query latency by 45% using Redis caching layers.
- Spearheaded team migration to TypeScript and Next.js.

Education
University of California, Berkeley
Bachelor of Science in Computer Science
2017
      `.trim();

      const doc = parseRawTextToDocument(sampleRawText);
      expect(doc.contact.fullName).toBe('Jane Doe');
      expect(doc.contact.email).toBe('jane.doe@example.com');
      expect(doc.experience.length).toBeGreaterThan(0);
      expect(doc.skills.length).toBeGreaterThan(0);
    });

    it('should parse complex multi-role ATS resume without hardcoded placeholders or fake companies', () => {
      const shaikResumeRaw = `
SHAIK TAHER
Project Lead
 91 8801418257 shaikt30@gmail.com linkedin.com/in/john-doe Hyderabad, India
SUMMARY
Senior Software Engineer with 8 years of experience building enterprise-grade web applications in Agile environments. Specialized in React, JavaScript, and Java for developing scalable UI frameworks, reusable components, and robust API integrations.
EXPERIENCE
Project Lead
Oracle
04/2021 - Present Hyderabad, India
Oracle CX Commerce is a comprehensive platform for both B2C and B2B businesses by connecting customer, sales, and back-office data.
Developed Oracle Commerce's next-generation storefront framework with support for server-side rendering, SEO optimization, and configurable widgets using JavaScript, React, and Node.js.
Built and maintained scalable features for both cloud and on-premise commerce applications, ensuring seamless functionality across deployment environments.
Software Engineer
Qvantel
06/2019 - 03/2021 Hyderabad, India
Developed enterprise-grade web apps for telecom clients using React, Redux, and TypeScript, integrating POS and billing systems.
System Engineer
TCS
08/2016 - 06/2019 Hyderabad, India
Developed a wallet feature and gold renewal product for ICICI Bank's iMobile Application using Cordova, AngularJS, and the MobileFirst platform
KEY ACHIEVEMENTS
Hackathon Winner
Secured second place in a hackathon at Oracle for the project 'Personalized cart summary for OSF using Generative AI' in January 2024
SPOT award
Recognized as the best contributor for Q3 2024 in a team of 22 in Commerce division
SKILLS
React JavaScript HTML CSS Git Jest Bootstrap Redux Visual Studio Unit Testing Node.js Knockout.js
EDUCATION
Bachelor of Technology (EEE)
JNTU Hyderabad
07/2012 - 05/2016
Intermediate
Narayana Junior College
07/2010 - 04/2012
SSC
Castletown high school
04/2010 - 04/2010
      `.trim();

      const doc = parseRawTextToDocument(shaikResumeRaw);
      expect(doc.contact.fullName).toBe('SHAIK TAHER');
      expect(doc.contact.email).toBe('shaikt30@gmail.com');
      expect(doc.contact.location).toBe('Hyderabad, India');
      expect(doc.experience.length).toBe(3);

      const companies = doc.experience.map((e) => e.company);
      expect(companies).toContain('Oracle');
      expect(companies).toContain('Qvantel');
      expect(companies).toContain('TCS');

      // Verify zero hardcoded placeholders
      expect(companies).not.toContain('Leading Tech Organization');
      expect(doc.contact.location).not.toBe('San Francisco, CA / Remote');
      expect(doc.projects?.some((p) => p.title.includes('Distributed Real-Time'))).toBe(false);

      // Verify real achievements were mapped to projects
      expect(doc.projects?.length).toBeGreaterThan(0);
      expect(doc.projects?.some((p) => p.title.includes('Hackathon Winner'))).toBe(true);

      // Verify education
      expect(doc.education.length).toBe(3);
      expect(doc.education[0].degree).toBe('Bachelor of Technology (EEE)');
      expect(doc.education[0].institution).toBe('JNTU Hyderabad');
    });

    it('should sanitize duplicate repeating clauses and broken words from bullets', () => {
      const duplicated =
        "Developed web apps using React, expanding active user adoption to 500k+ mobile users with a 4.8-star app store rating, expanding active user adoption to 500k+ mobile users with a 4.8-star app store rating.";
      const sanitized = sanitizeBulletText(duplicated);
      expect(sanitized).toBe(
        "Developed web apps using React, expanding active user adoption to 500k+ mobile users with a 4.8-star app store rating."
      );

      const broken =
        "Built features across environments, expan, boosting execution efficiency by 25%.";
      const sanitizedBroken = sanitizeBulletText(broken);
      expect(sanitizedBroken).not.toContain('expan,');
      expect(sanitizedBroken).toContain('boosting execution efficiency by 25%.');
    });

    it('should not duplicate or hallucinate metrics on bullets that already have quantifiable metrics', () => {
      const docWithMetrics = {
        ...SAMPLE_STAFF_RESUME,
        experience: [
          {
            id: 'exp-test',
            company: 'Test Corp',
            roleTitle: 'Software Engineer',
            startDate: '2022',
            endDate: 'Present',
            isCurrent: true,
            bullets: [
              'Developed mobile features, expanding active user adoption to 500k+ mobile users with a 4.8-star app store rating.',
            ],
          },
        ],
      };

      const evalResult = evaluateResumeHeuristically(docWithMetrics);
      // It should NOT generate a suggestion to append "expanding active user adoption to 500k+ mobile users with a 4.8-star app store rating" again
      const duplicateMetricSug = evalResult.suggestions.find((s) =>
        s.suggestedRewrite.includes('expanding active user adoption to 500k+ mobile users with a 4.8-star app store rating, expanding active user adoption')
      );
      expect(duplicateMetricSug).toBeUndefined();
    });
  });

  describe('Cost Guard & SHA-256 Deduplication', () => {
    it('should generate consistent SHA-256 hashes for identical normalized text', () => {
      const text1 = 'Senior Full-Stack Engineer   with Next.js and TypeScript  ';
      const text2 = 'senior full-stack engineer with next.js and typescript';
      expect(computeContentHash(text1)).toBe(computeContentHash(text2));
    });

    it('should generate different hashes for distinct content', () => {
      const text1 = 'Senior Frontend Engineer';
      const text2 = 'Senior Backend Engineer';
      expect(computeContentHash(text1)).not.toBe(computeContentHash(text2));
    });

    it('should enforce 3-evaluation monthly rate limit on LLM / AI model calls for free users', async () => {
      const testUserId = 'test-user-rate-limit-1';
      resetAIRateLimit(testUserId);

      // Calls 1, 2, 3 allowed within monthly quota
      const firstCheck = await checkAILlmRateLimit(testUserId, 'evaluate');
      expect(firstCheck.allowed).toBe(true);
      const secondCheck = await checkAILlmRateLimit(testUserId, 'evaluate');
      expect(secondCheck.allowed).toBe(true);
      const thirdCheck = await checkAILlmRateLimit(testUserId, 'evaluate');
      expect(thirdCheck.allowed).toBe(true);

      // 4th LLM call exceeds monthly free quota and requires Pro plan upgrade
      const fourthCheck = await checkAILlmRateLimit(testUserId, 'evaluate');
      expect(fourthCheck.allowed).toBe(false);
      expect(fourthCheck.code).toBe('PRO_PLAN_REQUIRED');
      expect(fourthCheck.reason).toContain('Jobs Pro');

      // Resetting the rate limit enables it again
      resetAIRateLimit(testUserId);
      const resetCheck = await checkAILlmRateLimit(testUserId, 'evaluate');
      expect(resetCheck.allowed).toBe(true);
    });

    it('should allow free users up to 3 AI evaluations per month before requiring Pro plan upgrade', async () => {
      const testUserId = 'test-user-rate-limit-2';
      resetAIRateLimit(testUserId);

      const resume1 = 'Candidate A software engineer with TypeScript experience';
      const resume2 = 'Candidate B data engineer with Python and SQL experience';
      const resume3 = 'Candidate C backend engineer with Go and PostgreSQL experience';
      const resume4 = 'Candidate D frontend engineer with React and Next.js experience';

      // 1st, 2nd, 3rd AI evaluation calls allowed for free user
      const check1 = await checkAICostGuard(testUserId, resume1, false);
      expect(check1.allowed).toBe(true);
      const check2 = await checkAICostGuard(testUserId, resume2, false);
      expect(check2.allowed).toBe(true);
      const check3 = await checkAICostGuard(testUserId, resume3, false);
      expect(check3.allowed).toBe(true);

      // 4th AI evaluation call for new resume asks user to upgrade to Jobs Pro
      const check4 = await checkAICostGuard(testUserId, resume4, false);
      expect(check4.allowed).toBe(false);
      expect(check4.code).toBe('PRO_PLAN_REQUIRED');
      expect(check4.reason).toContain('Upgrade to Jobs Pro');
    });

    it('should allow heuristic re-scoring for free users at $0 cost even when AI quota is used', async () => {
      const freeUser = 'free-user-heuristic-rescore';
      resetAIRateLimit(freeUser);

      // When forceHeuristic is true, re-scoring is allowed for free users without consuming AI quota
      const check = await checkAICostGuard(freeUser, 'Sample resume text', true, true);
      expect(check.allowed).toBe(true);
    });

    it('should allow re-analyzing existing resume for pro users and bypass cache deduplication', async () => {
      const proUser = 'test-pro-member-user-1';
      resetAIRateLimit(proUser);

      const check = await checkAICostGuard(proUser, 'Updated resume text after edits', true);
      expect(check.allowed).toBe(true);
      // Cache deduplication MUST be bypassed so re-evaluation generates fresh score and suggestions
      expect(check.cachedEvaluation).toBeUndefined();
    });
  });

  describe('Downstream Job Matching Hook & Workplace/Location Filtering', () => {
    it('should return matched jobs based on candidate profile vectors', async () => {
      const vectors = SAMPLE_STAFF_EVALUATION.jobMatchVectors;
      const parsed = JobMatchVectorsSchema.safeParse(vectors);
      expect(parsed.success).toBe(true);

      const matched = await matchJobsForProfile(vectors);
      expect(matched.length).toBeGreaterThan(0);
      expect(matched[0].matchScore).toBeGreaterThanOrEqual(70);
      expect(matched[0].companyName).toBeDefined();
      expect(matched[0].id).toBeDefined();
      expect(typeof matched[0].isInternal).toBe('boolean');
    });

    it('should match top-tier Hyderabad Lead Frontend roles for a React/Redux candidate', async () => {
      const frontendVectors = {
        detectedRole: 'Project Lead',
        seniority: 'Senior Software Engineer (L3)',
        primarySkills: ['React', 'Redux', 'JavaScript', 'TypeScript', 'Node.js', 'Jest'],
        secondarySkills: ['HTML5', 'CSS3', 'REST APIs', 'Webpack'],
        estimatedYearsExperience: 10,
        targetCompanyTier: ['Tier 1 Tech (Google / Meta / Uber / Amazon)', 'High-Growth Tech Unicorns'],
        preferredLocations: ['Hyderabad, India', 'Remote'],
      };

      const matched = await matchJobsForProfile(frontendVectors);
      expect(matched.length).toBeGreaterThan(0);
      const topJob = matched[0];
      expect(topJob.matchScore).toBeGreaterThanOrEqual(85);
      expect(topJob.matchingSkills).toEqual(expect.arrayContaining(['React']));

      // Confirm relevant company names appear in matched results
      const companies = matched.map((m) => m.companyName);
      expect(companies.some((c) => ['Microsoft', 'Uber', 'ServiceNow', 'Salesforce', 'Oracle'].includes(c))).toBe(true);
    });

    it('should never return "Vouchins" as the hiring company name in matched jobs', async () => {
      const vectors = SAMPLE_STAFF_EVALUATION.jobMatchVectors;
      const matched = await matchJobsForProfile(vectors);
      for (const job of matched) {
        expect(job.companyName.toLowerCase()).not.toBe('vouchins');
      }
    });

    it('should prioritize Hyderabad remote jobs when location is Hyderabad and filter is remote', () => {
      const { isLocationMatch } = require('@/lib/jobs/ats-client');

      // Matching local remote roles in Hyderabad / India
      expect(isLocationMatch('Hyderabad / Remote', 'Hyderabad', 'Remote', 'remote')).toBe(true);
      expect(isLocationMatch('Remote - India', 'Hyderabad', 'Remote', 'remote')).toBe(true);
      expect(isLocationMatch('Hitec City, Hyderabad (Remote)', 'Hyderabad', 'Remote', 'remote')).toBe(true);

      // Must reject US remote and California remote when candidate is Hyderabad
      expect(isLocationMatch('San Francisco, CA (Remote)', 'Hyderabad', 'Remote', 'remote')).toBe(false);
      expect(isLocationMatch('Austin, TX (Remote)', 'Hyderabad', 'Remote', 'remote')).toBe(false);
      expect(isLocationMatch('Remote - US Only', 'Hyderabad', 'Remote', 'remote')).toBe(false);

      // Must reject onsite jobs when workMode filter is remote
      expect(isLocationMatch('Hyderabad, India', 'Hyderabad', 'Onsite', 'remote')).toBe(false);
    });

    it('should prioritize US remote jobs when candidate location is New Jersey', () => {
      const { isLocationMatch } = require('@/lib/jobs/ats-client');

      expect(isLocationMatch('New Jersey (Remote)', 'New Jersey', 'Remote', 'remote')).toBe(true);
      expect(isLocationMatch('Remote - US', 'New Jersey', 'Remote', 'remote')).toBe(true);

      // Must reject India remote jobs when candidate is New Jersey
      expect(isLocationMatch('Remote - India', 'New Jersey', 'Remote', 'remote')).toBe(false);
      expect(isLocationMatch('Hyderabad / Remote', 'New Jersey', 'Remote', 'remote')).toBe(false);
    });

    it('should safely clamp Google Favicon size to 64 to avoid upstream image errors', () => {
      const { getGoogleFaviconUrl } = require('@/components/jobs/company-logo');

      const url64 = getGoogleFaviconUrl('oracle.com', 64);
      expect(url64).toContain('&size=64');

      const url128 = getGoogleFaviconUrl('oracle.com', 128);
      // Even if 128 is requested, it must be capped at 64 to prevent 404s
      expect(url128).toContain('&size=64');
    });

    it('should score well-formed resumes above 80 on first analysis and prompt sparse resumes for missing details', () => {
      const baseDoc = createDefaultResumeDocument();
      const wellFormedDoc: ResumeDocument = {
        ...baseDoc,
        contact: {
          ...baseDoc.contact,
          fullName: 'Manasa Maddali',
          email: 'manasa@example.com',
          phone: '+91 9876543210',
          location: 'Hyderabad',
          linkedinUrl: 'https://linkedin.com/in/manasa',
        },
        summary: 'Senior Software Engineer with 8+ years of experience building scalable React, TypeScript, and Java distributed web applications.',
        skills: [
          { category: 'Frontend', items: ['React', 'TypeScript', 'Next.js', 'JavaScript'] },
          { category: 'Backend & Cloud', items: ['Java', 'Node.js', 'PostgreSQL', 'Docker', 'AWS'] },
        ],
        experience: [
          {
            id: 'exp-1',
            company: 'Acme Corp',
            roleTitle: 'Senior Software Engineer',
            startDate: '2021',
            endDate: 'Present',
            isCurrent: true,
            bullets: [
              'Architected React micro-frontend platform serving 2M+ monthly active users with 35% faster load times.',
              'Engineered distributed Java REST APIs and Redis caching layers reducing p95 latency by 42%.',
              'Led CI/CD automation and observability rollout across 4 product squads.',
              'Mentored 5 engineers on TypeScript testing and system design best practices.',
            ],
          },
        ],
        education: [
          {
            id: 'edu-1',
            institution: 'JNTU Hyderabad',
            degree: 'B.Tech',
            fieldOfStudy: 'Computer Science',
            endDate: '2016',
          },
        ],
      };

      const strongEval = evaluateResumeHeuristically(wellFormedDoc);
      expect(strongEval.overallScore).toBeGreaterThan(80);
      expect(strongEval.missingDetails).toEqual([]);

      const sparseDoc: ResumeDocument = {
        ...baseDoc,
        summary: '',
        skills: [{ category: 'Core', items: ['JavaScript'] }],
        experience: [
          {
            id: 'exp-sparse-1',
            company: 'Startup',
            roleTitle: 'Developer',
            startDate: '2023',
            endDate: 'Present',
            isCurrent: true,
            bullets: ['Worked on frontend tasks.'],
          },
        ],
      };

      const sparseEval = evaluateResumeHeuristically(sparseDoc);
      expect(sparseEval.overallScore).toBeLessThan(80);
      expect(sparseEval.missingDetails?.map((d) => d.field)).toEqual(
        expect.arrayContaining(['summary', 'skills', 'experience', 'contact', 'education'])
      );
    });
  });
});
