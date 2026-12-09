"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, ShieldCheck, MessageCircle, Lock, Loader2, Building2, MapPin, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useRouter, useSearchParams } from "next/navigation";
import {
  extractDomainFromEmail,
  validateFirstName,
} from "@/lib/auth/validation";
import posthog from "posthog-js";
import Image from "next/image";
import { HomepageNavbar } from "@/components/homepage-navbar";
import { sanitizeReturnTo } from "@/lib/auth/return-to";

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo");
  const planParam = searchParams.get("plan");
  const safeReturnTo = sanitizeReturnTo(returnTo);

  const planLabels: Record<string, { name: string; badge: string }> = {
    free: { name: "Job Pass Member", badge: "Free" },
    pro: { name: "Job Pass Pro", badge: "Priority Pass" },
    elite: { name: "Job Pass Elite", badge: "Max Velocity" },
  };

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Tracking interaction for Progressive Disclosure
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);

  const isPasswordLongEnough = password.length >= 8;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  useEffect(() => {
    posthog.capture("Signup Started");
    const inviteVal = searchParams.get("invite");
    if (inviteVal) {
      posthog.capture("Invite Accepted", { inviter_id: inviteVal });
    }
  }, [searchParams]);

  useEffect(() => {
    if (email.includes("@")) {
      const domain = extractDomainFromEmail(email);
      if (domain) {
        posthog.capture("email_entered_at_signup", { domain });
      }
    }
  }, [email]);

  const canProceed =
    validateFirstName(firstName) &&
    email.includes("@") &&
    isPasswordLongEnough &&
    passwordsMatch &&
    !loading;

  const handleOAuthSignup = async (provider: "google" | "linkedin") => {
    setLoading(true);
    setError("");

    try {
      const supabaseProvider =
        provider === "linkedin" ? "linkedin_oidc" : "google";

      const res = await fetch("/api/auth/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: supabaseProvider, returnTo: safeReturnTo }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error);
      }

      window.location.href = data.url;
    } catch (err: any) {
      setError(err.message || "Social signup failed.");
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!passwordsMatch) {
      setError("Passwords do not match");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.toLowerCase().trim(),
          password,
          full_name: firstName,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error);
      }

      const inviteVal = searchParams.get("invite");
      posthog.capture("Signup Completed", {
        email: email.toLowerCase().trim(),
        invite_converted: !!inviteVal,
        inviter_id: inviteVal || null
      });
      if (inviteVal) {
        posthog.capture("Invite Converted", { inviter_id: inviteVal });
      }

      window.location.href = safeReturnTo
        ? `/onboarding?returnTo=${encodeURIComponent(safeReturnTo)}`
        : "/onboarding";
    } catch (err: any) {
      setError(err.message || "Failed to create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <HomepageNavbar />
      <div className="min-h-screen flex bg-primary animate-in fade-in duration-500 pt-[88px] relative overflow-x-hidden">
        {/* Full-screen Background Decorative Blurs */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full bg-[#4FD1C5]/10 blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-[#4FD1C5]/5 blur-[120px]" />
        </div>

        {/* Left Panel: Showcase (Desktop Only) */}
        <div className="hidden md:flex md:w-[45%] lg:w-[50%] text-white flex-col justify-between px-12 pb-12 pt-12 relative z-10 shrink-0">

          <div className="relative z-10 flex flex-col justify-between h-full min-h-max gap-8">
            {/* Middle: Brand Info & Mock Post */}
            <div className="space-y-8">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#4FD1C5]/10 border border-[#4FD1C5]/20 text-[#4FD1C5] animate-pulse">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4FD1C5]" />
                  A professional community built for greater accountability
                </span>
                <h2 className="text-4xl lg:text-5xl font-black tracking-tight leading-tight pb-2 bg-gradient-to-r from-white via-neutral-100 to-neutral-400 bg-clip-text text-transparent">
                  Join the verified <br />professional network.
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 max-w-md leading-relaxed font-light">
                  Connect and transact with verified professionals at top employers. Real people, verified identities, trusted connections.
                </p>
              </div>

              {/* Floating Glassmorphic Widgets */}
              <div className="space-y-4 pt-4">
                {/* Realistic Dummy Post Card (Signup) */}
                <div className="bg-white rounded-[2rem] shadow-2xl border border-neutral-100 overflow-hidden relative rotate-[-1deg] hover:rotate-0 transition-transform duration-500 scale-95 origin-left">
                  <div className="p-6">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className="h-12 w-12 rounded-full bg-gradient-to-tr from-[#0A1B5C] to-[#4FD1C5] flex items-center justify-center text-white font-bold text-lg shadow-inner ring-2 ring-white">
                          P
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-[15px] font-bold text-neutral-900">Priya Patel</h4>
                            <ShieldCheck className="h-4 w-4 text-[#4FD1C5]" />
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-xs text-neutral-500 font-medium">
                            <Building2 className="h-3.5 w-3.5 text-neutral-400" />
                            Amazon
                            <span className="text-neutral-300">•</span>
                            <MapPin className="h-3.5 w-3.5 text-neutral-400" />
                            Bangalore
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1.5 flex-wrap justify-end">
                        <div className="px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                          Jobs
                        </div>
                        <div className="px-2.5 py-1 rounded-full bg-[#4FD1C5]/10 text-[#2C9A90] text-[10px] font-bold uppercase tracking-wider border border-[#4FD1C5]/20">
                          Offering Referral
                        </div>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="mt-5 text-[14px] text-neutral-700 leading-relaxed font-medium">
                      Hey network! We are expanding our AWS team in BLR. I have 2 open referrals for Senior SDEs. Must have distributed systems experience. Happy to chat and refer directly!
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-6 mt-6 pt-4 border-t border-neutral-100">
                      <div className="flex items-center gap-2 text-sm font-bold text-neutral-500">
                        <MessageCircle className="h-4 w-4" />
                        24 Replies
                      </div>
                      <div className="flex items-center gap-2 text-sm font-bold text-[#4FD1C5]">
                        <ShieldCheck className="h-4 w-4" />
                        12 Vouches
                      </div>
                    </div>
                  </div>
                </div>

                {/* Widget 2: Security highlights */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] backdrop-blur-sm flex items-start gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-green-500/10 flex items-center justify-center text-green-400 shrink-0">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-neutral-200">100% Compliant</h4>
                      <p className="text-[10px] text-neutral-500 mt-0.5 leading-normal">SPF, DKIM & DMARC deliverability standard</p>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] backdrop-blur-sm flex items-start gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-[#4FD1C5]/10 flex items-center justify-center text-[#4FD1C5] shrink-0">
                      <Lock className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-neutral-200">Zero IT Footprint</h4>
                      <p className="text-[10px] text-neutral-500 mt-0.5 leading-normal">Zero integrations with HR or AD systems</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-col space-y-2 text-xs text-neutral-400">
            <div className="grid grid-cols-3 gap-2 text-xs text-neutral-400 font-medium">
              <div className="flex items-center gap-1">
                <span>© 2026 Vouchins Inc.</span>
              </div>
              <div className="flex items-center gap-1">
                <Lock className="h-4 w-4 text-[#4FD1C5]" />
                <span>Encrypted & Secure</span>
              </div>
              <div className="flex items-center gap-1">
                <ShieldCheck className="h-4 w-4 text-[#4FD1C5]" />
                <span>Industry‑standard security</span>
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Form */}
        <div className="w-full md:w-[55%] lg:w-[50%] flex flex-col justify-between px-4 sm:px-12 pb-6 sm:pb-12 pt-16 sm:pt-12 relative z-10">
          {/* Top spacer */}
          <div />

          {/* Center Container */}
          <div className="w-full max-w-[420px] mx-auto py-8 px-5 sm:py-10 sm:px-10 bg-white rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-neutral-200/60 relative">
            <div className="absolute top-0 right-1/2 translate-x-1/2 w-[80%] h-1 bg-gradient-to-r from-transparent via-[#4FD1C5] to-transparent opacity-50"></div>

            {planParam && planLabels[planParam] && (
              <div className="mb-5 rounded-2xl bg-[#0A1B5C]/5 border border-[#0A1B5C]/15 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-xl bg-[#0A1B5C] text-[#4FD1C5]">
                    <Zap className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <span className="text-[11px] font-bold text-neutral-900 block leading-tight">
                      Selected Plan: {planLabels[planParam].name}
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      Priority pass activated on registration
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4FD1C5]/20 text-[#0A1B5C]">
                  {planLabels[planParam].badge}
                </span>
              </div>
            )}

            {error && (
              <Alert variant="destructive" className="mb-6 rounded-2xl border-none bg-red-50 text-red-800 flex items-center gap-3">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <AlertDescription className="text-xs font-semibold">{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-6">
              {/* Social Logins Container */}
              <div className="grid grid-cols-2 gap-4">
                {/* Google Signup Button */}
                <Button
                  variant="outline"
                  onClick={() => handleOAuthSignup("google")}
                  className="h-12 rounded-2xl border-neutral-200 bg-white hover:bg-neutral-50 transition-all flex items-center justify-center gap-2.5 px-0 shadow-sm"
                  disabled={loading}
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span className="text-[10px] font-black text-neutral-700 uppercase tracking-widest">
                    Google
                  </span>
                </Button>

                {/* LinkedIn Signup Button */}
                <Button
                  variant="outline"
                  onClick={() => handleOAuthSignup("linkedin")}
                  className="h-12 rounded-2xl border-neutral-200 bg-white hover:bg-neutral-50 transition-all flex items-center justify-center gap-2.5 px-0 shadow-sm"
                  disabled={loading}
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="#0A66C2"
                  >
                    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                  </svg>
                  <span className="text-[10px] font-black text-neutral-700 uppercase tracking-widest">
                    LinkedIn
                  </span>
                </Button>
              </div>

              {/* Center Aligned Divider */}
              <div className="relative flex items-center">
                <div className="flex-grow border-t border-neutral-100"></div>
                <span className="flex-shrink mx-4 text-[10px] font-bold text-neutral-300 uppercase tracking-widest">
                  Or use email
                </span>
                <div className="flex-grow border-t border-neutral-100"></div>
              </div>

              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <Label className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-400 ml-1 mb-1.5 block">
                    Full Name
                  </Label>
                  <Input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Enter full name"
                    required
                    className="h-12 rounded-2xl bg-neutral-50 border-none focus-visible:ring-2 focus-visible:ring-primary/20 text-sm font-semibold"
                    disabled={loading}
                  />
                </div>

                <div>
                  <Label className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-400 ml-1 mb-1.5 block">
                    Email Address
                  </Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    className="h-12 rounded-2xl bg-neutral-50 border-none focus-visible:ring-2 focus-visible:ring-primary/20 text-sm font-semibold"
                    disabled={loading}
                  />
                </div>

                <div>
                  <Label className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-400 ml-1 mb-1.5 block">
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onBlur={() => setPasswordTouched(true)}
                      placeholder="Create at least 8 characters"
                      required
                      className="h-12 rounded-2xl bg-neutral-50 border-none focus-visible:ring-2 focus-visible:ring-primary/20 text-sm font-semibold pr-12"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordTouched && !isPasswordLongEnough && (
                    <p className="text-[10px] text-red-500 mt-1.5 ml-1 animate-in fade-in slide-in-from-top-1">
                      Password must be at least 8 characters.
                    </p>
                  )}
                </div>

                <div>
                  <Label className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-400 ml-1 mb-1.5 block">
                    Confirm Password
                  </Label>
                  <div className="relative">
                    <Input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onBlur={() => setConfirmTouched(true)}
                      placeholder="Repeat password"
                      required
                      className="h-12 rounded-2xl bg-neutral-50 border-none focus-visible:ring-2 focus-visible:ring-primary/20 text-sm font-semibold pr-12"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {confirmTouched && !passwordsMatch && (
                    <p className="text-[10px] text-red-500 mt-1.5 ml-1 animate-in fade-in slide-in-from-top-1">
                      Passwords do not match.
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 bg-primary text-white font-extrabold rounded-2xl hover:opacity-90 transition-all active:scale-[0.98] text-sm shadow-lg shadow-primary/10 mt-2"
                  disabled={!canProceed}
                >
                  {loading ? "Processing..." : "Create Account"}
                </Button>

                <p className="text-center text-xs text-neutral-500 font-medium pt-2">
                  Already have an account?{" "}
                  <Link
                    href={safeReturnTo ? `/login?returnTo=${encodeURIComponent(safeReturnTo)}` : "/login"}
                    className="font-bold text-[#0A1B5C] hover:underline"
                  >
                    Log in
                  </Link>
                </p>
              </form>
            </div>
          </div>

          {/* Bottom spacer / Footer */}
          <div className="text-center text-[10px] text-white/60 mt-8 leading-relaxed max-w-xs mx-auto">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-white">Terms of Service</Link>
            {" and "}
            <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>.
          </div>
        </div>
      </div>
    </>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-primary">
          <div className="w-8 h-8 border-3 border-white border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SignupContent />
    </Suspense>
  );
}
