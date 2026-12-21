'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import type {
  SyncRowDiffStatus,
  SyncTableInspection,
  SyncTableKey,
} from '@/lib/supabase-full-sync';
import {
  Clock,
  CloudUpload,
  Database,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';

interface SyncTableInspectorDialogProps {
  tableKey: SyncTableKey | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSynced?: () => void;
}

function RowStatusBadge({ status }: { status: SyncRowDiffStatus }) {
  switch (status) {
    case 'in_sync':
      return (
        <Badge
          variant="outline"
          className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] whitespace-nowrap"
        >
          In Sync
        </Badge>
      );
    case 'local_only':
      return (
        <Badge
          variant="outline"
          className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] whitespace-nowrap"
        >
          Local Only
        </Badge>
      );
    case 'modified':
      return (
        <Badge
          variant="outline"
          className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] whitespace-nowrap"
        >
          Modified
        </Badge>
      );
    case 'supabase_only':
      return (
        <Badge
          variant="outline"
          className="bg-purple-50 text-purple-700 border-purple-200 text-[10px] whitespace-nowrap"
        >
          Supabase Only
        </Badge>
      );
  }
}

export default function SyncTableInspectorDialog({
  tableKey,
  open,
  onOpenChange,
  onSynced,
}: SyncTableInspectorDialogProps) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [inspection, setInspection] = useState<SyncTableInspection | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'changed' | 'in_sync'>('all');
  const [query, setQuery] = useState('');

  const loadInspection = useCallback(async () => {
    if (!tableKey) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/system/sync-supabase?inspect=${encodeURIComponent(tableKey)}`
      );
      const data = await res.json();
      if (res.ok && data.ok && data.inspection) {
        setInspection(data.inspection);
      } else {
        toast.error('Comparison failed', data.error || 'Could not inspect table.');
      }
    } catch {
      toast.error('Comparison failed', 'Network error loading table diff.');
    } finally {
      setLoading(false);
    }
  }, [tableKey, toast]);

  useEffect(() => {
    if (open && tableKey) {
      setFilterMode('all');
      setQuery('');
      void loadInspection();
    }
  }, [open, tableKey, loadInspection]);

  const handleSyncTable = async () => {
    if (!tableKey) return;
    setSyncing(true);
    try {
      const res = await fetch('/api/system/sync-supabase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: tableKey }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        toast.success(
          `Synced ${inspection?.label || tableKey}`,
          `Uploaded ${data.uploaded ?? 0} row(s) to Supabase.`
        );
        await loadInspection();
        onSynced?.();
      } else {
        toast.error('Sync failed', data.error || 'Could not upload table.');
      }
    } catch {
      toast.error('Sync failed', 'Network error while uploading.');
    } finally {
      setSyncing(false);
    }
  };

  const filteredRows = useMemo(() => {
    const rows = inspection?.rows || [];
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterMode === 'changed' && r.diffStatus === 'in_sync') return false;
      if (filterMode === 'in_sync' && r.diffStatus !== 'in_sync') return false;
      if (q) {
        const hay = `${r.title} ${r.subtitle || ''} ${r.localPreview} ${r.supabasePreview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inspection, filterMode, query]);

  const changedCount = useMemo(
    () => (inspection?.rows || []).filter((r) => r.diffStatus !== 'in_sync').length,
    [inspection]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-3xl p-6">
        <DialogHeader className="mb-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-base font-semibold text-[#0f172a] flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2563eb] shrink-0" />
              <span>{inspection?.label || tableKey || 'Table Comparison'}</span>
            </DialogTitle>
            {inspection?.lastSyncedAt && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#e2e8f0] bg-slate-50 px-2 py-0.5 text-[10px] font-mono text-[#475569]">
                <Clock className="h-3 w-3" />
                Last synced:{' '}
                {new Date(inspection.lastSyncedAt).toLocaleString([], {
                  month: 'short',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
          <DialogDescription className="text-xs text-[#64748b]">
            Row-by-row comparison between{' '}
            <code>data/{inspection?.file || '...'}</code> and Supabase{' '}
            <code>public.{inspection?.table || '...'}</code>.
          </DialogDescription>
        </DialogHeader>

        {/* Summary & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f1f5f9]">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <Badge variant="outline" className="font-mono">
              Local: {inspection?.localCount ?? '—'}
            </Badge>
            <Badge variant="outline" className="font-mono">
              Supabase:{' '}
              {inspection?.supabaseCount !== null && inspection?.supabaseCount !== undefined
                ? inspection.supabaseCount
                : '—'}
            </Badge>
            <Badge
              variant="outline"
              className={
                changedCount === 0
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }
            >
              {changedCount === 0 ? 'All rows match' : `${changedCount} row diff(s)`}
            </Badge>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${inspection?.rows.length ?? 0})` },
                { id: 'changed', label: `Changed (${changedCount})` },
                {
                  id: 'in_sync',
                  label: `In Sync (${(inspection?.rows.length ?? 0) - changedCount})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  filterMode === f.id
                    ? 'bg-[#0f172a] border-[#0f172a] text-white'
                    : 'bg-white border-[#e2e8f0] text-[#475569] hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search + Refresh */}
        <div className="flex items-center gap-2 my-3">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-[#94a3b8] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              className="h-8 pl-8 text-xs"
              placeholder="Filter rows by name, email, or status..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadInspection()}
            disabled={loading}
            className="h-8 text-xs"
          >
            <RefreshCw className={`h-3 w-3 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Row Comparison Table */}
        <div className="rounded-lg border border-[#e2e8f0] bg-white overflow-x-auto">
          <div className="min-w-[540px]">
          <div className="grid grid-cols-[1.2fr_1fr_1fr_92px] gap-2 px-3 py-2 bg-[#f8fafc] border-b border-[#e2e8f0] text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            <span>Record</span>
            <span>Local JSON</span>
            <span>Supabase DB</span>
            <span className="text-right">Status</span>
          </div>

          <div className="divide-y divide-[#f1f5f9] max-h-[320px] overflow-y-auto">
            {loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#64748b]">
                <Loader2 className="h-4 w-4 animate-spin text-[#2563eb]" />
                Comparing local data against Supabase...
              </div>
            ) : filteredRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748b]">
                No matching rows found.
              </div>
            ) : (
              filteredRows.map((row) => (
                <div
                  key={row.rowKey}
                  className="grid grid-cols-[1.2fr_1fr_1fr_92px] items-center gap-2 px-3 py-2 text-xs hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0f172a] truncate" title={row.title}>
                      {row.title}
                    </div>
                    {row.subtitle && (
                      <div className="text-[10px] text-[#64748b] truncate" title={row.subtitle}>
                        {row.subtitle}
                      </div>
                    )}
                  </div>
                  <div
                    className="text-[11px] font-mono text-[#334155] truncate"
                    title={row.localPreview}
                  >
                    {row.localPreview}
                  </div>
                  <div
                    className="text-[11px] font-mono text-[#475569] truncate"
                    title={row.supabasePreview}
                  >
                    {row.supabasePreview}
                  </div>
                  <div className="flex justify-end">
                    <RowStatusBadge status={row.diffStatus} />
                  </div>
                </div>
              ))
            )}
          </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 mt-2 border-t border-[#f1f5f9]">
          <span className="text-[11px] text-[#64748b]">
            {inspection?.connected
              ? 'Connected to Supabase Postgres'
              : 'Supabase not connected — showing local rows only'}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              size="sm"
              disabled={syncing || loading || !inspection?.connected}
              onClick={() => void handleSyncTable()}
            >
              {syncing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <CloudUpload className="h-3.5 w-3.5 mr-1.5" />
                  Sync This Table
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
