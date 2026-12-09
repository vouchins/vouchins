import type { Metadata } from 'next';
import { Suspense } from 'react';
import { JobsOverviewDashboard } from '@/components/jobs';

export const metadata: Metadata = {
  title: 'Jobs Overview & Analytics | Vouchins',
  description:
    'Real-time overview of your Jobs candidate pipeline, Google XYZ Master Resume audit, application velocity, and verified employee referrals.',
  alternates: {
    canonical: 'https://www.vouchins.com/jobs',
  },
  openGraph: {
    title: 'Jobs Overview & Analytics | Vouchins',
    description:
      'Explore curated job opportunities, resume tailoring, and verified employee referrals on Vouchins.',
    url: 'https://www.vouchins.com/jobs',
    siteName: 'Vouchins',
    type: 'website',
    images: [
      {
        url: 'https://www.vouchins.com/images/vouchins-social-card.png',
        width: 1200,
        height: 630,
        alt: 'Vouchins Jobs',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Jobs Overview & Analytics | Vouchins',
    description:
      'Explore curated job opportunities, resume tailoring, and verified employee referrals on Vouchins.',
    images: ['https://www.vouchins.com/images/vouchins-social-card.png'],
  },
};

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-[#0A1B5C] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-neutral-500">Loading Jobs overview...</p>
          </div>
        </div>
      }
    >
      <JobsOverviewDashboard />
    </Suspense>
  );
}
