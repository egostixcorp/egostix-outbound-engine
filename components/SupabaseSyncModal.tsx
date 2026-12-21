'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/toast';
import type { SyncComparisonItem, SyncTableKey } from '@/lib/supabase-full-sync';
import {
  CheckCircle2,
  Clock,
  CloudUpload,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';

interface SyncStepItem {
  key: SyncTableKey;
  label: string;
  file: string;
  table: string;
  status: 'pending' | 'running' | 'done' | 'skipped' | 'error';
  uploaded?: number;
  error?: string;
}

const INITIAL_STEPS: SyncStepItem[] = [
  { key: 'campaign_folders', label: 'Campaign Folders', file: 'folders.json', table: 'campaign_folders', status: 'pending' },
  { key: 'sequence_templates', label: 'Sequence Templates', file: 'templates.json', table: 'sequence_templates', status: 'pending' },
  { key: 'leads', label: 'Pipeline Leads', file: 'leads.json', table: 'leads', status: 'pending' },
  { key: 'campaigns', label: 'Email Campaigns', file: 'campaigns.json', table: 'campaigns', status: 'pending' },
  { key: 'campaign_enrollments', label: 'Campaign Enrollments', file: 'campaigns + leads', table: 'campaign_enrollments', status: 'pending' },
  { key: 'sending_accounts', label: 'Sending Accounts', file: 'accounts.json', table: 'sending_accounts', status: 'pending' },
  { key: 'sent_messages', label: 'Sent History', file: 'sent-history.json', table: 'sent_messages', status: 'pending' },
  { key: 'follow_up_jobs', label: 'Follow-Up Queue', file: 'followups.json', table: 'follow_up_jobs', status: 'pending' },
  { key: 'map_search_zones', label: 'Leads Map History', file: 'map-zones.json', table: 'map_search_zones', status: 'pending' },
  { key: 'google_maps_usage', label: 'Google Maps Quota', file: 'google-maps-usage.json', table: 'google_maps_usage', status: 'pending' },
  { key: 'kpi_events', label: 'KPI Funnel Events', file: 'kpi-events.json', table: 'kpi_events', status: 'pending' },
  { key: 'app_settings', label: 'Workspace Settings', file: 'settings.json', table: 'app_settings', status: 'pending' },
];

interface SupabaseSyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted?: () => void;
  onInspectTable?: (key: SyncTableKey) => void;
}

function renderDiffBadge(item?: SyncComparisonItem) {
  if (!item) return null;
  switch (item.status) {
    case 'in_sync':
      return (
        <Badge
          variant="outline"
          className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] whitespace-nowrap"
        >
          In Sync
        </Badge>
      );
    case 'new_local':
      return (
        <Badge
          variant="outline"
          className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] whitespace-nowrap font-mono"
        >
          +{item.delta} Local
        </Badge>
      );
    case 'never_synced':
      return (
        <Badge
          variant="outline"
          className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] whitespace-nowrap"
        >
          Pending Sync
        </Badge>
      );
    case 'remote_ahead':
      return (
        <Badge
          variant="outline"
          className="bg-purple-50 text-purple-700 border-purple-200 text-[10px] whitespace-nowrap"
        >
          Remote +{Math.abs(item.delta)}
        </Badge>
      );
    default:
      return (
        <Badge
          variant="outline"
          className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] whitespace-nowrap"
        >
          Modified
        </Badge>
      );
  }
}

