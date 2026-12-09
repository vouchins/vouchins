import type { Metadata } from 'next';
import { Suspense } from 'react';
import { JobRecommendationsDashboard } from '@/components/jobs/recommend-dashboard';

export const metadata: Metadata = {
  title: 'AI Job Recommendations & Roles | Vouchins Jobs',
  description:
    'Curated tech roles matched against your Master Resume with verified employee referrals, Google XYZ gap analysis, and 1-click ATS tailoring.',
  alternates: {
    canonical: 'https://www.vouchins.com/jobs/list',
  },
  openGraph: {
    title: 'AI Job Recommendations & Roles | Vouchins Jobs',
    description:
      'Discover curated roles matched to your skills and connect with verified employee insiders on Vouchins.',
    url: 'https://www.vouchins.com/jobs/list',
    siteName: 'Vouchins',
    type: 'website',
    images: [
      {
        url: 'https://www.vouchins.com/images/vouchins-social-card.png',
        width: 1200,
        height: 630,
        alt: 'Vouchins Jobs Board',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI Job Recommendations & Roles | Vouchins Jobs',
    description:
      'Discover curated roles matched to your skills and connect with verified employee insiders on Vouchins.',
    images: ['https://www.vouchins.com/images/vouchins-social-card.png'],
  },
};

export default function JobsListPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-[#0A1B5C] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-neutral-500">Loading AI recommendations...</p>
          </div>
        </div>
      }
    >
      <JobRecommendationsDashboard />
    </Suspense>
  );
}

