'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
import BrandIcon from '@/components/BrandIcon';
import { AccountStatus, SendingAccount } from '@/lib/types';
import { useToast } from '@/components/ui/toast';
import CreateAccountDialog from './CreateAccountDialog';
import SupabaseSyncModal from '@/components/SupabaseSyncModal';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Flame,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';

interface DomainStatusItem {
  name: string;
  brandId: 'egostix_media' | 'exelth';
  status: string;
  verified: boolean;
}

const STATUS_STYLE: Record<AccountStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  warming: { label: 'Warming Up', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  paused: { label: 'Paused', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export default function AccountsView() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<SendingAccount[]>([]);
  const [domains, setDomains] = useState<DomainStatusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, domRes] = await Promise.all([
        fetch('/api/agent/accounts'),
        fetch('/api/system/domains'),
      ]);
      const accData = await accRes.json();
      const domData = await domRes.json();
      if (accData.ok && Array.isArray(accData.accounts)) {
        setAccounts(accData.accounts);
      }
      if (Array.isArray(domData.domains)) {
        setDomains(domData.domains);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const verifiedDomains = useMemo(
    () => domains.filter((d) => d.verified).map((d) => d.name),
    [domains]
  );

  const kpis = useMemo(() => {
    const activeAccounts = accounts.filter((a) => a.isVerified && a.status !== 'paused');
    const avgWarmup =
      activeAccounts.length > 0
        ? Math.round(
            activeAccounts.reduce((acc, a) => acc + a.warmupScore, 0) / activeAccounts.length
          )
        : 0;
    const totalCapacity = activeAccounts.reduce((acc, a) => acc + a.dailyLimit, 0);
    const totalSentToday = accounts.reduce((acc, a) => acc + a.sentToday, 0);
    return {
      total: accounts.length,
      verifiedCount: accounts.filter((a) => a.isVerified).length,
      avgWarmup,
      totalCapacity,
      totalSentToday,
    };
  }, [accounts]);

  const handleSyncResend = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/agent/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_resend' }),
      });
      const data = await res.json();
      if (data.ok) {
        setStatusMsg(data.message);
        toast.success('Resend domains synced', data.message);
        await loadAccounts();
      } else {
        toast.error('Resend sync failed', data.error);
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleTest = async (id: string) => {
    setStatusMsg(null);
    const res = await fetch('/api/agent/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test', id }),
    });
    const data = await res.json();
    if (data.ok) {
      setStatusMsg(data.message);
      toast.success('Account verified', data.message);
      loadAccounts();
    } else {
      toast.error('Verification failed', data.error);
    }
  };

  const handleToggleStatus = async (account: SendingAccount) => {
    if (!account.isVerified && account.provider === 'resend') {
      const msg = `Cannot activate ${account.email}: ${account.domain} is not verified on Resend.`;
      setStatusMsg(msg);
      toast.warning('Unverified domain', msg);
      return;
    }
    const nextStatus: AccountStatus = account.status === 'paused' ? 'active' : 'paused';
    await fetch('/api/agent/accounts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: account.id, status: nextStatus }),
    });
    toast.info(`Account ${nextStatus === 'active' ? 'activated' : 'paused'}`, account.email);
    loadAccounts();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/agent/accounts?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    toast.info('Account removed');
    loadAccounts();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0f172a]" />
            <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">
              Sending Accounts &amp; Warm-Up
            </h1>
          </div>
          <p className="text-xs text-[#64748b] mt-1">
            Manage verified Resend domains, Google, and Microsoft inboxes with warm-up limits.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setSyncModalOpen(true)}>
            <CloudUpload className="h-3.5 w-3.5 mr-1.5" />
            Sync to Supabase
          </Button>
          <Button variant="outline" onClick={handleSyncResend} disabled={syncing}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Resend'}
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Account
          </Button>
        </div>
      </div>

      {/* Live Resend Domains Strip */}
      {domains.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#0f172a] mr-1">Resend Domains:</span>
          {domains.map((d) => (
            <Badge
              key={d.name}
              variant="outline"
              className={
                d.verified
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }
            >
              {d.verified ? (
                <CheckCircle2 className="h-3 w-3 mr-1" />
              ) : (
                <AlertTriangle className="h-3 w-3 mr-1" />
              )}
              {d.name} · {d.verified ? 'Verified' : 'Not Connected'}
            </Badge>
          ))}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified / Total Accounts</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.verifiedCount} / {kpis.total}
              <ShieldCheck className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg. Active Warm-Up Health</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.avgWarmup}%
              <Flame className="h-4 w-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Live Daily Send Capacity</CardDescription>
            <CardTitle className="text-2xl flex items-center justify-between">
              {kpis.totalSentToday} / {kpis.totalCapacity}
              <Zap className="h-4 w-4 text-[#64748b]" />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Accounts Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured Sending Inboxes</CardTitle>
          <CardDescription>
            Only verified, active accounts are selectable in Direct Mailbox and Email Campaigns.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-xs text-[#64748b]">
              Loading sending accounts...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Warm-Up Health</TableHead>
                  <TableHead>Daily Quota</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((acc) => {
                  const st = STATUS_STYLE[acc.status] || STATUS_STYLE.warming;
                  return (
                    <TableRow key={acc.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <BrandIcon brandId={acc.brandId} className="h-4 w-4 shrink-0" />
                          <div>
                            <div className="font-medium text-xs text-[#0f172a]">
                              {acc.email}
                            </div>
                            <div className="text-[11px] text-[#64748b]">
                              {acc.label} · {acc.provider.toUpperCase()}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {acc.isVerified ? (
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-700 border-emerald-200"
                          >
                            Verified
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="bg-red-50 text-red-700 border-red-200"
                          >
                            Unverified Domain
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={st.className}>
                          {st.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="w-44">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-[#64748b]">
                            <span>Warm-up</span>
                            <span className="font-medium text-[#0f172a]">
                              {acc.warmupScore}%
                            </span>
                          </div>
                          <Progress value={acc.warmupScore} />
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-[#475569]">
                        {acc.sentToday} / {acc.dailyLimit}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleTest(acc.id)}
                            title="Test & verify account"
                          >
                            Test
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleStatus(acc)}
                            title={acc.status === 'paused' ? 'Activate' : 'Pause'}
                          >
                            {acc.status === 'paused' ? (
                              <Play className="h-3.5 w-3.5" />
                            ) : (
                              <Pause className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(acc.id)}
                            title="Delete account"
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

      <CreateAccountDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        verifiedDomains={verifiedDomains}
        onCreated={loadAccounts}
      />

      <SupabaseSyncModal
        open={syncModalOpen}
        onOpenChange={setSyncModalOpen}
        onCompleted={loadAccounts}
      />
    </div>
  );
}
