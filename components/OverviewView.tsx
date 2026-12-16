'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import { BrandId, Campaign, Lead, SendingAccount } from '@/lib/types';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Database,
  Flame,
  FolderKanban,
  Mail,
  Megaphone,
  RefreshCw,
  SendHorizontal,
  ShieldCheck,
  Users,
} from 'lucide-react';

type BrandFilter = 'all' | BrandId;
type ModuleScope = 'all' | 'mailbox' | 'pipeline' | 'campaigns' | 'accounts' | 'templates';
type TimeRange = '7d' | '30d' | 'all';

const PIE_COLORS = ['#64748b', '#2563eb', '#10b981', '#f59e0b'];

export default function OverviewView() {
  // Global filters
  const [brandFilter, setBrandFilter] = useState<BrandFilter>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [moduleScope, setModuleScope] = useState<ModuleScope>('all');
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');

  // Per-chart interactive controls
  const [lineWindow, setLineWindow] = useState<'7d' | '14d' | '30d'>('14d');
  const [lineAccount, setLineAccount] = useState<string>('all');
  const [barMode, setBarMode] = useState<'email_readiness' | 'status_split'>('email_readiness');
  const [pieSource, setPieSource] = useState<'leads' | 'campaigns'>('leads');
  const [radarAccount, setRadarAccount] = useState<string>('all');

  // Live datasets (Local + Supabase + Resend)
  const [leads, setLeads] = useState<Lead[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [accounts, setAccounts] = useState<SendingAccount[]>([]);
  const [sentHistory, setSentHistory] = useState<any[]>([]);
  const [inboxMessages, setInboxMessages] = useState<any[]>([]);
  const [followups, setFollowups] = useState<any[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [verifiedDomains, setVerifiedDomains] = useState<string[]>([]);
  const [storageBackend, setStorageBackend] = useState<string>('local');
  const [loading, setLoading] = useState(true);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        leadsRes,
        campRes,
        accRes,
        histRes,
        inboxRes,
        fuRes,
        tmplRes,
        statsRes,
        domRes,
      ] = await Promise.all([
        fetch('/api/leads'),
        fetch('/api/agent/campaigns'),
        fetch('/api/agent/accounts'),
        fetch('/api/mail/history'),
        fetch('/api/mail/inbox'),
        fetch('/api/agent/followups'),
        fetch('/api/agent/templates'),
        fetch('/api/agent/stats'),
        fetch('/api/system/domains'),
      ]);

      const [leadsJ, campJ, accJ, histJ, inboxJ, fuJ, tmplJ, statsJ, domJ] =
        await Promise.all([
          leadsRes.json().catch(() => ({})),
          campRes.json().catch(() => ({})),
          accRes.json().catch(() => ({})),
          histRes.json().catch(() => ({})),
          inboxRes.json().catch(() => ({})),
          fuRes.json().catch(() => ({})),
          tmplRes.json().catch(() => ({})),
          statsRes.json().catch(() => ({})),
          domRes.json().catch(() => ({})),
        ]);

      if (Array.isArray(leadsJ.leads)) setLeads(leadsJ.leads);
      if (Array.isArray(campJ.campaigns)) setCampaigns(campJ.campaigns);
      if (Array.isArray(accJ.accounts)) setAccounts(accJ.accounts);
      if (Array.isArray(histJ.messages)) setSentHistory(histJ.messages);
      else if (Array.isArray(histJ.history)) setSentHistory(histJ.history);
      if (Array.isArray(inboxJ.messages)) setInboxMessages(inboxJ.messages);
      if (Array.isArray(fuJ.jobs)) setFollowups(fuJ.jobs);
      else if (Array.isArray(fuJ.followups)) setFollowups(fuJ.followups);
      if (Array.isArray(tmplJ.folders)) setFolders(tmplJ.folders);
      if (statsJ.storage_backend) setStorageBackend(statsJ.storage_backend);
      if (Array.isArray(domJ.domains)) {
        setVerifiedDomains(
          domJ.domains.filter((d: any) => d.verified).map((d: any) => d.name)
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const cutoffMs = useMemo(() => {
    if (timeRange === 'all') return 0;
    const days = timeRange === '7d' ? 7 : 30;
    return Date.now() - days * 86400 * 1000;
  }, [timeRange]);

  const filteredLeads = useMemo(
    () => leads.filter((l) => brandFilter === 'all' || l.brandId === brandFilter),
    [leads, brandFilter]
  );

  const filteredCampaigns = useMemo(
    () => campaigns.filter((c) => brandFilter === 'all' || c.brandId === brandFilter),
    [campaigns, brandFilter]
  );

  const filteredAccounts = useMemo(
    () => accounts.filter((a) => brandFilter === 'all' || a.brandId === brandFilter),
    [accounts, brandFilter]
  );

  const filteredFolders = useMemo(
    () => folders.filter((f) => brandFilter === 'all' || f.brandId === brandFilter),
    [folders, brandFilter]
  );

  const filteredSent = useMemo(
    () =>
      sentHistory.filter((m) => {
        if (brandFilter !== 'all' && m.brandId && m.brandId !== brandFilter) return false;
        if (accountFilter !== 'all' && m.from && !String(m.from).includes(accountFilter)) {
          return false;
        }
        if (cutoffMs && m.sentAt && new Date(m.sentAt).getTime() < cutoffMs) return false;
        return true;
      }),
    [sentHistory, brandFilter, accountFilter, cutoffMs]
  );

  const filteredFollowups = useMemo(
    () =>
      followups.filter((f) => {
        if (brandFilter !== 'all' && f.brandId && f.brandId !== brandFilter) return false;
        if (accountFilter !== 'all' && f.fromEmail && f.fromEmail !== accountFilter) return false;
        return true;
      }),
    [followups, brandFilter, accountFilter]
  );

  // KPI metrics
  const kpis = useMemo(() => {
    const emailReady = filteredLeads.filter((l) => Boolean(l.email && l.email.includes('@'))).length;
    const activeCampaigns = filteredCampaigns.filter((c) => c.status === 'active').length;
    const verifiedAccs = filteredAccounts.filter((a) => a.isVerified && a.status !== 'paused');
    const avgWarmup =
      verifiedAccs.length > 0
        ? Math.round(
            verifiedAccs.reduce((acc, a) => acc + a.warmupScore, 0) / verifiedAccs.length
          )
        : 0;
    const repliedLeads = filteredLeads.filter((l) => l.status === 'replied').length;
    return {
      totalLeads: filteredLeads.length,
      emailReady,
      activeCampaigns,
      totalCampaigns: filteredCampaigns.length,
      totalSent: filteredSent.length,
      inboxCount: inboxMessages.length,
      repliedLeads,
      avgWarmup,
      verifiedAccCount: verifiedAccs.length,
    };
  }, [filteredLeads, filteredCampaigns, filteredAccounts, filteredSent, inboxMessages]);

  // 1. Line Chart Data (per-card window + account filter)
  const lineData = useMemo(() => {
    const days = lineWindow === '7d' ? 7 : lineWindow === '30d' ? 30 : 14;
    const effectiveAccount = lineAccount !== 'all' ? lineAccount : accountFilter;
    const buckets: Record<string, { date: string; sent: number; replies: number; followups: number }> = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      buckets[key] = {
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        sent: 0,
        replies: 0,
        followups: 0,
      };
    }
    sentHistory.forEach((m) => {
      if (brandFilter !== 'all' && m.brandId && m.brandId !== brandFilter) return;
      if (effectiveAccount !== 'all' && m.from && !String(m.from).includes(effectiveAccount)) return;
      const k = m.sentAt ? String(m.sentAt).slice(0, 10) : '';
      if (buckets[k]) buckets[k].sent += 1;
    });
    filteredLeads.forEach((l) => {
      if (l.repliedAt) {
        const k = String(l.repliedAt).slice(0, 10);
        if (buckets[k]) buckets[k].replies += 1;
      }
    });
    followups.forEach((f) => {
      if (brandFilter !== 'all' && f.brandId && f.brandId !== brandFilter) return;
      if (effectiveAccount !== 'all' && f.fromEmail && f.fromEmail !== effectiveAccount) return;
      const k = f.scheduledAt ? String(f.scheduledAt).slice(0, 10) : '';
      if (buckets[k]) buckets[k].followups += 1;
    });
    return Object.values(buckets);
  }, [sentHistory, filteredLeads, followups, brandFilter, accountFilter, lineWindow, lineAccount]);

  // 2. Bar Chart Data (per-card view mode toggle)
  const barData = useMemo(() => {
    const map: Record<
      string,
      { category: string; primary: number; secondary: number }
    > = {};
    filteredLeads.forEach((l) => {
      const cat = (l.rawCategory || l.sheetName || l.industry || 'Other').trim();
      if (!map[cat]) map[cat] = { category: cat, primary: 0, secondary: 0 };
      if (barMode === 'email_readiness') {
        if (l.email && l.email.includes('@')) map[cat].primary += 1;
        else map[cat].secondary += 1;
      } else {
        if (l.status === 'sent' || l.status === 'replied') map[cat].primary += 1;
        else map[cat].secondary += 1;
      }
    });
    return Object.values(map).sort(
      (a, b) => b.primary + b.secondary - (a.primary + a.secondary)
    );
  }, [filteredLeads, barMode]);

  // 3. Pie Chart Data (per-card source selector)
  const pieData = useMemo(() => {
    if (pieSource === 'campaigns') {
      const draft = filteredCampaigns.filter((c) => c.status === 'draft').length;
      const active = filteredCampaigns.filter((c) => c.status === 'active').length;
      const paused = filteredCampaigns.filter((c) => c.status === 'paused').length;
      const completed = filteredCampaigns.filter((c) => c.status === 'completed').length;
      return [
        { name: 'Draft', value: draft },
        { name: 'Active', value: active },
        { name: 'Completed', value: completed },
        { name: 'Paused', value: paused },
      ].filter((d) => d.value > 0);
    }

    const pending = filteredLeads.filter(
      (l) => l.email && l.email.includes('@') && l.status === 'pending'
    ).length;
    const sent = filteredLeads.filter(
      (l) => l.email && l.email.includes('@') && l.status === 'sent'
    ).length;
    const replied = filteredLeads.filter((l) => l.status === 'replied').length;
    const noEmail = filteredLeads.filter((l) => !l.email || !l.email.includes('@')).length;
    return [
      { name: 'Pending (Email)', value: pending },
      { name: 'Sent', value: sent },
      { name: 'Replied', value: replied },
      { name: 'No Email', value: noEmail },
    ].filter((d) => d.value > 0);
  }, [filteredLeads, filteredCampaigns, pieSource]);

  // 4. Radar Chart Data (per-card account selector)
  const radarData = useMemo(() => {
    const selectedAcc =
      radarAccount !== 'all'
        ? filteredAccounts.find((a) => a.email === radarAccount)
        : null;

    const warmupVal = selectedAcc ? selectedAcc.warmupScore : kpis.avgWarmup;
    const quotaHeadroom = selectedAcc
      ? Math.max(
          0,
          Math.round(
            ((selectedAcc.dailyLimit - selectedAcc.sentToday) /
              Math.max(1, selectedAcc.dailyLimit)) *
              100
          )
        )
      : 90;
    const emailRatio =
      kpis.totalLeads > 0 ? Math.round((kpis.emailReady / kpis.totalLeads) * 100) : 0;
    const replyRate =
      kpis.totalSent > 0 ? Math.min(100, Math.round((kpis.repliedLeads / kpis.totalSent) * 100)) : 0;
    const templateScore = Math.min(100, filteredFolders.length * 15);

    return [
      { metric: 'Warm-Up', score: warmupVal },
      { metric: 'Quota Free', score: quotaHeadroom },
      { metric: 'Email-Ready', score: emailRatio },
      { metric: 'Templates', score: templateScore },
      { metric: 'Reply Rate', score: replyRate },
    ];
  }, [radarAccount, filteredAccounts, kpis, filteredFolders.length]);

  const showSection = (section: ModuleScope) =>
    moduleScope === 'all' || moduleScope === section;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header + Global Filter Dropdowns */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="h-5 w-5 text-[#0f172a]" />
            <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">
              Overview Analytics
            </h1>
            <Badge variant="outline" className="bg-slate-50 text-[10px] font-mono">
              <Database className="h-3 w-3 mr-1 text-emerald-600" />
              {storageBackend === 'supabase' ? 'Supabase + Local' : 'Local JSON'}
            </Badge>
            {verifiedDomains.length > 0 && (
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Resend: {verifiedDomains.join(', ')}
              </Badge>
            )}
          </div>
          <p className="text-xs text-[#64748b] mt-1">
            Interactive telemetry synced across Local JSON, Supabase, and Resend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value as BrandFilter)}
            className="h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-medium text-[#0f172a]"
          >
            <option value="all">All Brands</option>
            <option value="egostix_media">Egostix Media</option>
            <option value="exelth">Exelth</option>
          </select>

          <select
            aria-label="Filter by Sending Account"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-medium text-[#0f172a]"
          >
            <option value="all">All Accounts</option>
            {filteredAccounts.map((acc) => (
              <option key={acc.id} value={acc.email}>
                {acc.email}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Module"
            value={moduleScope}
            onChange={(e) => setModuleScope(e.target.value as ModuleScope)}
            className="h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-medium text-[#0f172a]"
          >
            <option value="all">All Modules</option>
            <option value="mailbox">Mailbox &amp; Follow-ups</option>
            <option value="pipeline">Pipeline &amp; Leads</option>
            <option value="campaigns">Campaigns</option>
            <option value="accounts">Sending Accounts</option>
            <option value="templates">Sequence Templates</option>
          </select>

          <select
            aria-label="Filter by Time Range"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as TimeRange)}
            className="h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-medium text-[#0f172a]"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="all">All Time</option>
          </select>

          <Button variant="outline" size="sm" onClick={loadAllData} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pipeline Leads (Email-Ready)</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              <span>
                {kpis.emailReady}{' '}
                <span className="text-xs font-normal text-[#64748b]">
                  / {kpis.totalLeads}
                </span>
              </span>
              <Users className="h-4 w-4 text-[#2563eb]" />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Campaigns</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              <span>
                {kpis.activeCampaigns}{' '}
                <span className="text-xs font-normal text-[#64748b]">
                  / {kpis.totalCampaigns}
                </span>
              </span>
              <Megaphone className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sent / Inbox Replies</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.totalSent} / {kpis.inboxCount}
              <SendHorizontal className="h-4 w-4 text-indigo-600" />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Account Warm-Up Health</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              <span>
                {kpis.avgWarmup}%{' '}
                <span className="text-xs font-normal text-[#64748b]">
                  ({kpis.verifiedAccCount} live)
                </span>
              </span>
              <Flame className="h-4 w-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 4 Interactive Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {showSection('mailbox') && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Outbound Velocity</CardTitle>
                  <CardDescription>Sent, replies &amp; scheduled follow-ups</CardDescription>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Line chart account"
                    value={lineAccount}
                    onChange={(e) => setLineAccount(e.target.value)}
                    className="h-7 rounded border border-[#e2e8f0] bg-slate-50 px-2 text-[11px] text-[#0f172a] max-w-[150px]"
                  >
                    <option value="all">All Accounts</option>
                    {filteredAccounts.map((a) => (
                      <option key={a.id} value={a.email}>
                        {a.email}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Line chart date window"
                    value={lineWindow}
                    onChange={(e) => setLineWindow(e.target.value as '7d' | '14d' | '30d')}
                    className="h-7 rounded border border-[#e2e8f0] bg-slate-50 px-2 text-[11px] text-[#0f172a]"
                  >
                    <option value="7d">7d</option>
                    <option value="14d">14d</option>
                    <option value="30d">30d</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ChartContainer>
                <LineChart data={lineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Line type="monotone" dataKey="sent" name="Sent" stroke="#2563eb" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="replies" name="Replies" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="followups" name="Follow-ups" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )}

        {showSection('pipeline') && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Pipeline by Client Category</CardTitle>
                  <CardDescription>
                    {barMode === 'email_readiness'
                      ? 'Email-ready vs. missing email'
                      : 'Sent/Replied vs. Pending'}
                  </CardDescription>
                </div>
                <select
                  aria-label="Bar chart mode"
                  value={barMode}
                  onChange={(e) => setBarMode(e.target.value as 'email_readiness' | 'status_split')}
                  className="h-7 rounded border border-[#e2e8f0] bg-slate-50 px-2 text-[11px] text-[#0f172a]"
                >
                  <option value="email_readiness">Email Readiness</option>
                  <option value="status_split">Outreach Status</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <ChartContainer>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="primary"
                    name={barMode === 'email_readiness' ? 'Email-Ready' : 'Sent / Replied'}
                    stackId="a"
                    fill="#0f172a"
                  />
                  <Bar
                    dataKey="secondary"
                    name={barMode === 'email_readiness' ? 'No Email' : 'Pending'}
                    stackId="a"
                    fill="#cbd5e1"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )}

        {(showSection('campaigns') || showSection('pipeline')) && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Lead &amp; Campaign Breakdown</CardTitle>
                  <CardDescription>Interactive status distribution</CardDescription>
                </div>
                <select
                  aria-label="Pie chart source"
                  value={pieSource}
                  onChange={(e) => setPieSource(e.target.value as 'leads' | 'campaigns')}
                  className="h-7 rounded border border-[#e2e8f0] bg-slate-50 px-2 text-[11px] text-[#0f172a]"
                >
                  <option value="leads">Pipeline Leads</option>
                  <option value="campaigns">Campaigns</option>
                </select>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <ChartContainer className="h-[220px]">
                <PieChart>
                  <Tooltip content={<ChartTooltipContent />} />
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {pieData.map((entry, idx) => (
                  <span
                    key={entry.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-slate-50 px-2.5 py-0.5 text-[11px] text-[#334155]"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    {entry.name}: <strong>{entry.value}</strong>
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {(showSection('accounts') || showSection('templates')) && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base">System Health &amp; Warm-Up</CardTitle>
                  <CardDescription>5-axis readiness &amp; quota headroom</CardDescription>
                </div>
                <select
                  aria-label="Radar chart account"
                  value={radarAccount}
                  onChange={(e) => setRadarAccount(e.target.value)}
                  className="h-7 rounded border border-[#e2e8f0] bg-slate-50 px-2 text-[11px] text-[#0f172a] max-w-[170px]"
                >
                  <option value="all">All Verified Accounts</option>
                  {filteredAccounts.map((a) => (
                    <option key={a.id} value={a.email}>
                      {a.email}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <ChartContainer>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#475569' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Radar
                    name="Score %"
                    dataKey="score"
                    stroke="#6366f1"
                    fill="#6366f1"
                    fillOpacity={0.25}
                  />
                </RadarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Live Module Snapshots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/campaigns" className="group">
          <Card className="h-full hover:border-[#94a3b8] transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Megaphone className="h-4 w-4 text-emerald-600" />
                  Campaigns
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#94a3b8] group-hover:text-[#0f172a]" />
              </CardTitle>
              <CardDescription>
                {kpis.activeCampaigns} active · {kpis.totalCampaigns} total
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/accounts" className="group">
          <Card className="h-full hover:border-[#94a3b8] transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-amber-500" />
                  Sending Accounts
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#94a3b8] group-hover:text-[#0f172a]" />
              </CardTitle>
              <CardDescription>
                {kpis.verifiedAccCount} verified · {kpis.avgWarmup}% avg warm-up
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/mailbox/inbox" className="group">
          <Card className="h-full hover:border-[#94a3b8] transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-[#2563eb]" />
                  Direct Mailbox
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#94a3b8] group-hover:text-[#0f172a]" />
              </CardTitle>
              <CardDescription>
                {kpis.inboxCount} inbox · {kpis.totalSent} sent · {filteredFollowups.length} follow-ups
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/templates" className="group">
          <Card className="h-full hover:border-[#94a3b8] transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <FolderKanban className="h-4 w-4 text-indigo-600" />
                  Sequence Templates
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#94a3b8] group-hover:text-[#0f172a]" />
              </CardTitle>
              <CardDescription>
                {filteredFolders.length} angle folders ready
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
