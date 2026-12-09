"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Menu, X } from "lucide-react";

export function HomepageNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-3 sm:top-4 left-0 right-0 z-50 transition-all duration-300">
      <div className="container mx-auto px-3 sm:px-4 max-w-6xl">
        <nav className="bg-white border border-neutral-200/60 shadow-[0_8px_32px_0_rgba(31,38,135,0.06)] rounded-2xl px-3.5 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            {/* Logo Section */}
            <div className="flex items-center shrink-0">
              <Link href="/" className="hover:opacity-80 transition-opacity shrink-0">
                <Image
                  src="/images/logo.png"
                  alt="Vouchins"
                  width={130}
                  height={36}
                  className="object-contain w-[94px] sm:w-[130px] h-auto"
                  priority
                />
              </Link>
            </div>

            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-8">
              <Link
                href="/how-it-works"
                className="text-sm font-semibold text-neutral-600 hover:text-primary transition-colors"
              >
                How it works
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger className="group flex items-center gap-1 text-sm font-semibold text-neutral-600 outline-none transition-colors hover:text-primary data-[state=open]:text-primary">
                  Products
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="center"
                  sideOffset={24}
                  className="w-[390px] rounded-2xl border border-neutral-200/60 bg-white/95 p-3 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.1)] backdrop-blur-xl"
                >
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 focus:bg-neutral-50/80 hover:bg-neutral-50/80 transition-all duration-200 group/item">
                    <Link href="/login" className="flex items-start gap-4 px-4 py-3">
                      <span>
                        <span className="block text-sm font-bold text-neutral-900 group-hover/item:text-[#0A1B5C] transition-colors">
                          Vouchins Verified Community
                        </span>
                        <span className="mt-1 block text-[13px] text-neutral-500 font-medium leading-snug">
                          Trusted community for verified professionals
                        </span>
                      </span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 focus:bg-neutral-50/80 hover:bg-neutral-50/80 transition-all duration-200 group/item mt-1">
                    <Link href="/jobs" className="flex items-start gap-4 px-4 py-3">
                      <span className="flex-1">
                        <span className="flex items-center gap-2">
                          <span className="block text-sm font-bold text-neutral-900 group-hover/item:text-[#0A1B5C] transition-colors">
                            Vouchins Jobs & Referrals
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[#0A1B5C] text-white">
                            PRO
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-[#0A1B5C]">
                          Curated roles & direct employee referrals
                        </span>
                        <span className="mt-1 block text-[12px] text-neutral-500 font-medium leading-snug">
                          Live ATS requisitions and peer connections at premier tech firms
                        </span>
                      </span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 focus:bg-neutral-50/80 hover:bg-neutral-50/80 transition-all duration-200 group/item mt-1">
                    <Link href="/jobs/resume/studio" className="flex items-start gap-4 px-4 py-3">
                      <span className="flex-1">
                        <span className="flex items-center gap-2">
                          <span className="block text-sm font-bold text-neutral-900 group-hover/item:text-[#0A1B5C] transition-colors">
                            Interactive Resume Studio
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[#4FD1C5] text-[#0A1B5C]">
                            ATS
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-[#0A1B5C]">
                          Google XYZ formula scoring & live ATS benchmarks
                        </span>
                        <span className="mt-1 block text-[12px] text-neutral-500 font-medium leading-snug">
                          Instant feedback, metric-driven bullet rewrites, and PDF exports
                        </span>
                      </span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 focus:bg-neutral-50/80 hover:bg-neutral-50/80 transition-all duration-200 group/item mt-1">
                    <Link href="/skills-development" className="flex items-start gap-4 px-4 py-3">
                      <span className="flex-1">
                        <span className="flex items-center gap-2">
                          <span className="block text-sm font-bold text-neutral-900 group-hover/item:text-[#0A1B5C] transition-colors">
                            Free Skills Development
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-800">
                            FREE
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-[#0A1B5C]">
                          Collaborative peer-to-peer tech upskilling
                        </span>
                        <span className="mt-1 block text-[12px] text-neutral-500 font-medium leading-snug">
                          Master high-demand technologies with verified corporate colleagues
                        </span>
                      </span>
                    </Link>
                  </DropdownMenuItem>
                  {/* <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 focus:bg-neutral-50/80 hover:bg-neutral-50/80 transition-all duration-200 group/item mt-1">
                    <a
                      href="https://warden.vouchins.com"
                      className="flex items-start gap-4 px-4 py-3"
                    >
                      <span className="mt-0.5 rounded-xl bg-gradient-to-br from-[#4FD1C5]/15 to-[#4FD1C5]/5 p-2.5 text-[#2C9A90] shadow-sm ring-1 ring-inset ring-[#4FD1C5]/20 group-hover/item:scale-105 transition-transform">
                        <Fingerprint className="h-5 w-5" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-neutral-900 group-hover/item:text-[#2C9A90] transition-colors">
                          Warden - Agentic Identity Management
                        </span>
                        <span className="mt-1 block text-[13px] text-neutral-500 font-medium leading-snug">
                          Identity infrastructure for autonomous agents
                        </span>
                      </span>
                    </a>
                  </DropdownMenuItem> */}
                </DropdownMenuContent>
              </DropdownMenu>
              <Link
                href="/jobs/list"
                className="text-sm font-semibold text-neutral-600 hover:text-primary transition-colors"
              >
                Find Jobs
              </Link>
              <Link
                href="/privacy"
                className="text-sm font-semibold text-neutral-600 hover:text-primary transition-colors"
              >
                Privacy
              </Link>
              <Link
                href="/blog"
                className="text-sm font-semibold text-neutral-600 hover:text-primary transition-colors"
              >
                Blog
              </Link>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Link href="/login">
                <Button
                  variant="ghost"
                  className="text-[#0A1B5C] font-bold hover:text-[#0A1B5C] hover:bg-neutral-100/80 rounded-xl px-2.5 sm:px-5 h-9 sm:h-10 text-xs sm:text-sm transition-colors"
                >
                  Log in
                </Button>
              </Link>
              <Link href="/jobs/list" className="md:hidden">
                <Button className="bg-[#0A1B5C] hover:bg-[#0A1B5C]/90 text-white font-bold rounded-xl px-3.5 h-9 text-xs shadow-lg shadow-[#0A1B5C]/20 hover:shadow-[#0A1B5C]/30 transition-all active:scale-95 whitespace-nowrap">
                  Find Jobs
                </Button>
              </Link>
              <Link href="/signup" className="hidden md:inline-flex">
                <Button className="bg-[#0A1B5C] hover:bg-[#0A1B5C]/90 text-white font-bold rounded-xl px-6 h-10 text-sm shadow-lg shadow-[#0A1B5C]/20 hover:shadow-[#0A1B5C]/30 transition-all active:scale-95 whitespace-nowrap">
                  Request Access
                </Button>
              </Link>
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-xl border border-neutral-200 text-[#0A1B5C] hover:bg-neutral-100 transition-colors"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden mt-3 pt-3 border-t border-neutral-100 grid grid-cols-2 gap-1.5 pb-1">
              <Link
                href="/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-[#0A1B5C] bg-[#4FD1C5]/15 hover:bg-[#4FD1C5]/25 transition-colors"
              >
                Request Access
              </Link>
              <Link
                href="/jobs/resume/studio"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                Resume Studio
              </Link>
              <Link
                href="/how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                How it works
              </Link>
              <Link
                href="/skills-development"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                Skills Exchange
              </Link>
              <Link
                href="/blog"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                Blog
              </Link>
              <Link
                href="/privacy"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                Privacy
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
