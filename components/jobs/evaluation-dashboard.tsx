'use client';

import React, { useState } from 'react';
import {
  ResumeEvaluation,
  ResumeSuggestion,
  WorkExperienceItem,
} from '@/lib/jobs/types';
import { ScoreGauge } from './score-gauge';
import { PillarBreakdown } from './pillar-breakdown';
import { SuggestionCard } from './suggestion-card';
import { CheckCircle2, AlertTriangle, Undo2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EvaluationDashboardProps {
  evaluation: ResumeEvaluation;
  experience: WorkExperienceItem[];
  onApplySuggestion: (suggestion: ResumeSuggestion) => void;
  onApplyAllSuggestions?: (suggestions: ResumeSuggestion[]) => void;
  onRevertSuggestion?: (suggestion: ResumeSuggestion) => void;
  onRevertAllSuggestions?: (suggestions: ResumeSuggestion[]) => void;
}

export function EvaluationDashboard({
  evaluation,
  experience,
  onApplySuggestion,
  onApplyAllSuggestions,
  onRevertSuggestion,
  onRevertAllSuggestions,
}: EvaluationDashboardProps) {
  const [filter, setFilter] = useState<'all' | 'impact' | 'relevance' | 'brevity'>('all');

  const filteredSuggestions = evaluation.suggestions.filter((s) => {
    if (filter === 'all') return true;
    return s.pillar === filter;
  });

  const appliedCount = evaluation.suggestions.filter((s) => s.applied).length;
  const totalCount = evaluation.suggestions.length;
  const unappliedSuggestions = evaluation.suggestions.filter((s) => !s.applied);
  const unappliedCount = unappliedSuggestions.length;

  const activeRole = experience?.[0]?.roleTitle || evaluation.targetRole;
  const isHealthcareRole =
    /\b(pharmacist|pharmacy|pharm-d|pharmd|clinical|regulatory|healthcare|hospital|medical|nurse|nursing|doctor|physician)\b/i.test(
      activeRole || ''
    );

  return (
    <div className="flex flex-col h-full bg-neutral-50/60 border-r border-neutral-200 overflow-y-auto p-4 sm:p-5 gap-6">
      {/* 1. Readiness Score Gauge */}
      <ScoreGauge
        score={evaluation.overallScore}
        seniority={evaluation.detectedSeniority}
        targetRole={activeRole}
      />

      {/* 1b. Guided Missing Details Prompt (when score < 80 or profile gaps exist) */}
      {evaluation.missingDetails && evaluation.missingDetails.length > 0 && (
        <div className="p-4 rounded-2xl bg-white border border-[#0A1B5C]/15 shadow-[0_12px_28px_-16px_rgba(10,27,92,0.14)] flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-xl bg-[#0A1B5C]/10 flex items-center justify-center text-[#0A1B5C] shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#0A1B5C]">
                  {evaluation.overallScore < 80
                    ? 'Add these details to cross 80+ ATS Score'
                    : 'Optional details to maximize your ATS score'}
                </h4>
                <p className="text-xs text-neutral-600">
                  {evaluation.overallScore < 80
                    ? 'Your resume is missing a few key signals. Fill these in the editor to unlock higher match scores.'
                    : 'Fine-tune these remaining sections to push closer to 95+.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 border-t border-neutral-100">
            {evaluation.missingDetails.map((item) => (
              <div
                key={item.field}
                className="p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-200/70 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-neutral-900">
                    {item.label}
                  </p>
                  <p className="text-xs leading-5 text-neutral-600 mt-0.5">
                    {item.prompt}
                  </p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#4FD1C5]/20 text-[#0A1B5C] text-[11px] font-semibold">
                  +{item.impactPoints} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Detected Seniority & Strengths */}
      <div className="p-4 rounded-2xl bg-white border border-neutral-200/80 shadow-xs flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Target Benchmark
          </span>
          <span className="text-xs font-bold text-[#0A1B5C]">
            {activeRole}
          </span>
        </div>

        <div className="flex flex-col gap-1.5 pt-2 border-t border-neutral-100">
          <span className="text-[11px] font-semibold text-neutral-700">Key Strengths Detected:</span>
          <div className="flex flex-col gap-1">
            {evaluation.strengths.map((str, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-xs text-neutral-600">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{str}</span>
              </div>
            ))}
          </div>
        </div>

        {evaluation.missingKeywords && evaluation.missingKeywords.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-2 border-t border-neutral-100">
            <span className="text-[11px] font-semibold text-neutral-700 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 text-amber-500" />
              High-Bar Keywords to Consider:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {evaluation.missingKeywords.map((kw, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium"
                >
                  +{kw}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. Pillar Breakdown */}
      <PillarBreakdown pillars={evaluation.pillarScores} targetRole={activeRole} />

      {/* 4. Actionable Suggestions Section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900">
              High-Impact Rewrites
            </h4>
            <span className="px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-800 text-[10px] font-bold">
              {appliedCount} / {totalCount} Applied
            </span>
          </div>

          <div className="flex items-center gap-2">
            {unappliedCount > 0 && onApplyAllSuggestions && (
              <Button
                size="sm"
                onClick={() => onApplyAllSuggestions(unappliedSuggestions)}
                className="h-7 px-3 text-[11px] font-bold bg-[#0A1B5C] hover:bg-[#0c2277] text-white gap-1.5 shadow-xs rounded-xl transition-all active:scale-[0.98]"
              >
                Apply All ({unappliedCount})
              </Button>
            )}

            {unappliedCount === 0 && appliedCount > 0 && onRevertAllSuggestions && (
              <button
                type="button"
                onClick={() => onRevertAllSuggestions(evaluation.suggestions.filter((s) => s.applied))}
                className="text-[11px] font-medium text-neutral-500 hover:text-neutral-800 inline-flex items-center gap-1 transition-colors px-1"
              >
                <Undo2 className="h-3 w-3" />
                Revert All
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-neutral-100/90 text-neutral-600 text-xs">
          <button
            onClick={() => setFilter('all')}
            className={`flex-1 py-1 rounded-md text-xs font-medium transition-colors ${filter === 'all' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'hover:text-neutral-900'
              }`}
          >
            All ({evaluation.suggestions.length})
          </button>
          <button
            onClick={() => setFilter('impact')}
            className={`flex-1 py-1 rounded-md text-xs font-medium transition-colors ${filter === 'impact' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'hover:text-neutral-900'
              }`}
          >
            Impact
          </button>
          <button
            onClick={() => setFilter('relevance')}
            className={`flex-1 py-1 rounded-md text-xs font-medium transition-colors ${filter === 'relevance' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'hover:text-neutral-900'
              }`}
          >
            {isHealthcareRole ? 'Domain' : 'Stack'}
          </button>
          <button
            onClick={() => setFilter('brevity')}
            className={`flex-1 py-1 rounded-md text-xs font-medium transition-colors ${filter === 'brevity' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'hover:text-neutral-900'
              }`}
          >
            Brevity
          </button>
        </div>

        {/* Suggestion Cards List */}
        <div className="flex flex-col gap-3">
          {filteredSuggestions.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-white border border-neutral-200 text-neutral-500 text-xs">
              No suggestions in this category. All bullets look strong!
            </div>
          ) : (
            filteredSuggestions.map((suggestion) => {
              const role = experience[suggestion.roleIndex];
              return (
                <SuggestionCard
                  key={suggestion.id}
                  suggestion={suggestion}
                  roleTitle={role?.roleTitle}
                  companyName={role?.company}
                  onApply={onApplySuggestion}
                  onRevert={onRevertSuggestion}
                />
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
