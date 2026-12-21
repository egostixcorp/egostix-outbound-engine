'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import BrandIcon from '@/components/BrandIcon';
import { useToast } from '@/components/ui/toast';
import { Campaign, Lead } from '@/lib/types';
import {
  ArrowLeft,
  AtSign,
  CheckCircle2,
  FolderKanban,
  Mail,
  MailX,
  Pause,
  Play,
  Rocket,
  SendHorizontal,
  Tag,
  Users,
} from 'lucide-react';

interface SequenceTouch {
  touchStage: 1 | 2 | 3;
  name?: string;
  subject: string;
  body: string;
  folderId?: string;
}

interface CampaignDetailViewProps {
  campaignId: string;
}

type LeadTab = 'all' | 'email_ready' | 'no_email' | 'sent' | 'replied';

export default function CampaignDetailView({ campaignId }: CampaignDetailViewProps) {
  const toast = useToast();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [touches, setTouches] = useState<SequenceTouch[]>([]);
  const [sentByEmail, setSentByEmail] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchMsg, setDispatchMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LeadTab>('all');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [campRes, leadsRes, tmplRes, histRes] = await Promise.all([
        fetch(`/api/agent/campaigns?id=${encodeURIComponent(campaignId)}`),
        fetch('/api/leads'),
        fetch('/api/agent/templates'),
        fetch('/api/mail/history'),
      ]);

      const campJson = await campRes.json();
      const leadsJson = await leadsRes.json();
      const tmplJson = await tmplRes.json();
      const histJson = await histRes.json().catch(() => ({}));

      const map: Record<string, string> = {};
      const msgs = Array.isArray(histJson.messages)
        ? histJson.messages
        : Array.isArray(histJson.history)
        ? histJson.history
        : [];
      for (const m of msgs) {
        const toList = Array.isArray(m.to) ? m.to : [String(m.to || '')];
        for (const t of toList) {
          if (t && m.from && !map[t.toLowerCase()]) {
            map[t.toLowerCase()] = String(m.from);
          }
        }
      }
      setSentByEmail(map);

      const loadedCampaign: Campaign | null = campJson.ok ? campJson.campaign : null;
      setCampaign(loadedCampaign);

      if (Array.isArray(leadsJson.leads)) {
        setLeads(leadsJson.leads);
      }

      if ((tmplJson.ok || tmplJson.success) && tmplJson.templates && loadedCampaign) {
        const allTmpls = Object.values(tmplJson.templates) as (SequenceTouch & { folderName?: string })[];
        const matchingFolder = Array.isArray(tmplJson.folders)
          ? tmplJson.folders.find(
              (f: any) =>
                f.id === loadedCampaign.folderId ||
                (loadedCampaign.folderName && f.name === loadedCampaign.folderName)
            )
          : null;
        const targetFolderId = matchingFolder?.id || loadedCampaign.folderId;
        const matchingTouches = allTmpls
          .filter(
            (t) =>
              t.folderId === targetFolderId ||
              t.folderId === loadedCampaign.folderId ||
              (loadedCampaign.folderName && t.folderName === loadedCampaign.folderName)
          )
          .sort((a, b) => a.touchStage - b.touchStage);
        setTouches(matchingTouches);
      }
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const categoryLeads = useMemo(() => {
    if (!campaign) return [];
    const targetCat = campaign.leadFilter?.clientCategory;
    return leads.filter((l) => {
      if (l.brandId !== campaign.brandId) return false;
      if (campaign.brandId === 'egostix_media' && l.industry === 'Healthcare/Clinics') return false;
      if (targetCat && targetCat !== 'all') {
        const cat = (l.rawCategory || l.sheetName)?.trim();
        if (cat !== targetCat) return false;
      }
      return true;
    });
  }, [campaign, leads]);

  const stats = useMemo(() => {
    const emailReady = categoryLeads.filter((l) => Boolean(l.email && l.email.includes('@')));
    const noEmail = categoryLeads.filter((l) => !l.email || !l.email.includes('@'));
    const sent = emailReady.filter((l) => l.status === 'sent' || l.status === 'replied');
    const replied = emailReady.filter((l) => l.status === 'replied');
    const pendingSendable = emailReady.filter((l) => l.status === 'pending');
    return {
      total: categoryLeads.length,
      emailReadyCount: emailReady.length,
      noEmailCount: noEmail.length,
      sentCount: sent.length,
      repliedCount: replied.length,
      pendingSendable,
    };
  }, [categoryLeads]);

  const filteredLeads = useMemo(() => {
    return categoryLeads.filter((l) => {
      const hasEmail = Boolean(l.email && l.email.includes('@'));
      if (activeTab === 'email_ready') return hasEmail;
      if (activeTab === 'no_email') return !hasEmail;
      if (activeTab === 'sent') return hasEmail && l.status === 'sent';
      if (activeTab === 'replied') return hasEmail && l.status === 'replied';
      return true;
    });
  }, [categoryLeads, activeTab]);

  const handleToggleStatus = async (action: 'launch' | 'pause' | 'resume') => {
    if (!campaign) return;
    await fetch('/api/agent/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaign_id: campaign.id, action }),
    });
    loadDetail();
  };

  const handleDispatchTouch1 = async () => {
    if (!campaign || stats.pendingSendable.length === 0) return;
    setDispatching(true);
    setDispatchMsg(null);
    try {
      const dispatchedIds = stats.pendingSendable.map((l) => l.id);
      const res = await fetch('/api/agent/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_ids: dispatchedIds,
          brand_id: campaign.brandId,
          sender_id: campaign.senderId,
          custom_prefix: campaign.customPrefix || '',
          touch_stage: 1,
          auto_follow_up: campaign.autoFollowUp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Dispatch failed');
      }
      await fetch('/api/agent/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record_dispatch',
          campaign_id: campaign.id,
          dispatched_lead_ids: dispatchedIds,
          touch_stage: 1,
        }),
      });
      const msg = `Dispatched Touch 1 to ${data.dispatched ?? dispatchedIds.length} email-ready leads.`;
      setDispatchMsg(msg);
      toast.success('Batch dispatched', msg);
      await loadDetail();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Failed to dispatch';
      setDispatchMsg(errMsg);
      toast.error('Dispatch failed', errMsg);
    } finally {
      setDispatching(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto text-xs text-[#64748b]">
        Loading campaign details...
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-4">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-xs text-[#475569] hover:text-[#0f172a]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Campaigns
        </Link>
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#64748b]">
            Campaign not found.
          </CardContent>
        </Card>
      </div>
    );
  }

  const sendingDomain =
    campaign.brandId === 'exelth' ? 'outreach.exelth.com' : 'outreach.egostix.com';
  const senderEmail = `${campaign.customPrefix || campaign.senderId}@${sendingDomain}`;
  const categoryLabel =
    campaign.leadFilter?.clientCategory && campaign.leadFilter.clientCategory !== 'all'
      ? campaign.leadFilter.clientCategory
      : 'All Categories';

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Breadcrumb & Header */}
      <div className="space-y-3">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748b] hover:text-[#0f172a]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Campaigns
        </Link>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <BrandIcon brandId={campaign.brandId} className="h-5 w-5" />
              <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">
                {campaign.name}
              </h1>
              <Badge variant="outline" className="capitalize">
                {campaign.status}
              </Badge>
              <Badge variant="outline" className="bg-slate-50 text-[#334155]">
                <Tag className="h-3 w-3 mr-1" />
                {categoryLabel}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748b]">
              <span className="inline-flex items-center gap-1">
                <AtSign className="h-3.5 w-3.5" />
                Sender: <strong className="text-[#0f172a] font-medium">{senderEmail}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <FolderKanban className="h-3.5 w-3.5" />
                Template: <strong className="text-[#0f172a] font-medium">{campaign.folderName || 'Default'}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {campaign.status === 'active' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleToggleStatus('pause')}
              >
                <Pause className="h-3.5 w-3.5 mr-1.5" />
                Pause
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleToggleStatus(campaign.status === 'paused' ? 'resume' : 'launch')
                }
              >
                <Play className="h-3.5 w-3.5 mr-1.5" />
                {campaign.status === 'paused' ? 'Resume' : 'Mark Active'}
              </Button>
            )}
            <Button
              size="sm"
              disabled={dispatching || stats.pendingSendable.length === 0}
              onClick={handleDispatchTouch1}
            >
              <Rocket className="h-3.5 w-3.5 mr-1.5" />
              {dispatching
                ? 'Sending...'
                : `Send Touch 1 (${stats.pendingSendable.length} emails)`}
            </Button>
          </div>
        </div>

        {dispatchMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
            {dispatchMsg}
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Category Leads</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {stats.total}
              <Users className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sendable (Has Email)</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between text-emerald-700">
              {stats.emailReadyCount}
              <Mail className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Skipped (No Email)</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between text-amber-700">
              {stats.noEmailCount}
              <MailX className="h-4 w-4 text-amber-600" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sent / Replied</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {stats.sentCount} / {stats.repliedCount}
              <SendHorizontal className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Leads Table + Sequence Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base">Campaign Audience</CardTitle>
                <CardDescription>
                  Only leads with a valid email address will be dispatched.
                </CardDescription>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#e2e8f0] bg-slate-50 p-1">
                {(
                  [
                    { id: 'all', label: `All (${stats.total})` },
                    { id: 'email_ready', label: `Has Email (${stats.emailReadyCount})` },
                    { id: 'no_email', label: `No Email (${stats.noEmailCount})` },
                    { id: 'sent', label: `Sent (${stats.sentCount})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      activeTab === t.id
                        ? 'bg-white text-[#0f172a] shadow-xs'
                        : 'text-[#64748b] hover:text-[#0f172a]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company / Lead</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Touch</TableHead>
                  <TableHead>Delivery Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLeads.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-xs text-[#64748b]">
                      No leads match this filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLeads.map((lead) => {
                    const hasEmail = Boolean(lead.email && lead.email.includes('@'));
                    return (
                      <TableRow key={lead.id}>
                        <TableCell>
                          <div className="font-medium text-xs text-[#0f172a]">
                            {lead.companyName}
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            {lead.founderName}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          {hasEmail ? (
                            <span className="text-[#0f172a]">{lead.email}</span>
                          ) : (
                            <span className="text-amber-700 italic">No email address</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-[#475569]">
                          Touch {lead.touchStage || 1}
                        </TableCell>
                        <TableCell>
                          {!hasEmail ? (
                            <Badge
                              variant="outline"
                              className="bg-amber-50 text-amber-700 border-amber-200"
                            >
                              Skipped (No Email)
                            </Badge>
                          ) : lead.status === 'replied' ? (
                            <div className="space-y-0.5">
                              <Badge
                                variant="outline"
                                className="bg-emerald-50 text-emerald-700 border-emerald-200"
                              >
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Replied
                              </Badge>
                              {sentByEmail[lead.email.toLowerCase()] && (
                                <div className="text-[10px] font-mono text-[#64748b] truncate max-w-[180px]">
                                  via {sentByEmail[lead.email.toLowerCase()]}
                                </div>
                              )}
                            </div>
                          ) : lead.status === 'sent' ? (
                            <div className="space-y-0.5">
                              <Badge
                                variant="outline"
                                className="bg-blue-50 text-blue-700 border-blue-200"
                              >
                                Sent
                              </Badge>
                              {sentByEmail[lead.email.toLowerCase()] && (
                                <div className="text-[10px] font-mono text-[#64748b] truncate max-w-[180px]">
                                  via {sentByEmail[lead.email.toLowerCase()]}
                                </div>
                              )}
                            </div>
                          ) : (
                            <Badge variant="outline" className="bg-slate-50 text-slate-700">
                              Ready to Send
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Sequence Template Preview */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attached Sequence</CardTitle>
            <CardDescription>
              {campaign.folderName || 'Sequence Template'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {touches.length === 0 ? (
              <p className="text-xs text-[#64748b]">
                No touches found for this template folder.
              </p>
            ) : (
              touches.map((t) => (
                <div
                  key={t.touchStage}
                  className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="bg-white text-[10px]">
                      Touch {t.touchStage}
                    </Badge>
                  </div>
                  <p className="text-xs font-semibold text-[#0f172a] line-clamp-1">
                    {t.subject || '(No subject)'}
                  </p>
                  <p className="text-[11px] text-[#475569] line-clamp-3 whitespace-pre-line">
                    {t.body}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
