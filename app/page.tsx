"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { HomepageNavbar } from "@/components/homepage-navbar";
import { Footer } from "@/components/footer";
import { getGoogleFaviconUrl, handleFaviconError } from "@/lib/utils";
import {
  Shield,
  ArrowRight,
  CheckCircle2,
  Building2,
  Users,
  MapPin,
  MessageSquare,
  XCircle,
  ThumbsUp,
  Briefcase,
  ArrowRightCircle,
  TrendingUp,
  ShoppingCart,
  Home as HomeIcon,
  Star,
  User,
  AlertTriangle,
  EyeOff,
  ShieldAlert,
  UserCheck,
  Handshake,
  ShieldCheck,
  Scale,
  X,
  Check,
  Car,
  Award,
  Fingerprint,
  Mail,
  FileText,
  GraduationCap,
  Sparkles
} from "lucide-react";

export default function Home() {
  // Mock live community activities matching screenshot
  const activities = [
    {
      avatar: "https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?auto=format&fit=crop&w=100&h=100&q=80",
      name: "Rahul Verma",
      action: "referred",
      target: "Ananya Iyer",
      subtext: "Senior SWE @ Microsoft",
      icon: Briefcase,
      iconColor: "text-purple-400",
      iconBg: "bg-purple-500/10",
    },
    {
      avatar: "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=100&h=100&q=80",
      name: "Priya Mehta",
      action: "scored 95% in",
      target: "Resume Studio",
      subtext: "Google XYZ Formula Verified",
      icon: FileText,
      iconColor: "text-[#4FD1C5]",
      iconBg: "bg-[#4FD1C5]/10",
    },
    {
      avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=100&h=100&q=80",
      name: "Arjun Nair",
      action: "completed workshop on",
      target: "System Design",
      subtext: "100% Free Skills Exchange",
      icon: GraduationCap,
      iconColor: "text-amber-400",
      iconBg: "bg-amber-500/10",
    },
    {
      avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=100&h=100&q=80",
      name: "Neha Sharma",
      action: "shared a",
      target: "recommendation",
      subtext: "12m ago • Mumbai",
      icon: Star,
      iconColor: "text-blue-400",
      iconBg: "bg-blue-500/10",
    }
  ];

  return (
    <div className="min-h-screen bg-white text-[#0F172A] font-sans antialiased overflow-x-hidden">
      <HomepageNavbar />

      <main>
        {/* ==================================================
            SECTION 1 — HERO (DARK NAVY THEME)
            ================================================== */}
        <section className="relative pt-32 pb-16 md:pt-40 md:pb-20 flex items-center bg-[#020617] text-white overflow-hidden">
          {/* Ambient Lighting Glows */}
          <div className="absolute top-0 right-[-10%] w-[55%] h-[55%] bg-[#4FD1C5]/10 rounded-full blur-[130px] pointer-events-none" />
          <div className="absolute bottom-[10%] left-[-10%] w-[45%] h-[45%] bg-[#0A1B5C]/40 rounded-full blur-[150px] pointer-events-none" />

          {/* Tech Gridlines */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff03_1px,transparent_1px),linear-gradient(to_bottom,#ffffff03_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

          <div className="container mx-auto px-6 max-w-6xl relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">

              {/* Left Column */}
              <div className="lg:col-span-6 space-y-5 sm:space-y-8 text-center lg:text-left flex flex-col items-center lg:items-start">

                {/* Highlighted Tagline Capsule Badge */}


                {/* Joined Badge */}
                <div className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-white/5 border border-white/10 text-neutral-300 text-[11px] sm:text-xs md:text-sm font-semibold backdrop-blur-sm shadow-inner">
                  <div className="flex -space-x-2 mr-0.5 shrink-0">
                    {[
                      "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=80&h=80&q=80",
                      "https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?auto=format&fit=crop&w=80&h=80&q=80",
                      "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=80&h=80&q=80"
                    ].map((src, idx) => (
                      <div
                        key={idx}
                        className="h-5 w-5 sm:h-6 sm:w-6 rounded-full border-2 border-[#020617] bg-neutral-800 overflow-hidden animate-in fade-in"
                      >
                        <img
                          src={src}
                          alt="avatar"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                  <span className="text-neutral-400 font-medium text-left">
                    Membership strictly limited to <span className="text-white font-bold">vetted professionals</span>
                  </span>
                </div>

                {/* Main Headline */}
                <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-normal leading-[1.12] text-white font-[family-name:var(--font-playfair)]">
                  Exclusive Community for<br />
                  <span className="bg-gradient-to-r from-[#4FD1C5] to-[#26c6da] bg-clip-text text-transparent font-black">
                    Corporate Professionals.
                  </span>
                </h1>

                {/* Subheadline */}
                <p className="text-sm md:text-base text-slate-300 max-w-2xl font-normal leading-relaxed tracking-wide animate-fade-in">
                  The private network engineered for verified corporate professionals. Discover curated <strong className="text-white font-semibold">Jobs with direct insider referrals</strong>, optimize applications in our <strong className="text-white font-semibold">Interactive Resume Studio</strong>, and level up with <strong className="text-white font-semibold">100% Free Skills Development</strong>. Connect with trusted peers for verified <strong className="text-white font-semibold">flatmate searching</strong>, high-signal <strong className="text-white font-semibold">recommendations</strong>, and safe <strong className="text-white font-semibold">peer-to-peer buying and selling</strong>.
                </p>

                {/* 3 Core Pillars Highlight Pills */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                  <Link
                    href="/jobs"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 backdrop-blur-sm transition-all hover:border-[#4FD1C5]/40 hover:-translate-y-0.5"
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[#4FD1C5]" />
                    <span>Curated Jobs & Referrals</span>
                  </Link>
                  <Link
                    href="/jobs/resume/studio"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 backdrop-blur-sm transition-all hover:border-[#4FD1C5]/40 hover:-translate-y-0.5"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#4FD1C5]" />
                    <span>ATS Resume Studio</span>
                  </Link>
                  <Link
                    href="/skills-development"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 backdrop-blur-sm transition-all hover:border-[#4FD1C5]/40 hover:-translate-y-0.5"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-[#4FD1C5]" />
                    <span>Free Skills Exchange</span>
                  </Link>
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center lg:justify-start gap-3 sm:gap-3.5 pt-1 w-full sm:w-auto">
                  <Link href="/signup" className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      className="w-full sm:w-auto bg-[#0A1B5C] hover:bg-[#0A1B5C]/90 text-white font-bold text-sm uppercase tracking-wider px-8 py-5 sm:py-6 rounded-2xl transition-all shadow-xl shadow-[#0A1B5C]/15 hover:-translate-y-0.5 border-none"
                    >
                      Request Access
                    </Button>
                  </Link>
                  <Link href="/jobs" className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full sm:w-auto border-[#4FD1C5]/30 hover:bg-[#4FD1C5]/10 text-white font-bold text-sm uppercase tracking-wider px-7 py-5 sm:py-6 rounded-2xl backdrop-blur-sm hover:border-[#4FD1C5]/60 transition-all hover:-translate-y-0.5 bg-white/5"
                    >
                      <Briefcase className="mr-2 h-4 w-4 text-[#4FD1C5]" /> Explore Jobs & Studio
                    </Button>
                  </Link>
                </div>

                {/* <div className="inline-flex items-center px-4 py-2 rounded-full bg-[#4FD1C5]/10 border border-[#4FD1C5]/20 text-[#4FD1C5] text-xs font-semibold tracking-wide backdrop-blur-sm w-fit shadow-[0_0_15px_rgba(79,209,197,0.15)]">
                  <span className="relative flex h-2 w-2 mr-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4FD1C5] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#4FD1C5]"></span>
                  </span>
                  The private enclave for verified professionals
                </div> */}
              </div>

              {/* Right Column - Trust Graph & Floating Mockups */}
              <div className="lg:col-span-6 relative w-full h-[450px] flex items-center justify-center">

                {/* SVG connection structure */}
                <div className="absolute inset-0 z-0 opacity-80 pointer-events-none">
                  <svg className="w-full h-full" viewBox="0 0 500 500" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="250" cy="250" r="200" stroke="#4FD1C5" strokeWidth="0.5" strokeDasharray="4 8" className="opacity-15 animate-rotate-orbit-slow origin-center" />
                    <circle cx="250" cy="250" r="140" stroke="#4FD1C5" strokeWidth="0.5" className="opacity-10 animate-rotate-orbit-fast origin-center" />
                    <circle cx="250" cy="250" r="80" stroke="#4FD1C5" strokeWidth="1" strokeDasharray="2 4" className="opacity-25" />

                    <circle cx="250" cy="250" r="24" fill="#FFFFFF" stroke="#4FD1C5" strokeWidth="1.5" className="drop-shadow-[0_0_20px_rgba(79,209,197,0.4)]" />
                    <image href="/favicon.png" x="238" y="238" height="24" width="24" />

                    <line x1="250" y1="250" x2="110" y2="150" stroke="#4FD1C5" strokeWidth="0.5" className="opacity-20" />
                    <line x1="250" y1="250" x2="380" y2="130" stroke="#4FD1C5" strokeWidth="0.5" className="opacity-20" />
                    <line x1="250" y1="250" x2="190" y2="390" stroke="#4FD1C5" strokeWidth="0.5" className="opacity-20" />
                    <line x1="250" y1="250" x2="330" y2="360" stroke="#4FD1C5" strokeWidth="0.5" className="opacity-20" />
                    <line x1="250" y1="250" x2="410" y2="290" stroke="#4FD1C5" strokeWidth="0.5" className="opacity-20" />
                  </svg>
                </div>
                {/* Floating Elements (Scaled on mobile to prevent overlapping) */}
                <div className="absolute inset-0 z-10 scale-[0.8] min-[380px]:scale-[0.85] sm:scale-100 transition-all origin-center pointer-events-none">
                  {/* Neha Sharma Profile */}
                  <div className="pointer-events-auto absolute top-4 right-4 sm:top-8 sm:right-16 z-20 animate-float-slow bg-[#020617]/80 border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full overflow-hidden border border-[#4FD1C5] shrink-0">
                      <img src="https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=100&h=100&q=80" alt="Neha Sharma" className="h-full w-full object-cover" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white flex items-center gap-1">
                        Neha Sharma
                        <CheckCircle2 className="h-3 w-3 fill-[#4FD1C5] text-[#020617] stroke-2" />
                      </div>
                      <div className="text-[9px] text-neutral-400 font-semibold">Verified Microsoft Employee</div>
                    </div>
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-[#4FD1C5] text-[#020617] rounded-full p-0.5 border border-[#020617] flex items-center justify-center shadow-lg">
                      <Check className="h-2 w-2 stroke-[3]" />
                    </div>
                  </div>

                  {/* Card 5: Free Skills */}
                  <div className="pointer-events-auto absolute top-28 right-1 sm:top-36 sm:right-8 z-10 animate-float-medium bg-[#020617]/80 border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                      <GraduationCap className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white">Mastered System Design</div>
                      <div className="text-[9px] text-amber-400 font-semibold">100% free peer upskilling <span className="h-1.5 w-1.5 bg-amber-400 rounded-full inline-block"></span></div>
                    </div>
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-amber-400 text-[#020617] rounded-full p-0.5 border border-[#020617] flex items-center justify-center shadow-lg">
                      <Check className="h-2 w-2 stroke-[3]" />
                    </div>
                  </div>

                  {/* Card 1: Resume Studio */}
                  <div className="pointer-events-auto absolute top-20 left-2 sm:top-24 sm:left-6 z-10 animate-float-medium bg-[#020617]/80 border border-[#4FD1C5]/30 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-[0_0_25px_rgba(79,209,197,0.15)] flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-[#4FD1C5]/10 border border-[#4FD1C5]/20 flex items-center justify-center text-[#4FD1C5] shrink-0">
                      <FileText className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white">ATS Score 95/100</div>
                      <div className="text-[9px] text-[#4FD1C5] font-semibold">Google XYZ formula verified <span className="h-1.5 w-1.5 bg-[#4FD1C5] rounded-full inline-block"></span></div>
                    </div>
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-[#4FD1C5] text-[#020617] rounded-full p-0.5 border border-[#020617] flex items-center justify-center shadow-lg">
                      <Check className="h-2 w-2 stroke-[3]" />
                    </div>
                  </div>

                  {/* Card 2: Flatmate Match */}
                  <div className="pointer-events-auto absolute top-[48%] left-[-1.5rem] sm:top-[52%] sm:left-8 z-10 animate-float-slow bg-[#020617]/80 border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white">Flatmate matched</div>
                      <div className="text-[9px] text-indigo-400 font-semibold">found nearby <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full inline-block"></span></div>
                    </div>
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-indigo-400 text-[#020617] rounded-full p-0.5 border border-[#020617] flex items-center justify-center shadow-lg">
                      <Check className="h-2 w-2 stroke-[3]" />
                    </div>
                  </div>

                  {/* Card 3: Recommendation */}
                  <div className="pointer-events-auto absolute bottom-[26%] right-2 sm:bottom-[32%] sm:right-6 z-10 animate-float-medium bg-[#020617]/80 border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3">
                    <div className="flex -space-x-2 shrink-0">
                      <img src="https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=80&h=80&q=80" alt="avatar" className="h-8 w-8 rounded-full border-2 border-[#020617] shrink-0 object-cover" />
                      <img src="https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=80&h=80&q=80" alt="avatar" className="h-8 w-8 rounded-full border-2 border-[#020617] shrink-0 object-cover" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white flex items-center gap-1">
                        Recommendation
                      </div>
                      <div className="text-[9px] text-rose-400 font-semibold">shared <span className="h-1.5 w-1.5 bg-rose-400 rounded-full inline-block"></span></div>
                    </div>
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-rose-400 text-[#020617] rounded-full p-0.5 border border-[#020617] flex items-center justify-center shadow-lg">
                      <Check className="h-2 w-2 stroke-[3]" />
                    </div>
                  </div>

                  {/* Card 4: Referral */}
                  <div className="pointer-events-auto absolute bottom-4 left-[20%] sm:bottom-10 sm:left-[35%] z-10 animate-float-slow bg-[#020617]/80 border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full overflow-hidden border border-white/10 shrink-0">
                      <img src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=100&h=100&q=80" alt="avatar" className="h-full w-full object-cover" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white">Referred for SWE</div>
                      <div className="text-[9px] text-purple-400 font-semibold">Google L5 via insider <span className="h-1.5 w-1.5 bg-purple-400 rounded-full inline-block"></span></div>
                    </div>
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-purple-400 text-[#020617] rounded-full p-0.5 border border-[#020617] flex items-center justify-center shadow-lg">
                      <Check className="h-2 w-2 stroke-[3]" />
                    </div>
                  </div>
                </div>

              </div>

            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 2 — TRUSTED BY (MARQUEE)
            ================================================== */}
        <section className="py-14 bg-[#020617] border-y border-white/5 overflow-hidden relative">
          <div className="container mx-auto px-6 max-w-6xl flex flex-col md:flex-row items-center justify-between gap-8 md:gap-12 relative z-10">
            <span className="text-xs font-bold uppercase tracking-widest text-neutral-500 whitespace-nowrap">
              Our members lead at
            </span>

            {/* Horizontal Marquee Scrolling */}
            <div className="flex-1 overflow-hidden relative flex items-center">
              <div className="flex animate-marquee space-x-12 select-none items-center">

                {/* Brand Logos */}
                {[
                  { name: "Microsoft", domain: "microsoft.com" },
                  { name: "Google", domain: "google.com" },
                  { name: "Amazon", domain: "amazon.com" },
                  { name: "TCS", domain: "www.tcs.com" },
                  { name: "Infosys", domain: "infosys.com" },
                  { name: "Deloitte", domain: "deloitte.com" }
                ].map((logo, index) => (
                  <div key={`logo-1-${index}`} className="flex items-center gap-2 grayscale opacity-40 hover:opacity-100 hover:grayscale-0 transition duration-300">
                    <div className="h-7 w-7 rounded bg-white flex items-center justify-center p-1">
                      <img
                        src={getGoogleFaviconUrl(logo.domain, 64)}
                        alt={logo.name}
                        className="h-full w-full object-contain"
                        onError={(e) => {
                          handleFaviconError(e);
                        }}
                      />
                    </div>
                    <span className="text-base font-bold text-white tracking-tight">{logo.name}</span>
                  </div>
                ))}

                {/* Duplicated for Loop */}
                {[
                  { name: "Microsoft", domain: "microsoft.com" },
                  { name: "Google", domain: "google.com" },
                  { name: "Amazon", domain: "amazon.com" },
                  { name: "TCS", domain: "www.tcs.com" },
                  { name: "Infosys", domain: "infosys.com" },
                  { name: "Deloitte", domain: "deloitte.com" }
                ].map((logo, index) => (
                  <div key={`logo-2-${index}`} className="flex items-center gap-2 grayscale opacity-40 hover:opacity-100 hover:grayscale-0 transition duration-300">
                    <div className="h-7 w-7 rounded bg-white flex items-center justify-center p-1">
                      <img
                        src={getGoogleFaviconUrl(logo.domain, 64)}
                        alt={logo.name}
                        className="h-full w-full object-contain"
                        onError={(e) => {
                          handleFaviconError(e);
                        }}
                      />
                    </div>
                    <span className="text-base font-bold text-white tracking-tight">{logo.name}</span>
                  </div>
                ))}

              </div>
            </div>

          </div>
        </section>

        {/* ==================================================
            SECTION 3 — WHY NOW (LIGHT BACKGROUND COMPARISON)
            ================================================== */}
        <section className="py-16 bg-[#020617] relative overflow-hidden border-b border-white/5">
          {/* Subtle grid background */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff01_1px,transparent_1px),linear-gradient(to_bottom,#ffffff01_1px,transparent_1px)] bg-[size:3rem_3rem] pointer-events-none" />
          <div className="absolute top-1/2 left-1/4 w-[400px] h-[400px] bg-[#4FD1C5]/5 rounded-full blur-[120px] pointer-events-none" />

          <div className="container mx-auto px-6 max-w-6xl relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

              {/* Left Side */}
              <div className="lg:col-span-5 space-y-5 text-center lg:text-left flex flex-col items-center lg:items-start">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
                  Why Now
                </div>

                <h2 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight font-[family-name:var(--font-playfair)]">
                  AI is breaking<br />
                  digital <span className="bg-gradient-to-r from-[#4FD1C5] to-[#26c6da] bg-clip-text text-transparent font-black">trust.</span>
                </h2>

                <div className="space-y-4">
                  <p className="text-slate-400 leading-relaxed font-normal text-sm md:text-base">
                    Public networks are noisy and compromised. Vouchins is a private sanctuary that actively prevents fraud, scams, and unsolicited outreach.
                  </p>
                  <p className="text-slate-400 leading-relaxed font-normal text-sm md:text-base">
                    By anchoring interactions to verified corporate identities, Vouchins provides an exclusive infrastructure that brings prestige and accountability back to professional networking.
                  </p>
                </div>
              </div>

              {/* Right Side - Comparison Grid */}
              <div className="lg:col-span-7 flex flex-col md:flex-row items-stretch justify-center gap-6 relative">

                {/* Problems Card */}
                <div className="w-full bg-[#0d1527]/80 border border-red-500/10 rounded-3xl p-6 md:p-8 shadow-[0_0_30px_rgba(239,68,68,0.02)] space-y-6 flex flex-col justify-between hover:border-red-500/20 transition-all duration-300">
                  <div>
                    <div className="text-red-400 font-extrabold text-xs uppercase tracking-wider mb-4 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse"></span>
                      Problem today
                    </div>
                    <ul className="space-y-5">
                      {[
                        { name: "Fake Profiles", icon: User },
                        { name: "Scams & Fraud", icon: AlertTriangle },
                        { name: "Anonymous Listings", icon: EyeOff },
                        { name: "No Accountability", icon: ShieldAlert }
                      ].map((item, idx) => (
                        <li key={idx} className="flex items-center justify-between py-0.5">
                          <div className="flex items-center gap-3">
                            <span className="h-8 w-8 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center shrink-0">
                              <item.icon className="h-4 w-4" />
                            </span>
                            <span className="text-[13px] font-semibold text-slate-300">{item.name}</span>
                          </div>
                          <X className="h-4 w-4 text-red-500/50 font-bold" />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Arrow Connector */}
                <div className="hidden md:flex shrink-0 h-10 w-10 items-center justify-center bg-[#09112E] border border-white/10 shadow-lg rounded-full z-10 text-neutral-400 self-center">
                  <ArrowRight className="h-5 w-5 text-[#4FD1C5]" />
                </div>

                {/* Solutions Card */}
                <div className="w-full bg-[#0d1527]/80 border border-emerald-500/10 rounded-3xl p-6 md:p-8 shadow-[0_0_30px_rgba(16,185,129,0.02)] space-y-6 flex flex-col justify-between hover:border-emerald-500/20 transition-all duration-300">
                  <div>
                    <div className="text-emerald-400 font-extrabold text-xs uppercase tracking-wider mb-4 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      With Vouchins
                    </div>
                    <ul className="space-y-5">
                      {[
                        { name: "Work-Email Access Checks", icon: UserCheck },
                        { name: "Higher-Context Interactions", icon: Handshake },
                        { name: "Safer Exchange Practices", icon: ShieldCheck },
                        { name: "Member Accountability", icon: Scale }
                      ].map((item, idx) => (
                        <li key={idx} className="flex items-center justify-between py-0.5">
                          <div className="flex items-center gap-3">
                            <span className="h-8 w-8 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                              <item.icon className="h-4 w-4" />
                            </span>
                            <span className="text-[13px] font-semibold text-slate-300">{item.name}</span>
                          </div>
                          <Check className="h-4 w-4 text-emerald-600 font-bold" />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

              </div>

            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 4 — FEATURE BENTO GRID (LIGHT BG)
            ================================================== */}
        <section className="py-16 bg-[#F8FAF9] border-t border-neutral-200/50" id="how-it-works">
          <div className="container mx-auto px-6 max-w-6xl">

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">

              {/* Left Column - Header info */}
              <div className="xl:col-span-3 space-y-4 text-center xl:text-left flex flex-col items-center xl:items-start">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A1B5C]/5 text-[#0A1B5C] text-xs font-bold uppercase tracking-wider">
                  What you can do
                </div>
                <h2 className="text-3xl font-extrabold tracking-tight text-[#020617] leading-tight font-[family-name:var(--font-playfair)]">
                  Everything you need.<br />
                  In a <span className="text-[#0A1B5C] font-black">verified</span> network.
                </h2>
              </div>

              {/* Right Column - Responsive grid instead of scroll */}
              <div className="xl:col-span-9 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

                {/* Card 1: Jobs & Referrals */}
                <Link
                  href="/jobs"
                  className="group w-full bg-white border border-neutral-200/60 hover:border-purple-300 rounded-2xl p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 flex flex-col items-center text-center space-y-3.5 relative overflow-hidden"
                >
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-purple-50 text-[10px] font-bold text-purple-600 border border-purple-100 flex items-center gap-1">
                    <Sparkles className="h-2.5 w-2.5" /> Direct Reqs
                  </div>
                  <div className="h-10 w-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs md:text-sm font-extrabold text-[#0F172A] leading-snug group-hover:text-purple-600 transition-colors">
                      Curated Jobs & Referrals
                    </h3>
                    <p className="text-[10.5px] md:text-xs text-neutral-500 font-light leading-relaxed">
                      Access live ATS requisitions and connect directly with verified insiders for referrals at top tech firms.
                    </p>
                  </div>
                </Link>

                {/* Card 2: Resume Studio */}
                <Link
                  href="/jobs/resume/studio"
                  className="group w-full bg-white border border-neutral-200/60 hover:border-[#4FD1C5]/50 rounded-2xl p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 flex flex-col items-center text-center space-y-3.5 relative overflow-hidden"
                >
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#4FD1C5]/10 text-[10px] font-bold text-[#0D9488] border border-[#4FD1C5]/20 flex items-center gap-1">
                    <Sparkles className="h-2.5 w-2.5" /> ATS Scored
                  </div>
                  <div className="h-10 w-10 rounded-full bg-[#4FD1C5]/15 text-[#0D9488] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs md:text-sm font-extrabold text-[#0F172A] leading-snug group-hover:text-[#0D9488] transition-colors">
                      Interactive Resume Studio
                    </h3>
                    <p className="text-[10.5px] md:text-xs text-neutral-500 font-light leading-relaxed">
                      Score and optimize your resume in real time using the Google XYZ formula and live ATS benchmarks.
                    </p>
                  </div>
                </Link>

                {/* Card 3: Free Skills Development */}
                <Link
                  href="/skills-development"
                  className="group w-full bg-white border border-neutral-200/60 hover:border-amber-300 rounded-2xl p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 flex flex-col items-center text-center space-y-3.5 relative overflow-hidden"
                >
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-amber-50 text-[10px] font-bold text-amber-700 border border-amber-100 flex items-center gap-1">
                    <Sparkles className="h-2.5 w-2.5" /> 100% Free
                  </div>
                  <div className="h-10 w-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs md:text-sm font-extrabold text-[#0F172A] leading-snug group-hover:text-amber-700 transition-colors">
                      Free Skills Development
                    </h3>
                    <p className="text-[10.5px] md:text-xs text-neutral-500 font-light leading-relaxed">
                      Exchange knowledge and learn in-demand tech skills through peer workshops and verified community courses.
                    </p>
                  </div>
                </Link>

                {/* Card 4: Buy & Sell Safely */}
                <Link
                  href="/corporate-marketplace"
                  className="group w-full bg-white border border-neutral-200/60 hover:border-emerald-300 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col items-center text-center space-y-3.5"
                >
                  <div className="h-10 w-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <ShoppingCart className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs md:text-sm font-extrabold text-[#0F172A] leading-snug group-hover:text-emerald-700 transition-colors">
                      Corporate Marketplace
                    </h3>
                    <p className="text-[10.5px] md:text-xs text-neutral-500 font-light leading-relaxed">
                      Exchange vehicles, electronics, and assets safely in a high-trust network of corporate colleagues.
                    </p>
                  </div>
                </Link>

                {/* Card 5: Find Flatmates You Can Trust */}
                <Link
                  href="/flatmates-in-hyderabad"
                  className="group w-full bg-white border border-neutral-200/60 hover:border-blue-300 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col items-center text-center space-y-3.5"
                >
                  <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <HomeIcon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs md:text-sm font-extrabold text-[#0F172A] leading-snug group-hover:text-blue-700 transition-colors">
                      Premium Living Spaces
                    </h3>
                    <p className="text-[10.5px] md:text-xs text-neutral-500 font-light leading-relaxed">
                      Find verified flatmates and premium rentals near corporate hubs without brokers or scams.
                    </p>
                  </div>
                </Link>

                {/* Card 6: Recommendations That Matter */}
                <Link
                  href="/trusted-recommendations"
                  className="group w-full bg-white border border-neutral-200/60 hover:border-indigo-300 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col items-center text-center space-y-3.5"
                >
                  <div className="h-10 w-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Star className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs md:text-sm font-extrabold text-[#0F172A] leading-snug group-hover:text-indigo-700 transition-colors">
                      Vetted Recommendations
                    </h3>
                    <p className="text-[10.5px] md:text-xs text-neutral-500 font-light leading-relaxed">
                      High-signal professional recommendations, doctor endorsements, and vendor reviews from verified peers.
                    </p>
                  </div>
                </Link>

              </div>

            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 4.25 — WHY CORPORATE EMAIL
            ================================================== */}
        <section className="py-16 bg-[#090f24] relative overflow-hidden border-b border-white/5">
          <div className="absolute top-0 right-1/4 w-[300px] h-[300px] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="container mx-auto px-6 max-w-6xl relative z-10">
            <div className="space-y-4 text-center mb-12 flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
                Why Corporate Email
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight">
                Not just an email check.<br />
                <span className="bg-gradient-to-r from-[#4FD1C5] to-[#26c6da] bg-clip-text text-transparent font-black">Inherited trust.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 items-stretch justify-center gap-6">
              {/* Column 1 */}
              <div className="group w-full bg-[#0d1527]/60 border border-white/10 rounded-3xl p-6 md:p-8 hover:border-[#4FD1C5]/30 hover:shadow-[0_0_35px_rgba(79,209,197,0.08)] transition-all duration-500 flex flex-col items-start space-y-5">
                <div className="h-10 w-10 rounded-xl bg-[#4FD1C5]/10 text-[#4FD1C5] flex items-center justify-center shrink-0 border border-[#4FD1C5]/20 group-hover:scale-105 transition-transform duration-300">
                  <Fingerprint className="h-5 w-5" />
                </div>
                <div className="space-y-2 text-left">
                  <h3 className="text-white font-bold text-lg tracking-tight">A Clearer Access Signal</h3>
                  <p className="text-slate-400 text-sm leading-relaxed font-light">
                    A successful work-email check confirms access to a supported corporate domain
                    at that moment. It does not reveal an employer&apos;s screening process and is not
                    an identity, employment-history, criminal, or financial background check.
                  </p>
                </div>
              </div>

              {/* Column 2 */}
              <div className="group w-full bg-[#0d1527]/60 border border-white/10 rounded-3xl p-6 md:p-8 hover:border-[#4FD1C5]/30 hover:shadow-[0_0_35px_rgba(79,209,197,0.08)] transition-all duration-500 flex flex-col items-start space-y-5">
                <div className="h-10 w-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0 border border-purple-500/20 group-hover:scale-105 transition-transform duration-300">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="space-y-2 text-left">
                  <h3 className="text-white font-bold text-lg tracking-tight">Professional-Domain Context</h3>
                  <p className="text-slate-400 text-sm leading-relaxed font-light">
                    A corporate-domain check creates a stronger accountability signal than an
                    unrestricted public email signup, but members should still verify claims and
                    use appropriate precautions before relying on another person.
                  </p>
                </div>
              </div>

              {/* Column 3 */}
              <div className="group w-full bg-[#0d1527]/60 border border-white/10 rounded-3xl p-6 md:p-8 hover:border-[#4FD1C5]/30 hover:shadow-[0_0_35px_rgba(79,209,197,0.08)] transition-all duration-500 flex flex-col items-start space-y-5">
                <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20 group-hover:scale-105 transition-transform duration-300">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div className="space-y-2 text-left">
                  <h3 className="text-white font-bold text-lg tracking-tight">Why It Matters to Recruiters</h3>
                  <p className="text-slate-400 text-sm leading-relaxed font-light">
                    For HR teams and staffing agencies, a completed work-email check adds
                    professional-domain context before a conversation begins. It does not verify
                    identity, qualifications, employment history, or background, so normal
                    recruiting checks remain essential.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 4.5 — SECURITY & PRIVACY ASSURANCE
            ================================================== */}
        <section className="py-16 bg-white border-t border-neutral-200/50">
          <div className="container mx-auto px-6 max-w-6xl">
            <div className="bg-[#0F172A] rounded-[2.5rem] p-8 md:p-12 text-white relative overflow-hidden shadow-2xl">
              {/* Glows */}
              <div className="absolute top-0 right-0 w-[40%] h-[40%] bg-[#4FD1C5]/10 rounded-full blur-[80px] pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-[30%] h-[30%] bg-blue-500/10 rounded-full blur-[80px] pointer-events-none" />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
                {/* Left Side */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4FD1C5]/10 border border-[#4FD1C5]/20 text-[#4FD1C5] text-xs font-bold uppercase tracking-wider">
                    <ShieldCheck className="h-3.5 w-3.5" /> 100% Private & Confidential
                  </div>
                  <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
                    Discreet Verification.<br />
                    Total Privacy.
                  </h2>
                  <p className="text-neutral-400 font-light text-sm md:text-base leading-relaxed">
                    Vouchins is engineered for complete professional privacy. Your corporate email is only used once to confirm your workplace domain. Verification is entirely discreet, confidential, and invisible to others.
                  </p>
                </div>

                {/* Right Side - Features Grid */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                    <div className="h-8 w-8 rounded-lg bg-[#4FD1C5]/10 text-[#4FD1C5] flex items-center justify-center">
                      <Shield className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-extrabold text-sm text-white">Firewall-Compliant Mail</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed font-light">
                      Emails are sent via SPF, DKIM, and DMARC compliance standards. Our OTP codes are fully compliant with corporate spam gateways and land safely without raising internal flags.
                    </p>
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                    <div className="h-8 w-8 rounded-lg bg-[#4FD1C5]/10 text-[#4FD1C5] flex items-center justify-center">
                      <Users className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-extrabold text-sm text-white">Zero IT or System Logs</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed font-light">
                      Verification operates strictly outside your company&apos;s IT infrastructure. Vouchins has no access to your Active Directory, single sign-on (SSO), Slack, or HR databases. No system logs are generated.
                    </p>
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                    <div className="h-8 w-8 rounded-lg bg-[#4FD1C5]/10 text-[#4FD1C5] flex items-center justify-center">
                      <EyeOff className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-extrabold text-sm text-white">100% Blind Anonymity</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed font-light">
                      Your corporate email address is encrypted and hashed. It is never stored in plaintext and is never displayed on your profile or posts. You control your visibility.
                    </p>
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                    <div className="h-8 w-8 rounded-lg bg-[#4FD1C5]/10 text-[#4FD1C5] flex items-center justify-center">
                      <Scale className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-extrabold text-sm text-white">No Spam or Work Inbox Contact</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed font-light">
                      Your work email is only used once to verify your domain. We will never send marketing newsletters, social updates, or notifications to your corporate inbox.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 5 — LIVE IN THE COMMUNITY
            ================================================== */}
        <section className="py-16 bg-[#020617] text-white relative overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#4FD1C5]/5 rounded-full blur-[110px] pointer-events-none" />

          <div className="container mx-auto px-6 max-w-6xl relative z-10 flex flex-col md:flex-row items-center justify-between gap-12">

            {/* Left Content */}
            <div className="space-y-4 text-center md:text-left max-w-sm shrink-0 flex flex-col items-center md:items-start mx-auto md:mx-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white/5 text-[#4FD1C5] text-xs font-bold uppercase tracking-wider">
                Live in the community
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
                Real people.<br />
                Real interactions.
              </h2>
            </div>

            {/* Carousel horizontal scrolling activities */}
            <div className="flex-1 w-full flex items-center gap-6 overflow-hidden">
              <div className="flex gap-4 animate-marquee select-none hover:[animation-play-state:paused] cursor-pointer">

                {activities.map((act, index) => (
                  <div key={`live-card-1-${index}`} className="bg-[#0b132b]/80 border border-white/10 p-5 rounded-2xl flex items-center gap-4 shrink-0 w-[300px] hover:border-white/20 transition-all hover:bg-[#0b132b]/95">
                    <div className="h-10 w-10 rounded-full overflow-hidden border border-[#4FD1C5]/20 shrink-0">
                      <img src={act.avatar} alt={act.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="text-left space-y-1">
                      <div className="text-[13px] font-semibold text-white leading-snug">
                        {act.name} <span className="font-normal text-neutral-400">{act.action}</span> <span className="font-semibold text-white">{act.target}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                        <span className={`inline-flex items-center justify-center p-1 rounded-md ${act.iconBg} ${act.iconColor}`}>
                          <act.icon className="h-3.5 w-3.5" />
                        </span>
                        <span>{act.subtext}</span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Duplicated for smooth loop */}
                {activities.map((act, index) => (
                  <div key={`live-card-2-${index}`} className="bg-[#0b132b]/80 border border-white/10 p-5 rounded-2xl flex items-center gap-4 shrink-0 w-[300px] hover:border-white/20 transition-all hover:bg-[#0b132b]/95">
                    <div className="h-10 w-10 rounded-full overflow-hidden border border-[#4FD1C5]/20 shrink-0">
                      <img src={act.avatar} alt={act.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="text-left space-y-1">
                      <div className="text-[13px] font-semibold text-white leading-snug">
                        {act.name} <span className="font-normal text-neutral-400">{act.action}</span> <span className="font-semibold text-white">{act.target}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                        <span className={`inline-flex items-center justify-center p-1 rounded-md ${act.iconBg} ${act.iconColor}`}>
                          <act.icon className="h-3.5 w-3.5" />
                        </span>
                        <span>{act.subtext}</span>
                      </div>
                    </div>
                  </div>
                ))}

              </div>

              {/* Inline navigation next arrow matching mockup */}
              <div className="hidden md:flex h-10 w-10 shrink-0 items-center justify-center border border-white/10 rounded-full hover:bg-white/5 transition cursor-pointer text-white">
                <ArrowRight className="h-5 w-5" />
              </div>
            </div>

          </div>
        </section>

        {/* ==================================================
            SECTION 6 — STATS
            ================================================== */}
        {/* <section className="py-20 bg-slate-50/90 border-y border-neutral-200/40 text-center">
          <div className="container mx-auto px-6 max-w-6xl">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">

              <div className="space-y-2 md:border-r border-neutral-200/80 last:border-r-0 py-2">
                <div className="text-4xl md:text-5xl font-black text-[#0A1B5C] tracking-tight">170+</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Verified early users</div>
              </div>

              <div className="space-y-2 md:border-r border-neutral-200/80 last:border-r-0 py-2">
                <div className="text-4xl md:text-5xl font-black text-[#0A1B5C] tracking-tight">2,000+</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Community interest validations</div>
              </div>

              <div className="space-y-2 md:border-r border-neutral-200/80 last:border-r-0 py-2">
                <div className="text-4xl md:text-5xl font-black text-[#0A1B5C] tracking-tight">100%</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Organic growth</div>
              </div>

              <div className="space-y-2 md:border-r border-neutral-200/80 last:border-r-0 py-2">
                <div className="text-4xl md:text-5xl font-black text-[#0A1B5C] tracking-tight">0</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Anonymous profiles Tolerated</div>
              </div>

            </div>
          </div>
        </section> */}

        {/* ==================================================
            SECTION 6.5 — FOR RECRUITERS
            ================================================== */}
        <section className="py-16 bg-slate-50 relative overflow-hidden border-t border-b border-slate-200/50">
          <div className="absolute top-1/2 right-0 w-[300px] h-[300px] bg-[#4FD1C5]/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="container mx-auto px-6 max-w-6xl relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

              {/* Left Side Info */}
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left flex flex-col items-center lg:items-start">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A1B5C]/5 text-[#0A1B5C] text-xs font-bold uppercase tracking-wider">
                  For Recruiters & Companies
                </div>
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-[#020617] leading-tight">
                  Hire from a pool that&apos;s already verified.
                </h2>
                <p className="text-slate-600 font-light text-sm md:text-base leading-relaxed max-w-2xl">
                  Vouchins confirms access to a supported corporate email at verification time.
                  Recruiters can use that signal alongside profiles and peer context, while still
                  conducting their normal candidate, employment, and background checks.
                </p>
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
                  <Link href="/business">
                    <Button
                      size="lg"
                      className="bg-[#0A1B5C] hover:bg-[#0A1B5C]/90 text-white font-bold text-sm uppercase tracking-wider px-8 py-6 rounded-2xl transition-all shadow-xl shadow-[#0A1B5C]/15 hover:-translate-y-0.5 border-none"
                    >
                      For Recruiters & Companies
                    </Button>
                  </Link>
                  <Link href="/recruiter/login">
                    <Button
                      size="lg"
                      variant="outline"
                      className="border-[#0A1B5C]/20 hover:bg-[#0A1B5C]/5 text-[#0A1B5C] font-bold text-sm uppercase tracking-wider px-8 py-6 rounded-2xl transition-all hover:-translate-y-0.5"
                    >
                      Recruiter Login
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Right Side Visual Mockup Card */}
              <div className="lg:col-span-5 w-full flex justify-center">
                <div className="w-full max-w-sm bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xl relative overflow-hidden group hover:shadow-2xl hover:-translate-y-1 transition-all duration-300">
                  {/* Decorative Gradient Line */}
                  <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#4FD1C5] to-[#0A1B5C]" />

                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#0A1B5C]/5 text-[#0A1B5C] flex items-center justify-center font-bold">
                        JD
                      </div>
                      <div>
                        <div className="text-xs text-slate-400 font-medium">Candidate Profile</div>
                        <div className="text-sm font-bold text-slate-900">John Doe</div>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100/60 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      Verified Active
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Current Role</div>
                        <div className="text-xs font-bold text-slate-800">Senior Staff Engineer</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Domain</div>
                        <div className="text-xs font-bold text-indigo-900">@google.com</div>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {[
                        { name: "Work Email Check", desc: "Verification code delivered to a supported domain" },
                        { name: "Professional Context", desc: "Employer context stated by the member" },
                        { name: "Peer Accountability", desc: "Vouches and activity provide additional context" }
                      ].map((item, idx) => (
                        <div key={idx} className="flex gap-3">
                          <CheckCircle2 className="h-4 w-4 text-[#4FD1C5] shrink-0 mt-0.5" />
                          <div>
                            <div className="text-xs font-bold text-slate-900">{item.name}</div>
                            <div className="text-[10px] text-slate-500 font-light">{item.desc}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100 text-center">
                    <span className="text-[9px] text-slate-400 font-light italic">
                      Security & trust inherited directly from enterprise identity credentials.
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 7 — FINAL CTA
            ================================================== */}
        <section className="py-20 bg-gradient-to-b from-[#0A1B5C] to-[#020617] text-white relative overflow-hidden border-b border-white/5">
          <div className="absolute top-0 right-1/2 translate-x-1/2 w-full h-full -z-10 pointer-events-none">
            <div className="absolute top-0 right-1/2 translate-x-1/2 w-[350px] h-[350px] bg-[#4FD1C5]/5 rounded-full blur-[100px]" />
          </div>

          <div className="container mx-auto px-6 max-w-6xl relative z-10 flex flex-col md:flex-row items-center justify-between gap-12 text-center md:text-left">

            {/* Left Content info */}
            <div className="space-y-4 max-w-xl">
              <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Join the <span className="text-[#4FD1C5]">verified</span><br />
                professional network.
              </h2>
              <p className="text-neutral-300 font-light text-sm md:text-base leading-relaxed">
                Be part of a trusted community built for careers, opportunities, and real connections.
              </p>
            </div>

            {/* Right button column */}
            <div className="space-y-4 shrink-0 flex flex-col items-center md:items-end">
              <Link href="/signup">
                <Button
                  size="lg"
                  className="bg-[#4FD1C5] hover:bg-[#4FD1C5]/90 text-[#020617] font-bold text-sm uppercase tracking-wider px-10 py-6.5 rounded-2xl transition-all shadow-xl shadow-[#4FD1C5]/20 flex items-center gap-2 border-none"
                >
                  Request Access <ArrowRight className="h-4.5 w-4.5" />
                </Button>
              </Link>
              <div className="flex justify-center md:justify-end w-full">
                <div className="inline-flex items-center px-4 py-2 rounded-full bg-[#4FD1C5]/10 border border-[#4FD1C5]/20 text-[#4FD1C5] text-xs font-semibold tracking-wide backdrop-blur-sm shadow-[0_0_15px_rgba(79,209,197,0.15)]">
                  <span className="relative flex h-2 w-2 mr-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4FD1C5] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#4FD1C5]"></span>
                  </span>
                  World&apos;s first verified professional network
                </div>
              </div>
            </div>

            {/* Shield vector graphic decoration */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 h-[300px] w-[300px] opacity-10 pointer-events-none hidden lg:block">
              <svg className="w-full h-full" viewBox="0 0 100 100" fill="none" stroke="#4FD1C5" strokeWidth="1.5">
                <path d="M50 15 L80 25 L80 55 C80 75, 65 85, 50 90 C35 85, 20 75, 20 55 L20 25 Z" />
                <image href="/favicon.png" x="38" y="40" height="24" width="24" />
              </svg>
            </div>

          </div>
        </section>
      </main>
    </div>
  );
}
