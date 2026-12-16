'use client';

import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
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
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import { useKpi } from '@/components/KpiProvider';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';

const PIE_COLORS = ['#10b981', '#f59e0b'];

export default function KpiView() {
  const { kpi, loading, refreshKpis, checkFounderCollision } = useKpi();
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupFounder, setLookupFounder] = useState<'titas' | 'arun'>('titas');

  const lookupResult = lookupQuery.trim()
    ? checkFounderCollision(lookupQuery, lookupFounder)
    : null;

  if (loading && !kpi) {
    return (
      <div className="p-6 max-w-7xl mx-auto text-xs text-[#64748b]">
        Computing live KPIs from Local JSON &amp; Supabase...
      </div>
    );
  }

  const ns = kpi?.northStar || {
    positiveReplyRate: 0,
    conversionRate: 0,
    closedWonCount: 0,
    sentLeadsCount: 0,
    repliedCount: 0,
  };
  const ft = kpi?.features || {
    emailReadyRatio: 0,
    emailReadyCount: 0,
    dmOnlyCount: 0,
    totalLeads: 0,
    avgIcpScore: 0,
    avgWarmupScore: 0,
    verifiedAccounts: 0,
    dailyQuotaUtilization: 0,
    totalSentToday: 0,
    totalDailyLimit: 0,
    folderCount: 0,
    activeCampaigns: 0,
    totalCampaigns: 0,
    bestCategory: 'N/A',
    touch2And3Lift: 0,
    scheduledFollowUps: 0,
    sentFollowUps: 0,
  };

  const cs = kpi?.chartSeries || {
    normalizerSplit: [],
    pipelineIcpBuckets: [],
    accountWarmup: [],
    accountQuota: [],
    templateTouchStats: [],
    campaignPerformance: [],
    mailboxVelocity: [],
  };

  const founderSplit = kpi?.founderSplit || [];
  const collisions = kpi?.collisions || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Target className="h-5 w-5 text-[#0f172a]" />
            <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">
              Founder KPIs &amp; Collision Guard
            </h1>
            <Badge variant="outline" className="bg-slate-50 text-[10px] font-mono">
              <Database className="h-3 w-3 mr-1 text-emerald-600" />
              {kpi?.storageBackend === 'supabase' ? 'Supabase + Local' : 'Local JSON'}
            </Badge>
          </div>
          <p className="text-xs text-[#64748b] mt-1">
            Individual feature analytics across Normalizer, Pipeline, Accounts, Templates, Campaigns &amp; Mailbox.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => void refreshKpis()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Recalculate KPIs
        </Button>
      </div>

      {/* North Star Revenue KPIs */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[#0f172a]">North Star Revenue KPIs</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Positive Reply Rate</CardDescription>
              <CardTitle className="text-3xl flex items-center justify-between text-[#2563eb]">
                {ns.positiveReplyRate}%
                <TrendingUp className="h-5 w-5 text-[#2563eb]" />
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-[#64748b]">
              <code>replied ({ns.repliedCount}) / sent ({ns.sentLeadsCount})</code> · Target: 5%–12%
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Reply-to-Win Conversion</CardDescription>
              <CardTitle className="text-3xl flex items-center justify-between text-emerald-700">
                {ns.conversionRate}%
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-[#64748b]">
              <code>won ({ns.closedWonCount}) / replied ({ns.repliedCount})</code>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Closed-Won Deals</CardDescription>
              <CardTitle className="text-3xl flex items-center justify-between text-[#0f172a]">
                {ns.closedWonCount}
                <Trophy className="h-5 w-5 text-amber-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-[#64748b]">
              Best Niche: <strong>{ft.bestCategory}</strong> · DM-Only: <strong>{ft.dmOnlyCount}</strong>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 7 Individual Feature Charts */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[#0f172a]">Feature-by-Feature Performance</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Data Normalizer */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">1. Data Normalizer (Email Readiness)</CardTitle>
              <CardDescription>
                {ft.emailReadyRatio}% email-ready ({ft.emailReadyCount} email · {ft.dmOnlyCount} DM-only)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <ChartContainer className="h-[210px]">
                <PieChart>
                  <Tooltip content={<ChartTooltipContent />} />
                  <Pie
                    data={cs.normalizerSplit}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {cs.normalizerSplit.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="flex justify-center gap-3 text-[11px]">
                {cs.normalizerSplit.map((item, idx) => (
                  <span key={item.name} className="inline-flex items-center gap-1.5 text-[#334155]">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                    {item.name}: <strong>{item.value}</strong>
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 2. Pipeline & ICP Score */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">2. Pipeline &amp; ICP Score Distribution</CardTitle>
              <CardDescription>
                Avg ICP Score: {ft.avgIcpScore} across {ft.totalLeads} leads
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer className="h-[230px]">
                <BarChart data={cs.pipelineIcpBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" name="Leads" fill="#0f172a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* 3. Sending Accounts Warm-Up */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">3. Sending Accounts Warm-Up Health</CardTitle>
              <CardDescription>
                Avg Warm-Up: {ft.avgWarmupScore}% across {ft.verifiedAccounts} active inboxes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer className="h-[230px]">
                <BarChart data={cs.accountWarmup}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="account" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="warmupScore" name="Warm-Up %" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* 4. Daily Quota Headroom */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">4. Daily Quota Utilization</CardTitle>
              <CardDescription>
                {ft.totalSentToday} / {ft.totalDailyLimit} sent today ({ft.dailyQuotaUtilization}% used)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer className="h-[230px]">
                <BarChart data={cs.accountQuota}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="account" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="sentToday" name="Sent Today" stackId="q" fill="#2563eb" />
                  <Bar dataKey="remaining" name="Remaining" stackId="q" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* 5. Sequence Templates Touch 1 / 2 / 3 */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">5. Sequence Templates (Touch 1 / 2 / 3)</CardTitle>
              <CardDescription>
                {ft.folderCount} angle folders · Touch 2/3 Reply Lift: {ft.touch2And3Lift}%
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer className="h-[230px]">
                <BarChart data={cs.templateTouchStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="touch" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="sent" name="Sent" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="replies" name="Replies" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* 6. Campaigns Performance */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">6. Campaigns Performance</CardTitle>
              <CardDescription>
                {ft.activeCampaigns} active of {ft.totalCampaigns} campaigns · Email-ready vs Sent vs Replied
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer className="h-[230px]">
                <BarChart data={cs.campaignPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="emailReady" name="Email-Ready" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sent" name="Sent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="replied" name="Replied" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* 7. Direct Mailbox & Auto Follow-Ups */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                7. Direct Mailbox, Inbox &amp; Auto Follow-Ups (14-Day Velocity)
              </CardTitle>
              <CardDescription>
                {ft.scheduledFollowUps} scheduled follow-ups · {ft.sentFollowUps} follow-ups sent
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer className="h-[230px]">
                <LineChart data={cs.mailboxVelocity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Line type="monotone" dataKey="directSent" name="Direct Sent" stroke="#2563eb" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="inboxReplies" name="Inbox Replies" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="followups" name="Follow-Ups" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Co-Founder Split & Duplicate Pitch Collision Guard */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[#0f172a]">
          Co-Founder Split &amp; Duplicate Pitch Guard
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-[#2563eb]" />
                Titas vs. Arun Roy Scorecard
              </CardTitle>
              <CardDescription>
                Leads owned, emails dispatched, replies, and closed deals per founder
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ChartContainer className="h-[200px]">
                <BarChart data={founderSplit}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0f172a' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="leadsOwned" name="Leads Owned" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="emailsSent" name="Emails Sent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="replies" name="Replies" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>

              <div className="grid grid-cols-2 gap-3">
                {founderSplit.map((f) => (
                  <div
                    key={f.founderId}
                    className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0f172a]">{f.name}</span>
                      <Badge variant="outline" className="bg-white text-[10px] font-mono">
                        {f.replyRate}% reply
                      </Badge>
                    </div>
                    <div className="text-[11px] text-[#64748b]">
                      {f.leadsOwned} owned · {f.emailsSent} sent · {f.won} won
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    Duplicate Pitch Collision Guard
                  </CardTitle>
                  <CardDescription>
                    Prevents Titas and Arun from pitching the same client twice
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className={
                    collisions.length === 0
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-red-50 text-red-700 border-red-200'
                  }
                >
                  {collisions.length} Collisions
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-[#e2e8f0] bg-slate-50 p-3 space-y-2">
                <div className="text-[11px] font-semibold text-[#0f172a]">
                  Pre-Pitch Collision Check
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="h-3.5 w-3.5 text-[#94a3b8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <Input
                      className="h-8 pl-8 text-xs bg-white"
                      placeholder="Type client email or company name..."
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Checking as founder"
                    value={lookupFounder}
                    onChange={(e) => setLookupFounder(e.target.value as 'titas' | 'arun')}
                    className="h-8 rounded-md border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a]"
                  >
                    <option value="titas">As Titas</option>
                    <option value="arun">As Arun</option>
                  </select>
                </div>
                {lookupQuery.trim() && (
                  <div className="text-[11px] pt-1">
                    {lookupResult ? (
                      <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Collision warning: {lookupResult.reason}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        Clear to pitch — no activity from the other founder.
                      </span>
                    )}
                  </div>
                )}
              </div>

              {collisions.length === 0 ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-900">
                      Zero Founder Collisions Detected
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Titas and Arun Roy have clean, non-overlapping outbound territories.
                    </p>
                  </div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Contact</TableHead>
                      <TableHead>Founders</TableHead>
                      <TableHead>Last Touch</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {collisions.map((c) => (
                      <TableRow key={c.key}>
                        <TableCell className="text-xs font-medium text-[#0f172a]">
                          {c.leadEmail || c.companyName}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[10px]">
                            {c.founders.join(' + ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[11px] text-[#64748b] font-mono">
                          {new Date(c.lastTouchedAt).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