export default function SupabaseSyncModal({
  open,
  onOpenChange,
  onCompleted,
  onInspectTable,
}: SupabaseSyncModalProps) {
  const toast = useToast();
  const [phase, setPhase] = useState<'compare' | 'syncing' | 'finished'>('compare');
  const [steps, setSteps] = useState<SyncStepItem[]>(INITIAL_STEPS);
  const [comparison, setComparison] = useState<SyncComparisonItem[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<SyncTableKey>>(new Set());

  const loadComparison = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const res = await fetch('/api/system/sync-supabase');
      const data = await res.json();
      if (res.ok && data.ok) {
        const list: SyncComparisonItem[] = Array.isArray(data.comparison) ? data.comparison : [];
        setComparison(list);
        setLastSyncedAt(data.lastSyncedAt || null);
        setSelectedKeys(new Set(list.filter((c) => c.needsSync).map((c) => c.key)));
      }
    } catch {
      // Keep fallback UI usable
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setPhase('compare');
      setSteps(INITIAL_STEPS);
      void loadComparison();
    }
  }, [open, loadComparison]);

  const completedCount = steps.filter(
    (s) => s.status === 'done' || s.status === 'skipped' || s.status === 'error'
  ).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  const resetAndClose = () => {
    setPhase('compare');
    setSteps(INITIAL_STEPS);
    onOpenChange(false);
  };

  const runSyncForKeys = async (keysToSync: Set<SyncTableKey>) => {
    setPhase('syncing');
    setSteps(
      INITIAL_STEPS.map((s) => ({
        ...s,
        status: keysToSync.has(s.key) ? 'pending' : 'skipped',
      }))
    );

    let syncedCount = 0;
    for (let i = 0; i < INITIAL_STEPS.length; i++) {
      const current = INITIAL_STEPS[i];
      if (!keysToSync.has(current.key)) continue;

      setSteps((prev) =>
        prev.map((s) => (s.key === current.key ? { ...s, status: 'running' } : s))
      );

      try {
        const res = await fetch('/api/system/sync-supabase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ step: current.key }),
        });
        const data = await res.json();
        if (data.ok) syncedCount++;
        setSteps((prev) =>
          prev.map((s) =>
            s.key === current.key
              ? {
                  ...s,
                  status: data.ok ? 'done' : 'error',
                  uploaded: data.uploaded ?? 0,
                  error: data.error,
                }
              : s
          )
        );
      } catch (err) {
        setSteps((prev) =>
          prev.map((s) =>
            s.key === current.key
              ? {
                  ...s,
                  status: 'error',
                  error: err instanceof Error ? err.message : 'Network error',
                }
              : s
          )
        );
      }
    }

    setPhase('finished');
    await loadComparison();
    toast.success('Supabase sync complete', `Synced ${syncedCount} table(s).`);
    onCompleted?.();
  };

  const compMap = new Map(comparison.map((c) => [c.key, c]));
  const changedCount = comparison.filter((c) => c.needsSync).length;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && resetAndClose()}>
      <DialogContent onClose={resetAndClose} className="max-w-2xl p-6">
        <DialogHeader className="mb-3">
          <div className="flex items-center justify-between gap-3 pr-6">
            <DialogTitle className="text-lg font-semibold text-[#0f172a] flex items-center gap-2">
              <CloudUpload className="h-5 w-5 text-[#2563eb] shrink-0" />
              Local ↔ Supabase Sync Comparison
            </DialogTitle>
            {lastSyncedAt && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#e2e8f0] bg-slate-50 px-2 py-0.5 text-[10px] font-mono text-[#475569]">
                <Clock className="h-3 w-3" />
                {new Date(lastSyncedAt).toLocaleString([], {
                  month: 'short',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
          <DialogDescription className="text-xs text-[#64748b]">
            Compare local <code>data/*.json</code> tables against Supabase Postgres and upload only what changed.
          </DialogDescription>
        </DialogHeader>

        {phase === 'compare' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedKeys(new Set(comparison.filter((c) => c.needsSync).map((c) => c.key)))
                  }
                  className="text-[11px] font-semibold text-[#2563eb] hover:underline"
                >
                  Select Changed ({changedCount})
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedKeys(new Set(INITIAL_STEPS.map((s) => s.key)))}
                  className="text-[11px] font-medium text-[#475569] hover:text-[#0f172a]"
                >
                  Select All ({INITIAL_STEPS.length})
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedKeys(new Set())}
                  className="text-[11px] font-medium text-[#64748b] hover:text-[#0f172a]"
                >
                  Clear
                </button>
              </div>
              <button
                type="button"
                onClick={() => void loadComparison()}
                disabled={loadingAudit}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] hover:text-[#0f172a]"
              >
                <RefreshCw className={`h-3 w-3 ${loadingAudit ? 'animate-spin' : ''}`} />
                Refresh Diff
              </button>
            </div>

            <div className="rounded-lg border border-[#e2e8f0] bg-white overflow-x-auto">
              <div className="min-w-[460px]">
              <div className="grid grid-cols-[24px_1fr_64px_76px_110px] items-center gap-2 px-3 py-2 bg-[#f8fafc] border-b border-[#e2e8f0] text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                <span />
                <span>Table</span>
                <span className="text-right">Local</span>
                <span className="text-right">Supabase</span>
                <span className="text-right">Status</span>
              </div>
              <div className="divide-y divide-[#f1f5f9] max-h-[320px] overflow-y-auto">
                {INITIAL_STEPS.map((step) => {
                  const item = compMap.get(step.key);
                  const checked = selectedKeys.has(step.key);
                  return (
                    <label
                      key={step.key}
                      className={`grid grid-cols-[24px_1fr_64px_76px_110px] items-center gap-2 px-3 py-2 text-xs cursor-pointer transition-colors ${
                        checked ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = new Set(selectedKeys);
                          if (e.target.checked) next.add(step.key);
                          else next.delete(step.key);
                          setSelectedKeys(next);
                        }}
                        className="rounded border-slate-300 text-[#2563eb]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#0f172a] truncate">{step.label}</span>
                          {onInspectTable && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onInspectTable(step.key);
                              }}
                              className="text-[10px] font-medium text-[#2563eb] hover:underline shrink-0"
                            >
                              Inspect
                            </button>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-[#64748b] truncate">
                          {step.file} → {step.table}
                        </div>
                      </div>
                      <span className="text-right font-mono text-[11px] font-semibold text-[#0f172a]">
                        {item ? item.localCount : '—'}
                      </span>
                      <span className="text-right font-mono text-[11px] text-[#475569]">
                        {item && item.supabaseCount !== null ? item.supabaseCount : '—'}
                      </span>
                      <div className="flex justify-end">{renderDiffBadge(item)}</div>
                    </label>
                  );
                })}
              </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={resetAndClose}>
                Cancel
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void runSyncForKeys(new Set(INITIAL_STEPS.map((s) => s.key)))}
                >
                  Force Sync All ({INITIAL_STEPS.length})
                </Button>
                <Button
                  size="sm"
                  disabled={selectedKeys.size === 0}
                  onClick={() => void runSyncForKeys(selectedKeys)}
                >
                  <CloudUpload className="h-3.5 w-3.5 mr-1.5" />
                  Sync Selected ({selectedKeys.size})
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#475569]">
                <span>
                  {phase === 'syncing'
                    ? `Syncing (${completedCount}/${steps.length})...`
                    : `Completed (${completedCount}/${steps.length})`}
                </span>
                <span className="font-mono font-semibold text-[#0f172a]">{progressPct}%</span>
              </div>
              <Progress value={progressPct} />
            </div>

            <div className="divide-y divide-[#f1f5f9] rounded-lg border border-[#e2e8f0] bg-white max-h-[340px] overflow-y-auto">
              {steps.map((step) => (
                <div
                  key={step.key}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {step.status === 'running' ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#2563eb]" />
                      ) : step.status === 'done' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : step.status === 'skipped' ? (
                        <span className="block h-4 w-4 rounded-full border border-slate-200 bg-slate-100" />
                      ) : step.status === 'error' ? (
                        <XCircle className="h-4 w-4 text-red-600" />
                      ) : (
                        <span className="block h-4 w-4 rounded-full border border-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0f172a] truncate">
                        {step.label}
                      </div>
                      <div className="text-[11px] text-[#64748b] font-mono truncate">
                        {step.file} → {step.table}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {step.status === 'done' && (
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200 font-mono text-[10px] whitespace-nowrap"
                      >
                        {step.uploaded} rows
                      </Badge>
                    )}
                    {step.status === 'skipped' && (
                      <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap">
                        Skipped (In Sync)
                      </span>
                    )}
                    {step.status === 'running' && (
                      <Badge
                        variant="outline"
                        className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] whitespace-nowrap"
                      >
                        Uploading...
                      </Badge>
                    )}
                    {step.status === 'error' && (
                      <Badge
                        variant="outline"
                        className="bg-red-50 text-red-700 border-red-200 text-[10px] max-w-[150px] truncate"
                        title={step.error}
                      >
                        {step.error || 'Failed'}
                      </Badge>
                    )}
                    {step.status === 'pending' && (
                      <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                        Waiting
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                size="sm"
                className="whitespace-nowrap"
                disabled={phase === 'syncing'}
                onClick={resetAndClose}
              >
                {phase === 'syncing' ? 'Syncing...' : 'Done'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
