'use client';

import React, { useState } from 'react';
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
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  XCircle,
} from 'lucide-react';

interface SyncStepItem {
  key: string;
  label: string;
  file: string;
  table: string;
  status: 'pending' | 'running' | 'done' | 'error';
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
}

export default function SupabaseSyncModal({
  open,
  onOpenChange,
  onCompleted,
}: SupabaseSyncModalProps) {
  const toast = useToast();
  const [phase, setPhase] = useState<'alert' | 'syncing' | 'finished'>('alert');
  const [steps, setSteps] = useState<SyncStepItem[]>(INITIAL_STEPS);

  const completedCount = steps.filter((s) => s.status === 'done' || s.status === 'error').length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  const resetAndClose = () => {
    setPhase('alert');
    setSteps(INITIAL_STEPS);
    onOpenChange(false);
  };

  const startStepByStepSync = async () => {
    setPhase('syncing');
    setSteps(INITIAL_STEPS);

    for (let i = 0; i < INITIAL_STEPS.length; i++) {
      const current = INITIAL_STEPS[i];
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
    toast.success('Supabase sync complete', `Finished syncing ${INITIAL_STEPS.length} tables.`);
    onCompleted?.();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && resetAndClose()}>
      <DialogContent onClose={resetAndClose} className="max-w-xl p-6">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-semibold text-[#0f172a] flex items-center gap-2">
            <CloudUpload className="h-5 w-5 text-[#2563eb] shrink-0" />
            Sync Local Data to Supabase
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748b]">
            Step-by-step upload from local <code>data/*.json</code> files to Supabase Postgres.
          </DialogDescription>
        </DialogHeader>

        {phase === 'alert' ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-amber-950">
                  Auto-Upload Confirmation
                </p>
                <p className="text-xs text-amber-900 leading-relaxed">
                  Your local datasets ({INITIAL_STEPS.length} tables: Folders, Templates,
                  Leads, Campaigns, Enrollments, Accounts, Sent History, and Follow-Ups) will
                  be uploaded sequentially to your authenticated Supabase workspace.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <Button
                variant="outline"
                size="sm"
                className="whitespace-nowrap"
                onClick={resetAndClose}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="whitespace-nowrap"
                onClick={startStepByStepSync}
              >
                <CloudUpload className="h-3.5 w-3.5 mr-1.5" />
                Start Auto-Upload
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#475569]">
                <span>
                  {phase === 'syncing'
                    ? `Uploading tables (${completedCount}/${steps.length})...`
                    : `Completed ${completedCount} of ${steps.length} tables`}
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
