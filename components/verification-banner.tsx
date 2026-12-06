"use client";

import React from "react";

interface VerificationBannerProps {
  variant?: "sidebar" | "compact";
  onVerify?: () => void;
}

/**
 * Custom Vouchins brand verification crest (layered #0A1B5C shield + #4FD1C5 check)
 * rather than generic icon library glyphs.
 */
export function VouchinsVerificationCrest({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M20 4.5L32.5 9.5V19.2C32.5 26.8 27.2 33.2 20 35.5C12.8 33.2 7.5 26.8 7.5 19.2V9.5L20 4.5Z"
        fill="#0A1B5C"
      />
      <path
        d="M20 7.4L29.8 11.3V19.1C29.8 25.1 25.6 30.3 20 32.35C14.4 30.3 10.2 25.1 10.2 19.1V11.3L20 7.4Z"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1.25"
      />
      <path
        d="M15.25 20.1L18.5 23.35L25 16.6"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Persistent, non-dismissible verification banner shown to unverified users
 * on the /feed page (both desktop RightSidebar and compact mobile/tablet header).
 */
export function VerificationBanner({
  variant = "sidebar",
  onVerify,
}: VerificationBannerProps) {
  if (variant === "compact") {
    return (
      <section
        aria-label="Verify your work email"
        className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#0A1B5C]/20 bg-white p-3.5 shadow-[0_12px_30px_-24px_rgba(10,27,92,0.5)]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <VouchinsVerificationCrest className="h-10 w-10 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold leading-snug text-neutral-950">
              Verify your work email
            </h2>
            <p className="mt-0.5 truncate text-xs leading-5 text-neutral-600">
              Unlock full colleague posts and verified company discussions.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onVerify}
          className="feed-focus inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#0A1B5C] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#11287e] active:scale-[0.98]"
        >
          <span>Get Verified</span>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="h-4 w-4 text-white"
          >
            <path
              d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Verify your work email"
      className="rounded-2xl border border-[#0A1B5C]/20 bg-white p-5 shadow-[0_14px_38px_-28px_rgba(10,27,92,0.55)]"
    >
      <div className="flex items-start gap-3.5">
        <VouchinsVerificationCrest className="h-11 w-11 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-snug text-neutral-950">
            Verify your work email
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-neutral-600">
            Unlock full colleague posts, company discussions, and verified community perks.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onVerify}
        className="feed-focus mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1B5C] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#11287e] active:scale-[0.98]"
      >
        <span>Get Verified</span>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="h-4 w-4 text-white"
        >
          <path
            d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </section>
  );
}
