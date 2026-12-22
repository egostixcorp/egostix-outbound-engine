'use client';

import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Sparkles,
  Feather,
  Inbox,
} from 'lucide-react';
import type { EmailReviewReport, EvaluatedEmailRule } from '@/lib/email-reviewer';
import type { EmailReviewCategory } from '@/lib/email-reviewer-rules';

interface EmailReviewerPanelProps {
  report: EmailReviewReport;
  freestyleMode: boolean;
  onToggleFreestyle: (next: boolean) => void;
  subject: string;
}

const CATEGORY_META: Record<
  EmailReviewCategory,
  { label: string; description: string }
> = {
  spam: {
    label: 'Spam Folder Guards',
    description: 'Triggers that route emails directly to Spam',
  },
  promotions: {
    label: 'Gmail Promotions Guards',
    description: 'Signals that push cold emails out of Primary tab',
  },
  deliverability: {
    label: 'Deliverability & Hygiene',
    description: 'Variable resolution and send readiness',
  },
  copy: {
    label: 'Cold Email Strategy',
    description: 'Word count, AI summary hook, focus & CTA',
  },
};

function getPlacementBadgeStyle(placement: EmailReviewReport['placement']) {
  if (placement === 'Primary') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (placement === 'Promotions Risk') {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

function getScoreColor(score: number) {
  if (score >= 80) return 'text-emerald-600';
  if (score >= 60) return 'text-amber-600';
  return 'text-rose-600';
}

function RuleStatusIcon({ status }: { status: EvaluatedEmailRule['status'] }) {
  if (status === 'pass') {
    return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />;
  }
  if (status === 'warn') {
    return <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />;
  }
  return <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />;
}

export default function EmailReviewerPanel({
  report,
  freestyleMode,
  onToggleFreestyle,
  subject,
}: EmailReviewerPanelProps) {
  const categories = (Object.keys(report.groupedResults) as EmailReviewCategory[]).filter(
    (cat) => report.groupedResults[cat].length > 0
  );

  const wordPct = Math.min(100, Math.round((report.stats.wordCount / 75) * 100));

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-3.5 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ShieldCheck className="w-4 h-4 text-[#2563eb] shrink-0" />
          <span className="text-xs font-bold text-[#0f172a] truncate">
            Strategic Cold Email Reviewer
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggleFreestyle(!freestyleMode)}
          className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
            freestyleMode
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-blue-50 text-[#2563eb] border-blue-200 hover:bg-blue-100'
          }`}
        >
          <Feather className="w-3 h-3" />
          <span>{freestyleMode ? 'Freestyle: ON' : 'Reviewer: ON'}</span>
        </button>
      </div>

      {freestyleMode ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-center space-y-2">
          <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-200/80 text-slate-700 mx-auto">
            <Feather className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-[#0f172a]">Freestyle Mode Active</h4>
          <p className="text-[11px] text-[#64748b] leading-relaxed">
            Strategic cold email checks and pre-send risk warnings are paused. Useful for warm
            thread replies or custom one-off emails.
          </p>
          <button
            type="button"
            onClick={() => onToggleFreestyle(false)}
            className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Enable Strategic Reviewer</span>
          </button>
        </div>
      ) : (
        <>
          {/* Score + Placement + Word Count Summary */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-200 bg-[#f8fafc] p-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-medium text-[#64748b] uppercase tracking-wider">
                  Inbox Score
                </div>
                <div className={`text-lg font-extrabold leading-tight ${getScoreColor(report.score)}`}>
                  {report.score}
                  <span className="text-[11px] font-semibold text-[#64748b]">/100</span>
                </div>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${getPlacementBadgeStyle(
                  report.placement
                )}`}
              >
                <Inbox className="w-3 h-3" />
                {report.placement}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#f8fafc] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-[#64748b] uppercase tracking-wider">Words</span>
                <span className="font-mono font-bold text-[#0f172a]">
                  {report.stats.wordCount}{' '}
                  <span className="text-[#64748b] font-normal">/ 75 cap</span>
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    report.stats.wordCount <= 50
                      ? 'bg-emerald-500'
                      : report.stats.wordCount <= 75
                        ? 'bg-blue-500'
                        : 'bg-amber-500'
                  }`}
                  style={{ width: `${wordPct}%` }}
                />
              </div>
              <div className="text-[10px] text-[#64748b] flex items-center justify-between">
                <span>Sweet spot: 35-50</span>
                <span>{report.failCount} fail · {report.warnCount} warn</span>
              </div>
            </div>
          </div>

          {/* AI Summary Preview */}
          <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-2.5 space-y-1">
            <div className="text-[10px] font-bold text-[#2563eb] flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>Inbox AI Summary Preview (Subject + First 20 Words)</span>
            </div>
            <div className="text-[11px] font-semibold text-[#0f172a] truncate">
              {subject.trim() || '(No subject yet)'}
            </div>
            <div className="text-[11px] text-[#475569] leading-snug line-clamp-2">
              {report.stats.first20Words || 'Start typing your opening line...'}
            </div>
          </div>

          {/* Dynamic Rule Categories */}
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-0.5">
            {categories.map((category) => {
              const items = report.groupedResults[category];
              const meta = CATEGORY_META[category];
              return (
                <div key={category} className="space-y-1.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                      {meta.label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {items.filter((i) => i.status === 'pass').length}/{items.length} pass
                    </span>
                  </div>

                  <div className="space-y-1">
                    {items.map((rule) => (
                      <div
                        key={rule.id}
                        className={`rounded-lg border p-2 text-[11px] space-y-1 ${
                          rule.status === 'fail'
                            ? 'bg-rose-50/50 border-rose-200'
                            : rule.status === 'warn'
                              ? 'bg-amber-50/40 border-amber-200'
                              : 'bg-white border-slate-100'
                        }`}
                      >
                        <div className="flex items-start gap-1.5">
                          <RuleStatusIcon status={rule.status} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0f172a] truncate">
                                {rule.label}
                              </span>
                              {rule.penalty > 0 && (
                                <span className="text-[10px] font-mono font-bold text-rose-600 shrink-0">
                                  -{rule.penalty}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[#475569] leading-snug">
                              {rule.summary}
                            </p>
                          </div>
                        </div>

                        {rule.matchedTerms && rule.matchedTerms.length > 0 && (
                          <div className="flex flex-wrap gap-1 pl-5">
                            {rule.matchedTerms.map((term) => (
                              <span
                                key={term}
                                className="px-1.5 py-0.5 rounded bg-white border border-rose-200 text-rose-700 font-mono text-[10px]"
                              >
                                {term}
                              </span>
                            ))}
                          </div>
                        )}

                        {rule.suggestion && rule.status !== 'pass' && (
                          <div className="pl-5 text-[10px] text-[#2563eb] font-medium">
                            Fix: {rule.suggestion}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
