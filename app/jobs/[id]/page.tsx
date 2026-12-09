import type { Metadata } from 'next';
import { cleanJobSnippet, getPublicJobById } from '@/lib/jobs/public-job';
import { JobDetailClient, type JobDetailPayload } from '@/components/jobs/job-detail-client';

interface JobDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: JobDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const job = await getPublicJobById(id);

  if (!job) {
    return {
      title: 'Job Opportunity | Vouchins Jobs',
      description: 'Explore verified job opportunities and employee referrals on Vouchins.',
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const locationText = job.location || 'Remote';
  const title = `${job.title} at ${job.company_name} (${locationText}) | Vouchins Jobs`;

  const metaParts = [
    job.workplace_type || 'Onsite',
    job.job_type || 'Full-time',
    job.salary_range || job.experience_level || '',
  ].filter(Boolean);

  const snippet = cleanJobSnippet(job.description, 130);
  const description = snippet
    ? `${metaParts.join(' · ')} - ${snippet}`
    : `${metaParts.join(' · ')} at ${job.company_name}. View role details and connect with verified insiders on Vouchins.`;

  const canonicalUrl = `https://www.vouchins.com/jobs/${encodeURIComponent(job.id)}`;
  const ogImageUrl = `https://www.vouchins.com/jobs/${encodeURIComponent(job.id)}/opengraph-image`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'Vouchins',
      type: 'article',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${job.title} at ${job.company_name}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = await params;
  const publicJob = await getPublicJobById(id);

  const initialJob: JobDetailPayload | null = publicJob
    ? {
        id: publicJob.id,
        title: publicJob.title,
        company_name: publicJob.company_name,
        company_logo: publicJob.company_logo,
        location: publicJob.location || 'Remote',
        workplace_type: publicJob.workplace_type || 'Onsite',
        job_type: publicJob.job_type || 'Full-time',
        experience_level: publicJob.experience_level || 'Mid-Senior',
        salary_range: publicJob.salary_range,
        description: publicJob.description,
        requirements: publicJob.requirements,
        external_apply_url: publicJob.external_apply_url,
        is_internal: Boolean(publicJob.is_internal),
        created_at: publicJob.created_at,
      }
    : null;

  const jsonLd = publicJob
    ? {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: publicJob.title,
        description: cleanJobSnippet(publicJob.description, 500) || publicJob.title,
        datePosted: publicJob.created_at || new Date().toISOString(),
        employmentType: publicJob.job_type || 'FULL_TIME',
        hiringOrganization: {
          '@type': 'Organization',
          name: publicJob.company_name,
        },
        jobLocation: {
          '@type': 'Place',
          address: {
            '@type': 'PostalAddress',
            addressLocality: publicJob.location || 'Remote',
          },
        },
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <JobDetailClient jobId={id} initialJob={initialJob} />
    </>
  );
}
