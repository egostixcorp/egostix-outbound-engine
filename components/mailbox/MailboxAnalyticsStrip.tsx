'use client';

import React from 'react';
import { BarChart3, SendHorizontal, Clock, Reply } from 'lucide-react';

interface MailboxAnalyticsStripProps {
  sentCount: number;
  directSentCount: number;
  scheduledFollowUps: number;
  repliedCount: number;
}

export default function MailboxAnalyticsStrip({
  sentCount,
  directSentCount,
  scheduledFollowUps,
  repliedCount,
}: MailboxAnalyticsStripProps) {
  const MONTHLY_LIMIT = 3000;
  const pct = Math.min(Math.round((sentCount / MONTHLY_LIMIT) * 100), 100);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-white px-3.5 py-2.5 rounded-lg border border-[#e2e8f0] shadow-xs space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
          <span>Monthly Quota</span>
          <BarChart3 className="w-3.5 h-3.5 text-[#2563eb]" />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-base font-bold font-mono text-[#0f172a]">
            {sentCount} <span className="text-[11px] font-normal text-[#64748b]">/ 3,000</span>
          </span>
          <span className="text-[10px] font-mono text-[#2563eb] font-semibold">{pct}%</span>
        </div>
        <div className="w-full h-1 bg-[#f1f5f9] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#2563eb] rounded-full transition-all"
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        </div>
      </div>

      <div className="bg-white px-3.5 py-2.5 rounded-lg border border-[#e2e8f0] shadow-xs space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
          <span>Direct Dispatches</span>
          <SendHorizontal className="w-3.5 h-3.5 text-emerald-600" />
        </div>
        <div className="text-base font-bold font-mono text-[#0f172a]">{directSentCount}</div>
        <div className="text-[10px] text-[#64748b]">1:1 emails logged</div>
      </div>

      <div className="bg-white px-3.5 py-2.5 rounded-lg border border-[#e2e8f0] shadow-xs space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
          <span>Auto Follow-Ups</span>
          <Clock className="w-3.5 h-3.5 text-amber-600" />
        </div>
        <div className="text-base font-bold font-mono text-[#0f172a]">{scheduledFollowUps}</div>
        <div className="text-[10px] text-[#64748b]">Scheduled Touch 2/3</div>
      </div>

      <div className="bg-white px-3.5 py-2.5 rounded-lg border border-[#e2e8f0] shadow-xs space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
          <span>Replies Stopped</span>
          <Reply className="w-3.5 h-3.5 text-purple-600" />
        </div>
        <div className="text-base font-bold font-mono text-[#0f172a]">{repliedCount}</div>
        <div className="text-[10px] text-[#64748b]">Auto-cancelled on reply</div>
      </div>
    </div>
  );
}
