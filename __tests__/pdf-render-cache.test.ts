import {
  buildPdfCacheKey,
  computeDocumentFingerprint,
} from '@/lib/jobs/pdf-render-cache';
import { createDefaultResumeDocument, DEFAULT_EXPORT_CONFIG } from '@/lib/jobs/types';

describe('pdf-render-cache fingerprint', () => {
  it('produces distinct cache keys for different resumes even when docVersion is 0', () => {
    const oldDoc = createDefaultResumeDocument();
    oldDoc.contact.fullName = 'Old Candidate';

    const newDoc = createDefaultResumeDocument();
    newDoc.contact.fullName = 'New Candidate';

    const oldKey = buildPdfCacheKey(0, DEFAULT_EXPORT_CONFIG, computeDocumentFingerprint(oldDoc));
    const newKey = buildPdfCacheKey(0, DEFAULT_EXPORT_CONFIG, computeDocumentFingerprint(newDoc));

    expect(oldKey).not.toBe(newKey);
  });

  it('produces a new cache key when a suggestion or bullet is applied', () => {
    const docBefore = createDefaultResumeDocument();
    docBefore.experience = [
      {
        id: 'exp-1',
        company: 'Acme',
        roleTitle: 'Engineer',
        startDate: '2022',
        endDate: 'Present',
        isCurrent: true,
        bullets: ['Built API endpoints.'],
      },
    ];

    const docAfter = {
      ...docBefore,
      experience: [
        {
          ...docBefore.experience[0],
          bullets: ['Architected API endpoints reducing p95 latency by 35%.'],
        },
      ],
    };

    const keyBefore = buildPdfCacheKey(0, DEFAULT_EXPORT_CONFIG, computeDocumentFingerprint(docBefore));
    const keyAfter = buildPdfCacheKey(0, DEFAULT_EXPORT_CONFIG, computeDocumentFingerprint(docAfter));

    expect(keyBefore).not.toBe(keyAfter);
  });
});
