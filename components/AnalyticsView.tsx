'use client';

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  SendHorizontal,
  Layers,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { SenderProfile } from '@/lib/senders';
import { Lead, DirectEmailMessage } from '@/lib/types';
import { useOutbound } from '@/components/OutboundProvider';
import BrandIcon from '@/components/BrandIcon';
import { Button } from '@/components/ui/button';

interface AnalyticsViewProps {
  sentCount: number;
  totalLeads: number;
  selectedSender: SenderProfile;
  isMockMode?: boolean;
  leads?: Lead[];
}

export default function AnalyticsView({
  sentCount,
  totalLeads,
  selectedSender: _selectedSender,
  isMockMode: _isMockMode = true,
  leads = [],
}: AnalyticsViewProps) {
  const { settings, refreshQuotaStats } = useOutbound();
  const MONTHLY_LIMIT = settings.monthlyQuotaLimit || 3000;

  // Compute live operational breakdowns from leads
  const exelthLeads = leads.filter((l) => l.brandId === 'exelth');
  const mediaLeads = leads.filter((l) => l.brandId === 'egostix_media');
  const exelthPct = totalLeads > 0 ? Math.round((exelthLeads.length / totalLeads) * 100) : 0;
  const mediaPct = totalLeads > 0 ? Math.round((mediaLeads.length / totalLeads) * 100) : 0;

  // Verticals
  const techCount = leads.filter((l) => l.industry === 'Tech/AI').length;
  const smbCount = leads.filter((l) => l.industry === 'SMB/Manufacturing').length;
  const creatorCount = leads.filter((l) => l.industry === 'Creator/Web').length;
  const clinicCount = leads.filter((l) => l.industry === 'Healthcare/Clinics').length;

  // Stages
  const touch1Count = leads.filter((l) => l.touchStage === 1).length;
  const touch2Count = leads.filter((l) => l.touchStage === 2).length;
  const touch3Count = leads.filter((l) => l.touchStage === 3).length;

  // Outreach Channels
  const emailReadyCount = leads.filter((l) => Boolean(l.email)).length;
  const socialOnlyCount = leads.filter((l) => !l.email).length;
  const tier1Count = leads.filter((l) => l.score >= 75).length;

  // Recent Sent Messages History & Follow-Up Stats
  const [recentSends, setRecentSends] = useState<DirectEmailMessage[]>([]);
  const [isSyncingResend, setIsSyncingResend] = useState(false);
  const [showAllDispatches, setShowAllDispatches] = useState(false);
  const [liveStats, setLiveStats] = useState<{
    totalSentCount: number;
    dailySentCount: number;
    receivingCount: number;
    keyScope: 'full_access' | 'sending_only' | 'mock';
    breakdown: { egostix_media: number; exelth: number; sandbox: number };
  }>({
    totalSentCount: sentCount,
    dailySentCount: 0,
    receivingCount: 0,
    keyScope: 'mock',
    breakdown: { egostix_media: 0, exelth: 0, sandbox: 0 },
  });
  const [followUpStats, setFollowUpStats] = useState<{
    scheduled: number;
    sent: number;
    replied: number;
    storage: string;
  }>({ scheduled: 0, sent: 0, replied: 0, storage: 'local' });

  const loadRecentDispatches = async (syncResend = true) => {
    if (syncResend) setIsSyncingResend(true);
    try {
      const [histRes, statsRes, fuRes] = await Promise.all([
        fetch(`/api/mail/history?syncResend=${syncResend ? 'true' : 'false'}`, { cache: 'no-store' }),
        fetch('/api/system/stats', { cache: 'no-store' }),
        fetch('/api/followups', { cache: 'no-store' }),
      ]);
      const [histData, statsData, fuData] = await Promise.all([
        histRes.json(),
        statsRes.json(),
        fuRes.json(),
      ]);

      if (histData.messages) setRecentSends(histData.messages);
      if (statsData && typeof statsData.totalSentCount === 'number') {
        setLiveStats({
          totalSentCount: statsData.totalSentCount,
          dailySentCount: statsData.dailySentCount || 0,
          receivingCount: statsData.receivingCount || 0,
          keyScope: statsData.keyScope || 'mock',
          breakdown: statsData.breakdown || { egostix_media: 0, exelth: 0, sandbox: 0 },
        });
      }
      if (fuData.stats) {
        setFollowUpStats({
          scheduled: fuData.stats.scheduled || 0,
          sent: fuData.stats.sent || 0,
          replied: fuData.stats.replied || 0,
          storage: fuData.storage || 'local',
        });
      }
      void refreshQuotaStats();
    } catch (err) {
      console.error('Failed to load real-time analytics', err);
    } finally {
      if (syncResend) setIsSyncingResend(false);
    }
  };

  useEffect(() => {
    void loadRecentDispatches(true);
    const interval = setInterval(() => void loadRecentDispatches(true), 15000);
    const onFocus = () => void loadRecentDispatches(true);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const effectiveSentCount =
    liveStats.keyScope === 'full_access'
      ? liveStats.totalSentCount
      : Math.max(sentCount, liveStats.totalSentCount, recentSends.length);
  const effectiveQuotaPct = Math.min(Math.round((effectiveSentCount / MONTHLY_LIMIT) * 100), 100);

  return (
    <div className="space-y-4">
      {/* Compact Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Monthly Quota */}
        <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-2">
          <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider">
            Monthly Quota Utilization
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-[#0f172a]">{effectiveSentCount}</span>
            <span className="text-xs font-mono text-[#64748b]">/ {MONTHLY_LIMIT} emails</span>
          </div>
          <div className="w-full bg-[#f1f5f9] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-[#2563eb] h-full rounded-full transition-colors duration-200"
              style={{ width: `${Math.max(effectiveQuotaPct, 2)}%` }}
            ></div>
          </div>
          <span className="text-[10px] text-[#64748b] block font-mono">
            {Math.max(0, MONTHLY_LIMIT - effectiveSentCount)} emails remaining this cycle
          </span>
        </div>

        {/* Card 2: Daily Limit (Resend Live) */}
        <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-2">
          <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider">
            Daily Resend Limit
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-emerald-600">
              {liveStats.dailySentCount}
            </span>
            <span className="text-xs font-mono text-[#64748b]">/ 100 today (target {settings.dailyBatchTarget})</span>
          </div>
          <p className="text-[10px] text-[#64748b] font-mono">
            Sending: {liveStats.totalSentCount} • Receiving: {liveStats.receivingCount}
          </p>
        </div>

        {/* Card 3: Auto Follow-Ups & Replies */}
        <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-2">
          <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider">
            Auto Follow-Ups ({followUpStats.storage})
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-[#2563eb]">
              {followUpStats.scheduled}
            </span>
            <span className="text-xs font-mono text-[#64748b]">scheduled</span>
          </div>
          <div className="text-[10px] font-mono text-[#64748b] flex items-center justify-between">
            <span>{followUpStats.sent} sent</span>
            <span className="text-purple-700 font-semibold">{followUpStats.replied} stopped (replied)</span>
          </div>
        </div>

        {/* Card 4: Total Leads */}
        <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-2">
          <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider">
            Pipeline Lead Inventory
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-[#0f172a]">{totalLeads}</span>
            <span className="text-xs font-mono text-[#64748b]">verified prospects</span>
          </div>
          <p className="text-[10px] text-[#64748b] flex items-center gap-1 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {tier1Count} Tier-1 Qualified (Score ≥ 75)
          </p>
        </div>
      </div>

      {/* Operational Breakdown Grid: Brand & Vertical Distribution + Stage & Capital Metrics */}
      {/* Live Sender Domain Breakdown (Resend Real-Time) */}
      <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
              Live Resend Sender Domain Breakdown
            </h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#f8fafc] border border-[#e2e8f0] text-[#475569] uppercase">
            Key: {liveStats.keyScope.replace('_', ' ')} • Auto-syncs every 15s
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-amber-800 block">
                Sandbox
              </span>
              <span className="text-[#0f172a] font-semibold">onboarding@resend.dev</span>
            </div>
            <span className="text-lg font-bold text-amber-950">{liveStats.breakdown.sandbox}</span>
          </div>
          <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-blue-800 block">
                Egostix Media
              </span>
              <span className="text-[#0f172a] font-semibold">outreach.egostix.com</span>
            </div>
            <span className="text-lg font-bold text-blue-950">{liveStats.breakdown.egostix_media}</span>
          </div>
          <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-teal-800 block">
                Exelth
              </span>
              <span className="text-[#0f172a] font-semibold">outreach.exelth.com</span>
            </div>
            <span className="text-lg font-bold text-teal-950">{liveStats.breakdown.exelth}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Panel 1: Brand & Vertical Allocation */}
        <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a] flex items-center gap-2">
              <BrandIcon brandId="egostix_media" size={16} /> Brand & Vertical Allocation
            </h3>
            <span className="text-[11px] font-mono text-[#64748b]">
              {totalLeads} Total Prospects
            </span>
          </div>

          {/* Dual-Brand Proportional Ratio Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-teal-800 flex items-center gap-1.5">
                <BrandIcon brandId="exelth" size={14} /> Exelth Clinics ({exelthLeads.length})
              </span>
              <span className="font-semibold text-blue-900 flex items-center gap-1.5">
                <BrandIcon brandId="egostix_media" size={14} /> Egostix Media ({mediaLeads.length})
              </span>
            </div>
            
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="bg-teal-600 h-full transition-colors duration-200"
                style={{ width: `${totalLeads > 0 ? exelthPct : 50}%` }}
                title={`Exelth: ${exelthPct}%`}
              ></div>
              <div
                className="bg-[#0f172a] h-full transition-colors duration-200"
                style={{ width: `${totalLeads > 0 ? mediaPct : 50}%` }}
                title={`Egostix Media: ${mediaPct}%`}
              ></div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>{exelthPct}% Healthcare Routing</span>
              <span>{mediaPct}% Digital Services Routing</span>
            </div>
          </div>

          {/* Vertical Distribution Breakdown */}
          <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Vertical Breakdown
            </span>
            
            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Tech / AI Engineering (62011)</span>
                <span className="font-bold text-slate-900">{techCount} leads</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Healthcare Clinics / QMS (86909)</span>
                <span className="font-bold text-teal-700">{clinicCount} leads</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">SMB / Precision Manufacturing (28111)</span>
                <span className="font-bold text-slate-900">{smbCount} leads</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Creator Media & Visuals (59111)</span>
                <span className="font-bold text-slate-900">{creatorCount} leads</span>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Pipeline Stages & Capital Tiers */}
        <div className="bg-white p-4 rounded-lg border border-[#e2e8f0] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2563eb]" /> Sequence Stages & Outreach Channels
            </h3>
            <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold">
              Ready for Send
            </span>
          </div>

          {/* Touch Stage Distribution */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Active Touch Stage Distribution
            </span>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-0.5">
                <span className="text-[10px] text-slate-500 font-medium block">Touch 1 (Hook)</span>
                <span className="text-lg font-bold font-mono text-[#0f172a]">{touch1Count}</span>
                <span className="text-[9px] text-slate-400 block font-mono">Teardown Offer</span>
              </div>

              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-0.5">
                <span className="text-[10px] text-slate-500 font-medium block">Touch 2 (Demo)</span>
                <span className="text-lg font-bold font-mono text-[#0f172a]">{touch2Count}</span>
                <span className="text-[9px] text-slate-400 block font-mono">ROI Metric</span>
              </div>

              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-0.5">
                <span className="text-[10px] text-slate-500 font-medium block">Touch 3 (Breakup)</span>
                <span className="text-lg font-bold font-mono text-[#0f172a]">{touch3Count}</span>
                <span className="text-[9px] text-slate-400 block font-mono">Close File</span>
              </div>
            </div>
          </div>

          {/* Outreach Channel Readiness */}
          <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Outreach Channel Readiness
            </span>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between">
                <div>
                  <span className="text-emerald-900 font-bold block text-[11px]">Email Ready</span>
                  <span className="text-emerald-700 text-[10px]">Resend Direct / Batch</span>
                </div>
                <span className="text-base font-bold text-emerald-950">{emailReadyCount}</span>
              </div>

              <div className="p-2 rounded bg-blue-50/60 border border-blue-200/80 flex items-center justify-between">
                <div>
                  <span className="text-blue-900 font-bold block text-[11px]">Social / DM Only</span>
                  <span className="text-blue-700 text-[10px]">Kanban & Pitch Copy</span>
                </div>
                <span className="text-base font-bold text-blue-950">{socialOnlyCount}</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Outbound Dispatches Activity Log */}
      <div className="bg-white rounded-lg border border-[#e2e8f0] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a] flex items-center gap-2">
              <SendHorizontal className="w-4 h-4 text-[#2563eb]" /> Recent Outbound Dispatch Log
            </h3>
            <p className="text-[11px] text-[#64748b] mt-0.5">
              Live dispatches synced with Resend API across both batch pipeline and direct mailbox.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadRecentDispatches(true)}
              disabled={isSyncingResend}
            >
              <RefreshCw className={`w-3 h-3 ${isSyncingResend ? 'animate-spin motion-reduce:animate-none' : ''}`} />
              <span>Sync Resend API</span>
            </Button>
            <span className="font-mono text-xs font-bold text-[#0f172a] bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
              {recentSends.length} Dispatches
            </span>
          </div>
        </div>

        {recentSends.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            No outbound dispatches recorded yet this session.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Recipient</th>
                  <th className="py-2.5 px-4">Subject</th>
                  <th className="py-2.5 px-4 hidden md:table-cell">Sender Identity</th>
                  <th className="py-2.5 px-4 font-mono text-[11px] hidden sm:table-cell">Resend ID</th>
                  <th className="py-2.5 px-4 text-right">Status / Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(showAllDispatches ? recentSends : recentSends.slice(0, 10)).map((send) => (
                  <tr key={send.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-900 truncate max-w-[160px]">
                      {send.to.join(', ')}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800 truncate max-w-[200px]">
                      {send.subject}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-700 font-mono truncate max-w-[220px] hidden md:table-cell">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-mono shrink-0 ${
                            send.brandId === 'exelth'
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : send.brandId === 'sandbox'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {send.brandId === 'exelth' ? 'Exelth' : send.brandId === 'sandbox' ? 'Sandbox' : 'Media'}
                        </span>
                        <span className="truncate">{send.from}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-blue-600 truncate max-w-[120px] hidden sm:table-cell">
                      {send.resendId}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded border font-bold uppercase ${
                          send.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : send.status === 'failed'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : send.status === 'simulated'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {send.status === 'failed' ? (
                          <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                        ) : (
                          <CheckCircle2
                            className={`w-2.5 h-2.5 ${
                              send.status === 'delivered' ? 'text-emerald-600' : 'text-blue-600'
                            }`}
                          />
                        )}
                        {send.status}
                      </span>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {new Date(send.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {recentSends.length > 10 && (
              <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllDispatches((prev) => !prev)}
                  className="text-[11px] font-semibold text-[#2563eb] hover:underline"
                >
                  {showAllDispatches ? 'Show Top 10' : `Show All ${recentSends.length} Dispatches`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
