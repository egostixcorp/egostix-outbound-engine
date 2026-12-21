'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BrandId, Campaign, CampaignStatus } from '@/lib/types';
import { useToast } from '@/components/ui/toast';
import CreateCampaignDialog from './CreateCampaignDialog';
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  Trash2,
  Users,
  SendHorizontal,
  MessageSquare,
} from 'lucide-react';

interface CampaignsViewProps {
  activeBrand?: BrandId;
}

const STATUS_BADGE: Record<CampaignStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  paused: { label: 'Paused', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  completed: { label: 'Completed', className: 'bg-blue-50 text-blue-700 border-blue-200' },
};

export default function CampaignsView({ activeBrand = 'egostix_media' }: CampaignsViewProps) {
  const router = useRouter();
  const toast = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [folders, setFolders] = useState<Array<{ id: string; name: string; brandId: BrandId; industry?: string }>>([]);
  const [leads, setLeads] = useState<Array<{ id: string; brandId: BrandId; industry: any; email?: string; capitalTier: any; rawCategory?: string; sheetName?: string; status: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | CampaignStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [campRes, tmplRes, leadsRes] = await Promise.all([
        fetch('/api/agent/campaigns'),
        fetch('/api/agent/templates'),
        fetch('/api/leads'),
      ]);
      const campJson = await campRes.json();
      const tmplJson = await tmplRes.json();
      const leadsJson = await leadsRes.json();

      if ((campJson.ok || campJson.success) && Array.isArray(campJson.campaigns)) {
        setCampaigns(campJson.campaigns);
      }
      if ((tmplJson.ok || tmplJson.success) && Array.isArray(tmplJson.folders)) {
        setFolders(tmplJson.folders);
      }
      if (Array.isArray(leadsJson)) {
        setLeads(leadsJson);
      } else if (Array.isArray(leadsJson.leads)) {
        setLeads(leadsJson.leads);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      return true;
    });
  }, [campaigns, statusFilter]);

  const kpis = useMemo(() => {
    const activeCount = campaigns.filter((c) => c.status === 'active').length;
    const totalEnrolled = campaigns.reduce((acc, c) => acc + (c.stats?.totalLeads || 0), 0);
    const totalSent = campaigns.reduce((acc, c) => acc + (c.stats?.sentCount || 0), 0);
    const totalReplies = campaigns.reduce((acc, c) => acc + (c.stats?.repliedCount || 0), 0);
    const replyRate = totalSent > 0 ? Math.round((totalReplies / totalSent) * 100) : 0;
    return { activeCount, totalEnrolled, totalSent, replyRate };
  }, [campaigns]);

  const handleAction = async (campaignId: string, action: 'launch' | 'pause' | 'resume') => {
    const res = await fetch('/api/agent/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaign_id: campaignId, action }),
    });
    if (res.ok) toast.success(`Campaign ${action}ed`);
    else toast.error('Action failed', `Could not ${action} campaign.`);
    loadData();
  };

  const handleDelete = async (campaignId: string) => {
    const res = await fetch(`/api/agent/campaigns?id=${encodeURIComponent(campaignId)}`, {
      method: 'DELETE',
    });
    if (res.ok) toast.info('Campaign deleted');
    else toast.error('Delete failed');
    loadData();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[#0f172a]" />
            <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">
              Email Campaigns
            </h1>
          </div>
          <p className="text-xs text-[#64748b] mt-1">
            Orchestrate segmented lead lists, 3-touch sequence templates, and automated follow-ups.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-1.5" />
          New Campaign
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Campaigns</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.activeCount}
              <Megaphone className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Enrolled Leads</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.totalEnrolled}
              <Users className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg. Reply Rate</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.replyRate}%
              <MessageSquare className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Campaigns Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle className="text-base">All Campaigns</CardTitle>
            <div className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-slate-50 p-1">
              {(['all', 'active', 'draft', 'paused'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                    statusFilter === tab
                      ? 'bg-white text-[#0f172a] shadow-xs'
                      : 'text-[#64748b] hover:text-[#0f172a]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-xs text-[#64748b]">
              Loading campaigns...
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <SendHorizontal className="h-8 w-8 text-slate-300 mx-auto" />
              <div>
                <p className="text-sm font-medium text-[#0f172a]">No campaigns yet</p>
                <p className="text-xs text-[#64748b]">
                  Create your first campaign to connect a lead segment with a 3-touch sequence.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create Campaign
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Sequence</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCampaigns.map((c) => {
                  const badge = STATUS_BADGE[c.status] || STATUS_BADGE.draft;
                  const total = c.stats?.totalLeads || 0;
                  const emailReady = c.stats?.emailReadyLeads ?? total;
                  const sent = c.stats?.sentCount || 0;
                  const pct = emailReady > 0 ? Math.round((sent / emailReady) * 100) : 0;
                  const categoryLabel =
                    c.leadFilter?.clientCategory && c.leadFilter.clientCategory !== 'all'
                      ? c.leadFilter.clientCategory
                      : 'All Categories';

                  return (
                    <TableRow
                      key={c.id}
                      onClick={() => router.push(`/campaigns/${c.id}`)}
                      className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                    >
                      <TableCell>
                        <div className="font-medium text-xs text-[#0f172a]">{c.name}</div>
                        <div className="text-[11px] text-[#64748b]">
                          {c.brandId === 'exelth' ? 'Exelth' : 'Egostix Media'} · Sender: {c.senderId}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={badge.className}>
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-slate-50 text-[#334155] border-slate-200 font-normal">
                          {categoryLabel}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-[#475569]">
                        {c.folderName || 'Default Sequence'}
                      </TableCell>
                      <TableCell className="w-48">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-[#64748b]">
                            <span>{sent}/{emailReady} with email</span>
                            <span>{total} total</span>
                          </div>
                          <Progress value={pct} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          {c.status === 'active' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAction(c.id, 'pause')}
                              title="Pause campaign"
                            >
                              <Pause className="h-3.5 w-3.5" />
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAction(c.id, c.status === 'paused' ? 'resume' : 'launch')}
                              title="Launch campaign"
                            >
                              <Play className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(c.id)}
                            title="Delete campaign"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateCampaignDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        activeBrand={activeBrand}
        folders={folders}
        leads={leads}
        onCreated={loadData}
      />
    </div>
  );
}
