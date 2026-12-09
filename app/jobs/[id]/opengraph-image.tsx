import { ImageResponse } from 'next/og';
import { getPublicJobById } from '@/lib/jobs/public-job';

export const runtime = 'nodejs';
export const revalidate = 3600;
export const alt = 'Vouchins Job Opportunity';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function JobOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = await getPublicJobById(id);

  const title = job?.title || 'Verified Job Opportunity';
  const company = job?.company_name || 'Vouchins Network';
  const location = job?.location || 'Remote';
  const workplace = job?.workplace_type || 'Onsite';
  const jobType = job?.job_type || 'Full-time';
  const experience = job?.experience_level || '';
  const salary = job?.salary_range || '';
  const initial = company.trim().charAt(0).toUpperCase() || 'V';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0A1B5C',
          padding: '48px 56px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {/* Top Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: '#4FD1C5',
                color: '#0A1B5C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                fontWeight: 900,
              }}
            >
              V
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ color: '#FFFFFF', fontSize: '24px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                Vouchins Jobs
              </span>
              <span style={{ color: '#4FD1C5', fontSize: '14px', fontWeight: 600 }}>
                Verified Referrals & Direct Applications
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: 'rgba(79, 209, 197, 0.16)',
              border: '1px solid rgba(79, 209, 197, 0.45)',
              color: '#4FD1C5',
              padding: '8px 18px',
              borderRadius: '999px',
              fontSize: '16px',
              fontWeight: 700,
            }}
          >
            {workplace} · {jobType}
          </div>
        </div>

        {/* Main Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '28px',
            padding: '40px 44px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '16px',
                backgroundColor: '#EEF2FF',
                border: '1px solid #CBD5E1',
                color: '#0A1B5C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '28px',
                fontWeight: 900,
              }}
            >
              {initial}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '24px', fontWeight: 800, color: '#0A1B5C' }}>
                {company}
              </span>
              <span style={{ fontSize: '18px', fontWeight: 600, color: '#475569' }}>
                {location}
              </span>
            </div>
          </div>

          <div
            style={{
              fontSize: '42px',
              fontWeight: 900,
              color: '#0F172A',
              lineHeight: 1.18,
              letterSpacing: '-0.02em',
              display: 'flex',
            }}
          >
            {title.length > 72 ? `${title.slice(0, 69)}...` : title}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {experience ? (
              <div
                style={{
                  backgroundColor: '#F1F5F9',
                  color: '#334155',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  fontSize: '18px',
                  fontWeight: 700,
                }}
              >
                {experience}
              </div>
            ) : null}
            {salary ? (
              <div
                style={{
                  backgroundColor: '#ECFDF5',
                  color: '#065F46',
                  border: '1px solid #A7F3D0',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  fontSize: '18px',
                  fontWeight: 700,
                }}
              >
                {salary}
              </div>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: '#CBD5E1', fontSize: '18px', fontWeight: 600 }}>
            Apply directly or connect with verified insiders
          </span>
          <span style={{ color: '#4FD1C5', fontSize: '18px', fontWeight: 800 }}>
            vouchins.com/jobs
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
