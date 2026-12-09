/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

const mockMaybeSingle = jest.fn();
const mockEqActive = jest.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockEqId = jest.fn(() => ({ eq: mockEqActive }));
const mockSelect = jest.fn(() => ({ eq: mockEqId }));

jest.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: {
    from: jest.fn(() => ({
      select: mockSelect,
    })),
  },
}));

import { middleware } from '@/middleware';
import { generateMetadata } from '@/app/jobs/[id]/page';
import { cleanJobSnippet, isValidJobUuid } from '@/lib/jobs/public-job';

describe('Public Job Sharing & WhatsApp Link Previews', () => {
  const sampleId = '5adedbed-e4c7-4b3c-bcb0-58abd7b8b202';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows unauthenticated access to /jobs/[id] and /jobs/[id]/opengraph-image without login redirect', async () => {
    const jobReq = new NextRequest(`https://www.vouchins.com/jobs/${sampleId}`, {
      headers: { host: 'www.vouchins.com' },
    });
    const jobRes = await middleware(jobReq);
    expect(jobRes.status).toBe(200);
    expect(jobRes.headers.get('location')).toBeNull();
    expect(jobRes.headers.get('X-Robots-Tag')).toBeNull();

    const ogReq = new NextRequest(`https://www.vouchins.com/jobs/${sampleId}/opengraph-image`, {
      headers: { host: 'www.vouchins.com' },
    });
    const ogRes = await middleware(ogReq);
    expect(ogRes.status).toBe(200);
    expect(ogRes.headers.get('location')).toBeNull();
  });

  it('keeps private job sub-routes protected behind login', async () => {
    for (const privatePath of ['/jobs/profile', '/jobs/resume/studio', '/jobs/agent']) {
      const req = new NextRequest(`https://www.vouchins.com${privatePath}`, {
        headers: { host: 'www.vouchins.com' },
      });
      const res = await middleware(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain('/login');
    }
  });

  it('generates rich OpenGraph metadata and dynamic OG image for active jobs', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: sampleId,
        title: 'Senior Test Engineer',
        company_name: 'HCLTech',
        location: 'Chennai, India',
        workplace_type: 'Hybrid',
        job_type: 'Full-time',
        experience_level: 'Senior',
        salary_range: '₹18L - ₹28L',
        description: '<p>Lead automation and regression testing across enterprise platforms.</p>',
        is_active: true,
      },
      error: null,
    });

    const meta = await generateMetadata({ params: Promise.resolve({ id: sampleId }) });
    expect(meta.title).toBe('Senior Test Engineer at HCLTech (Chennai, India) | Vouchins Jobs');
    expect(meta.description).toContain('Hybrid · Full-time · ₹18L - ₹28L');
    expect(meta.openGraph?.title).toBe(meta.title);
    expect((meta.openGraph?.images as any)?.[0]?.url).toBe(
      `https://www.vouchins.com/jobs/${sampleId}/opengraph-image`
    );
  });

  it('returns noindex fallback for invalid or missing job IDs', async () => {
    expect(isValidJobUuid('not-a-uuid')).toBe(false);
    const meta = await generateMetadata({ params: Promise.resolve({ id: 'curated-1' }) });
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(mockSelect).not.toHaveBeenCalled();
  });

  it('cleans HTML and markdown in job snippets', () => {
    expect(cleanJobSnippet('<p>**Build** scalable APIs</p>', 50)).toBe('Build scalable APIs');
  });
});
