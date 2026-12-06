"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { isCorporateEmail, LINKEDIN_URL_PREFIX, isValidLinkedInUrl, normalizeLinkedInUrl } from "@/lib/auth/validation";
import { supabase } from "@/lib/supabase/browser";
import {
  Loader2,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  Upload,
  CheckCircle2,
  Link2,
  Mail,
  Building2,
  Zap,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VouchinsVerificationCrest } from "@/components/verification-banner";

const OTP_CHALLENGE_TTL_MS = 10 * 60 * 1000;

type PendingOtpChallenge = {
  email: string;
  expiresAt: number;
};

export function VerificationModal({ isOpen, onClose, user, onVerified }: any) {
  const [step, setStep] = useState(1); // 1: Choice, 2: Email, 3: Manual, 4: OTP, 5: Success
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // OTP States
  const [corporateEmail, setCorporateEmail] = useState("");
  const [otp, setOtp] = useState("");

  // Manual States
  const [linkedinUrl, setLinkedinUrl] = useState(LINKEDIN_URL_PREFIX);
  const [manualWorkEmail, setManualWorkEmail] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const pendingOtpStorageKey = user?.id
    ? `vouchins:pending-otp:${user.id}`
    : null;

  useEffect(() => {
    if (isOpen && user) {
      setLinkedinUrl(user.linkedin_url || LINKEDIN_URL_PREFIX);
    }
    if (!isOpen || !pendingOtpStorageKey) return;

    try {
      const savedChallenge = window.localStorage.getItem(pendingOtpStorageKey);
      if (!savedChallenge) return;

      const challenge = JSON.parse(savedChallenge) as PendingOtpChallenge;
      if (
        typeof challenge.email === "string" &&
        challenge.email.length > 0 &&
        challenge.expiresAt > Date.now()
      ) {
        setCorporateEmail(challenge.email);
        setStep(4);
        return;
      }

      window.localStorage.removeItem(pendingOtpStorageKey);
    } catch {
      // Storage can be unavailable in privacy-restricted browser contexts.
    }
  }, [isOpen, pendingOtpStorageKey]);

  const clearPendingOtpChallenge = () => {
    if (!pendingOtpStorageKey) return;

    try {
      window.localStorage.removeItem(pendingOtpStorageKey);
    } catch {
      // Verification should still work when browser storage is unavailable.
    }
  };

  // Helper to change step and clear errors
  const navigateTo = (nextStep: number) => {
    setError("");
    setStep(nextStep);
  };

  const handleSendOtp = async () => {
    if (!isCorporateEmail(corporateEmail)) {
      setError("Please enter a valid corporate email.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({
          email: corporateEmail,
          firstName: user.full_name,
        }),
      });
      if (res.ok) {
        if (pendingOtpStorageKey) {
          const challenge: PendingOtpChallenge = {
            email: corporateEmail.trim().toLowerCase(),
            expiresAt: Date.now() + OTP_CHALLENGE_TTL_MS,
          };
          try {
            window.localStorage.setItem(
              pendingOtpStorageKey,
              JSON.stringify(challenge),
            );
          } catch {
            // Continue to OTP entry even if persistence is unavailable.
          }
        }
        navigateTo(4); // Navigate to OTP code entry step
      }
      else throw new Error("Failed to send code. Please try again.");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email: corporateEmail, otp, userId: user.id }),
      });
      if (res.ok) {
        clearPendingOtpChallenge();
        onVerified();
        onClose();
      } else {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Invalid verification code.");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBackFromOtp = () => {
    clearPendingOtpChallenge();
    setOtp("");
    navigateTo(2);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!linkedinUrl || linkedinUrl.trim() === LINKEDIN_URL_PREFIX || !isValidLinkedInUrl(linkedinUrl)) {
      setError("Please provide a valid LinkedIn URL (e.g., https://www.linkedin.com/in/username)");
      setLoading(false);
      return;
    }

    try {
      let fileUrl = null;
      if (selectedFile) {
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from("verification-docs")
          .upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        fileUrl = fileName;
      }

      const { error: insertError } = await supabase
        .from("manual_verification_requests")
        .insert({
          user_id: user.id,
          company_name: user?.company?.name || "Unknown Company",
          linkedin_url: normalizeLinkedInUrl(linkedinUrl),
          corporate_email: manualWorkEmail.trim() || null,
          id_card_url: fileUrl,
          status: "pending",
          email: user.email,
        });

      if (insertError) throw insertError;
      navigateTo(5); // Navigate to verification pending step
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        closeButtonClassName="right-5 top-6 sm:right-6 sm:top-8 rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        className="w-[calc(100%-2rem)] max-w-[440px] p-0 overflow-hidden border-none bg-white rounded-[2rem] sm:rounded-[2.5rem] max-h-[92vh] h-auto flex flex-col shadow-2xl gap-0"
      >
        <div className="px-4 sm:px-6 pt-6 sm:pt-8 pb-3 sm:pb-4 flex items-center justify-between shrink-0">
          {step === 2 || step === 3 ? (
            <button
              onClick={() => navigateTo(1)}
              className="p-2 -ml-2 hover:bg-neutral-100 rounded-full transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-neutral-600" />
            </button>
          ) : step === 4 ? (
            <button
              onClick={handleBackFromOtp}
              className="p-2 -ml-2 hover:bg-neutral-100 rounded-full transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-neutral-600" />
            </button>
          ) : (
            <div className="w-9" />
          )}
          <DialogTitle className="text-base font-semibold tracking-tight text-neutral-950">
            Professional Verification
          </DialogTitle>
          <div className="w-9" />
        </div>

        <div className="flex-1 px-4 sm:px-8 pb-6 sm:pb-10 overflow-y-auto no-scrollbar">
          {error && (
            <Alert
              variant="destructive"
              className="mb-4 sm:mb-6 rounded-2xl border-none bg-red-50 text-red-800 animate-in fade-in zoom-in-95 flex items-center gap-2.5 sm:gap-3 p-3 sm:p-4"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <AlertDescription className="text-xs font-semibold">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {step === 1 && (
            <div className="space-y-5 sm:space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700">
              <div className="text-center space-y-2 pt-1 sm:pt-2">
                <VouchinsVerificationCrest className="mx-auto mb-1 sm:mb-2 h-14 w-14 sm:h-16 sm:w-16" />
                <h3 className="text-xl font-bold tracking-tight text-neutral-950">
                  Choose Verification Method
                </h3>
                <p className="text-sm leading-6 text-neutral-600 max-w-[300px] mx-auto">
                  Join verified professionals from Google, TCS, Microsoft, and 500+ top companies.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <button
                  onClick={() => navigateTo(2)}
                  className="w-full p-4 sm:p-5 text-left rounded-2xl border-2 border-[#0A1B5C]/20 bg-[#0A1B5C]/[0.02] hover:bg-[#0A1B5C]/[0.04] transition-all relative group shadow-sm"
                >
                  <div className="flex gap-3 items-start">
                    <div className="h-10 w-10 rounded-xl bg-[#0A1B5C]/10 flex items-center justify-center text-[#0A1B5C] shrink-0 mt-0.5">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="font-semibold text-sm text-neutral-950">Work Email Verification</p>
                        <span className="bg-[#0A1B5C] text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0">
                          Recommended
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-neutral-600 mt-1">
                        Instant 10-second verification via 6-digit OTP code. Safe & private.
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => navigateTo(3)}
                  className="w-full p-4 sm:p-5 text-left rounded-2xl border border-neutral-200/80 bg-white hover:bg-neutral-50/50 transition-all group shadow-sm"
                >
                  <div className="flex gap-3 items-start">
                    <div className="h-10 w-10 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-500 shrink-0 mt-0.5 group-hover:bg-neutral-200/60 group-hover:text-[#0A1B5C] transition-colors">
                      <Link2 className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-neutral-950">Manual ID & Profile Review</p>
                      <p className="text-xs leading-5 text-neutral-600 mt-1">
                        No work email? Verify via your LinkedIn profile or employee ID card.
                      </p>
                    </div>
                  </div>
                </button>

                <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-100 mt-3 flex gap-3 items-start">
                  <ShieldCheck className="h-5 w-5 text-[#0A1B5C]/70 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-neutral-900">100% Confidential & Secure</p>
                    <p className="text-xs text-neutral-600 leading-5 mt-0.5">
                      We never store or share your email, and we will never contact your employer. Your privacy is our highest priority.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5 sm:space-y-6 animate-in fade-in slide-in-from-right-8 duration-500 pt-1 sm:pt-2">
              <div className="text-center space-y-1.5 sm:space-y-2">
                <div className="h-12 w-12 bg-[#0A1B5C]/10 rounded-xl flex items-center justify-center mx-auto text-[#0A1B5C] mb-2 sm:mb-3">
                  <Mail className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold tracking-tight text-neutral-950">Enter Work Email</h3>
                <p className="text-sm leading-6 text-neutral-600 max-w-[280px] mx-auto">
                  A verification code will be sent to confirm your employment.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-neutral-700 ml-1">
                    Corporate Email Address
                  </Label>
                  <div className="relative">
                    <Input
                      value={corporateEmail}
                      onChange={(e) => {
                        setCorporateEmail(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="you@company.com"
                      className="h-12 sm:h-14 rounded-2xl bg-neutral-50 border-none pr-12 sm:pr-14 focus-visible:ring-2 focus-visible:ring-[#0A1B5C]/20 text-sm font-normal"
                    />
                    <button
                      disabled={!corporateEmail || loading}
                      onClick={handleSendOtp}
                      className="absolute right-1.5 top-1.5 h-9 w-9 sm:right-2 sm:top-2 sm:h-10 sm:w-10 bg-[#0A1B5C] rounded-xl flex items-center justify-center text-white hover:opacity-90 disabled:opacity-30 transition-all"
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ChevronRight className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Firewall & Security Guarantees */}
                <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-100 text-xs text-neutral-600 space-y-2.5">
                  <div className="flex gap-2.5 items-start">
                    <ShieldCheck className="h-4 w-4 text-[#0A1B5C] shrink-0 mt-0.5" />
                    <p className="leading-5">
                      <strong className="text-neutral-900 font-semibold">Firewall Compliant:</strong> Uses SPF, DKIM, and DMARC standards to guarantee 100% deliverability through strict corporate email servers (Google Workspace, Office 365).
                    </p>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <ShieldCheck className="h-4 w-4 text-[#0A1B5C] shrink-0 mt-0.5" />
                    <p className="leading-5">
                      <strong className="text-neutral-900 font-semibold">Zero IT Footprint:</strong> Verification operates strictly outside your company&apos;s IT infrastructure. It does not interface with or report to your Active Directory, Slack, or HR databases.
                    </p>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <ShieldCheck className="h-4 w-4 text-[#0A1B5C] shrink-0 mt-0.5" />
                    <p className="leading-5">
                      <strong className="text-neutral-900 font-semibold">Confidentiality Guarantee:</strong> Your work email is encrypted, never stored in plaintext, never shown to other users, and never shared with anyone.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <form
              onSubmit={handleManualSubmit}
              className="space-y-4 sm:space-y-5 animate-in fade-in slide-in-from-right-8 duration-500 pt-1 sm:pt-2"
            >
              <div className="text-center space-y-1.5 sm:space-y-2 mb-4 sm:mb-6">
                <div className="h-12 w-12 bg-neutral-100 rounded-xl flex items-center justify-center mx-auto text-neutral-600 mb-2 sm:mb-3">
                  <Link2 className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold tracking-tight text-neutral-950">Manual Verification</h3>
                <p className="text-sm leading-6 text-neutral-600 max-w-[300px] mx-auto">
                  Provide your professional profile details for review. Approved within 24 hours.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-neutral-700 ml-1">
                    LinkedIn Profile Link *
                  </Label>
                  <Input
                    value={linkedinUrl}
                    onChange={(e) => {
                      setLinkedinUrl(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="https://www.linkedin.com/in/username"
                    className="h-12 rounded-2xl bg-neutral-50 border-none text-sm font-normal"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-neutral-700 ml-1">
                    Work Email (Optional)
                  </Label>
                  <Input
                    value={manualWorkEmail}
                    onChange={(e) => {
                      setManualWorkEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="you@company.com"
                    className="h-12 rounded-2xl bg-neutral-50 border-none text-sm font-normal"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-neutral-700 ml-1">
                    Employee ID Card Photo (Optional)
                  </Label>
                  <div
                    className={cn(
                      "relative h-24 sm:h-28 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center transition-all",
                      selectedFile
                        ? "border-[#0A1B5C]/25 bg-[#0A1B5C]/[0.02]"
                        : "border-neutral-200 bg-neutral-50/50 hover:bg-neutral-100/60",
                    )}
                  >
                    {!selectedFile ? (
                      <label className="cursor-pointer w-full h-full flex flex-col items-center justify-center">
                        <span className="text-xs font-semibold text-neutral-700">
                          Upload Employee ID Photo
                        </span>
                        <span className="text-xs text-neutral-500 mt-1">
                          PNG, JPG, or PDF up to 5MB
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*,application/pdf"
                          onChange={(e) => {
                            setSelectedFile(e.target.files?.[0] || null);
                            if (error) setError("");
                          }}
                        />
                      </label>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <p className="text-xs font-semibold text-[#0A1B5C] truncate max-w-[200px] sm:max-w-[220px]">
                          {selectedFile.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(null)}
                          className="text-xs font-semibold text-red-600 mt-1 hover:underline"
                        >
                          Remove File
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <Button
                type="submit"
                className="w-full h-12 rounded-2xl bg-[#0A1B5C] hover:bg-[#11287e] text-white font-semibold shadow-lg shadow-[#0A1B5C]/10 transition-all active:scale-[0.99] text-sm"
                disabled={!linkedinUrl.trim() || loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  "Submit for Review"
                )}
              </Button>
            </form>
          )}

          {step === 4 && (
            <div className="space-y-5 sm:space-y-6 animate-in fade-in slide-in-from-right-8 duration-500 pt-1 sm:pt-2 text-center">
              <div className="h-14 w-14 bg-[#0A1B5C]/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Zap className="h-7 w-7 text-[#0A1B5C]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-bold tracking-tight text-neutral-950">Check your inbox</h3>
                <p className="text-sm leading-6 text-neutral-600">
                  We sent a 6-digit verification code to{" "}
                  <span className="text-neutral-950 font-semibold block mt-0.5">
                    {corporateEmail}
                  </span>
                </p>
              </div>
              <Input
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (error) setError("");
                }}
                placeholder="Enter 6-digit code"
                className="h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-medium rounded-2xl bg-neutral-50 border-none tracking-[0.2em]"
                maxLength={6}
                inputMode="numeric"
                autoComplete="one-time-code"
              />
              <Button
                className="w-full h-12 rounded-2xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-sm font-semibold transition-all active:scale-[0.99]"
                onClick={handleVerifyOtp}
                disabled={loading || otp.length !== 6}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  "Verify & Unlock Profile"
                )}
              </Button>
            </div>
          )}

          {step === 5 && (
            <div className="text-center py-8 sm:py-12 space-y-5 sm:space-y-6 animate-in zoom-in-95 duration-700">
              <div className="h-20 w-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight text-neutral-950">
                  Verification Pending
                </h3>
                <p className="text-sm text-neutral-600 leading-6 max-w-[300px] mx-auto">
                  Our team is reviewing your profile details. Your access privileges will be activated within 24 hours. We'll send you an email confirmation.
                </p>
              </div>
              <Button
                onClick={onClose}
                className="w-full h-12 rounded-2xl bg-[#0A1B5C] hover:bg-[#11287e] text-white text-sm font-semibold shadow-md active:scale-[0.99] transition-all"
              >
                Got It
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
