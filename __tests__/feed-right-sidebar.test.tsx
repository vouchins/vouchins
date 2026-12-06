import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RightSidebar } from '@/app/feed/side-bars/right/right-sidebar';
import { VerificationBanner } from '@/components/verification-banner';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

jest.mock('@/components/invite-dialog', () => ({
  InviteDialog: () => null,
  triggerNativeShare: jest.fn().mockResolvedValue(false),
}));

describe('Feed Verification Banner & RightSidebar', () => {
  beforeEach(() => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        awaitingRecommendationsCount: 0,
        answeredCount: 0,
        responseRate: 0,
        trending: [],
        blogPosts: [],
      }),
    });
  });

  it('renders the persistent verification banner in RightSidebar for unverified users and triggers onVerify', () => {
    const onVerify = jest.fn();
    render(
      <RightSidebar
        user={{ id: 'u-1', city: 'Hyderabad', is_verified: false }}
        onVerify={onVerify}
      />
    );

    expect(screen.getByText('Verify your work email')).toBeTruthy();
    const btn = screen.getByRole('button', { name: /Get Verified/i });
    fireEvent.click(btn);
    expect(onVerify).toHaveBeenCalledTimes(1);
  });

  it('does not render the verification banner in RightSidebar for verified or null users', () => {
    const { rerender } = render(
      <RightSidebar user={{ id: 'u-1', city: 'Hyderabad', is_verified: true }} />
    );
    expect(screen.queryByText('Verify your work email')).toBeNull();

    rerender(<RightSidebar user={null} />);
    expect(screen.queryByText('Verify your work email')).toBeNull();
  });

  it('renders the compact variant for smaller viewports and triggers onVerify', () => {
    const onVerify = jest.fn();
    render(<VerificationBanner variant="compact" onVerify={onVerify} />);

    expect(screen.getByText('Verify your work email')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Get Verified/i }));
    expect(onVerify).toHaveBeenCalledTimes(1);
  });
});
