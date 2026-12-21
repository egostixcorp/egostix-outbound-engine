'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Cloud,
  CloudUpload,
  Download,
  LogOut,
  Lock,
  Clock,
  SendHorizontal,
  Sliders,
  CheckCircle2,
  Play,
  RefreshCw,
  Layers,
} from 'lucide-react';
import { useOutbound } from '@/components/OutboundProvider';
import { AppSettings } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import SupabaseSyncModal from '@/components/SupabaseSyncModal';
import SyncTableInspectorDialog from '@/components/SyncTableInspectorDialog';
import type { SyncComparisonItem, SyncTableKey } from '@/lib/supabase-full-sync';

type SettingsSection =
  | 'cloud'
  | 'followups'
  | 'delivery'
  | 'workspace'
  | 'campaigns';

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-3.5 border-b border-[#f1f5f9] last:border-b-0">
      <div className="space-y-0.5 min-w-0">
        <div className="text-xs font-semibold text-[#0f172a]">{label}</div>
        <div className="text-[11px] text-[#64748b] leading-relaxed">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${
          checked ? 'bg-[#2563eb]' : 'bg-[#cbd5e1]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export default function SettingsView() {
  const {
    settings,
    updateSettings,
    userEmail,
    signOut,
    domainInfo,
    activeBrand,
    setActiveBrand,
    selectedSender,
    setSelectedSenderId,
    customPrefix,
    setCustomPrefix,
    refreshAll,
  } = useOutbound();

  const toast = useToast();
  const [activeSection, setActiveSection] = useState<SettingsSection>('cloud');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [followUpStatus, setFollowUpStatus] = useState<{
    scheduled: number;
    sent: number;
    storage: string;
  }>({ scheduled: 0, sent: 0, storage: 'local' });
  const [isRunningFollowUps, setIsRunningFollowUps] = useState(false);
  const [followUpMessage, setFollowUpMessage] = useState<string | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [inspectTableKey, setInspectTableKey] = useState<SyncTableKey | null>(null);
  const [syncAudit, setSyncAudit] = useState<{
    connected: boolean;
    lastSyncedAt: string | null;
    comparison: SyncComparisonItem[];
  } | null>(null);
  const [loadingSyncAudit, setLoadingSyncAudit] = useState(false);

  const loadSyncAudit = async () => {
    setLoadingSyncAudit(true);
    try {
      const res = await fetch('/api/system/sync-supabase');
      const data = await res.json();
      if (res.ok && data.ok) {
        setSyncAudit({
          connected: Boolean(data.connected),
          lastSyncedAt: data.lastSyncedAt || null,
          comparison: Array.isArray(data.comparison) ? data.comparison : [],
        });
      }
    } catch {
      // Non-fatal audit fallback
    } finally {
      setLoadingSyncAudit(false);
    }
  };

  const loadFollowUpStatus = async () => {
    try {
      const res = await fetch('/api/followups');
      const data = await res.json();
      if (data.stats) {
        setFollowUpStatus({
          scheduled: data.stats.scheduled || 0,
          sent: data.stats.sent || 0,
          storage: data.storage || 'local',
        });
      }
    } catch {}
  };

  useEffect(() => {
    void loadFollowUpStatus();
    void loadSyncAudit();
  }, []);

  const savePartial = async (updates: Partial<AppSettings>, label = 'Settings saved') => {
    const res = await updateSettings(updates);
    if (res) {
      setSavedNotice(label);
      toast.success(label, 'Synced locally and with Supabase.');
      setTimeout(() => setSavedNotice(null), 2000);
      await loadFollowUpStatus();
    } else {
      toast.error('Failed to save settings');
    }
  };

  const handleRunFollowUpsNow = async () => {
    setIsRunningFollowUps(true);
    setFollowUpMessage(null);
    try {
      const res = await fetch('/api/followups/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceAll: false }),
      });
      const data = await res.json();
      const msg = data.message || `Processed ${data.processed || 0} due follow-up(s).`;
      setFollowUpMessage(msg);
      toast.success('Follow-ups processed', msg);
      await loadFollowUpStatus();
      await refreshAll();
    } catch (err: any) {
      const errMsg = err.message || 'Failed to process follow-ups';
      setFollowUpMessage(errMsg);
      toast.error('Follow-up run failed', errMsg);
    } finally {
      setIsRunningFollowUps(false);
    }
  };

  const navItems: Array<{
    id: SettingsSection;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'cloud',
      label: 'Cloud Sync & Backup',
      description: 'Supabase session & JSON export',
      icon: Cloud,
    },
    {
      id: 'followups',
      label: 'Auto Follow-Up Engine',
      description: 'Touch 2 & 3 cadence & triggers',
      icon: Clock,
    },
    {
      id: 'delivery',
      label: 'Resend & Quota',
      description: 'Sandbox, dry-run & send caps',
      icon: SendHorizontal,
    },
    {
      id: 'workspace',
      label: 'Workspace & Identity',
      description: 'Brand, sender & view defaults',
      icon: Sliders,
    },
    {
      id: 'campaigns',
      label: 'Campaigns & Accounts',
      description: 'Warm-up limits & overview range',
      icon: Layers,
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#e2e8f0] pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">Settings</h1>
          <p className="text-xs text-[#64748b] mt-0.5">
            Universal configuration for Supabase sync, Resend delivery, Campaigns, and Sending Accounts.
          </p>
        </div>
        {savedNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="font-medium">{savedNotice}</span>
          </div>
        )}
      </div>

      {/* Nested Sidebar + Single Flow Column */}
      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Nested Settings Navigation */}
        <aside className="w-full md:w-64 shrink-0 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'bg-[#0f172a] text-white shadow-xs'
                    : 'bg-transparent text-[#475569] hover:bg-white hover:text-[#0f172a]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    active ? 'text-white' : 'text-[#64748b]'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div
                    className={`text-[11px] truncate ${
                      active ? 'text-slate-300' : 'text-[#94a3b8]'
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Single Flow Column Panel */}
        <div className="flex-1 min-w-0 w-full bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-6">
          {activeSection === 'cloud' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3.5">
                <div>
                  <h2 className="text-sm font-bold text-[#0f172a]">
                    Cloud Sync, Login &amp; Data Backup
                  </h2>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    Manage your Supabase session, local JSON fallback, and full workspace upload.
                  </p>
                </div>
                <Badge variant={userEmail ? 'emerald' : 'secondary'} className="whitespace-nowrap">
                  {userEmail ? 'SYNCED' : 'LOCAL'}
                </Badge>
              </div>

              <div className="p-3.5 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] flex items-center justify-between gap-4">
                {userEmail ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        Active Supabase Session
                      </div>
                      <div className="text-xs font-mono font-semibold text-[#0f172a] truncate mt-0.5">
                        {userEmail}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="whitespace-nowrap shrink-0"
                      onClick={signOut}
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-600 mr-1.5" />
                      Sign Out
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0f172a]">
                        Not signed in to Supabase Sync
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        Sign in for cloud sync across devices and team-wide updates.
                      </div>
                    </div>
                    <Link href="/login" className="shrink-0">
                      <Button size="sm" className="whitespace-nowrap">
                        <Lock className="w-3.5 h-3.5 mr-1.5" />
                        Sync Login
                      </Button>
                    </Link>
                  </>
                )}
              </div>

              <ToggleRow
                label="Local-Only Storage Mode"
                description="Force leads and auto-follow-ups to use local JSON files (data/*.json) without waiting on Supabase."
                checked={settings.storageMode === 'local_only'}
                onChange={(checked) =>
                  void savePartial(
                    { storageMode: checked ? 'local_only' : 'auto' },
                    checked ? 'Switched to Local-Only Storage' : 'Switched to Auto Sync'
                  )
                }
              />

              <div className="py-3.5 border-b border-[#f1f5f9] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#0f172a]">
                        Full Local → Supabase Sync
                      </span>
                      {syncAudit && (() => {
                        const changedCount = syncAudit.comparison.filter((c) => c.needsSync).length;
                        return changedCount === 0 ? (
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                          >
                            All {syncAudit.comparison.length} in sync
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="bg-amber-50 text-amber-800 border-amber-200 text-[10px]"
                          >
                            {changedCount} table{changedCount === 1 ? '' : 's'} changed
                          </Badge>
                        );
                      })()}
                    </div>
                    <div className="text-[11px] text-[#64748b] flex items-center gap-2 flex-wrap">
                      <span>Upload local data/*.json changes selectively or in full.</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#475569]">
                        <Clock className="w-3 h-3" />
                        {syncAudit?.lastSyncedAt
                          ? `Last synced: ${new Date(syncAudit.lastSyncedAt).toLocaleString([], {
                              month: 'short',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : 'Never synced yet'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void loadSyncAudit()}
                      disabled={loadingSyncAudit}
                      title="Refresh Local vs. Supabase comparison"
                      aria-label="Refresh sync comparison"
                      className="h-8 w-8"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[#64748b] ${loadingSyncAudit ? 'animate-spin' : ''}`}
                      />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="whitespace-nowrap shrink-0"
                      onClick={() => setSyncModalOpen(true)}
                    >
                      <CloudUpload className="w-3.5 h-3.5 text-[#2563eb] mr-1.5" />
                      {syncAudit && syncAudit.comparison.some((c) => c.needsSync)
                        ? `Sync Changed (${syncAudit.comparison.filter((c) => c.needsSync).length})`
                        : 'Compare & Sync'}
                    </Button>
                  </div>
                </div>

                {syncAudit && syncAudit.comparison.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {syncAudit.comparison.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setInspectTableKey(c.key)}
                        title="Click to compare Local vs. Supabase rows"
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                          c.needsSync
                            ? 'border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100/80'
                            : 'border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100/70'
                        }`}
                      >
                        <span>{c.label}</span>
                        <span
                          className={`font-mono text-[9px] ${
                            c.needsSync ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          ({c.localCount}
                          {c.needsSync && c.delta > 0 ? ` · +${c.delta}` : ''})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-1 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0f172a]">
                    Full Workspace Backup
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    Export leads, templates, sent history, and follow-up jobs as JSON.
                  </div>
                </div>
                <a href="/api/system/backup" download className="shrink-0">
                  <Button variant="outline" size="sm" className="whitespace-nowrap">
                    <Download className="w-3.5 h-3.5 text-[#2563eb] mr-1.5" />
                    Download Backup
                  </Button>
                </a>
              </div>
            </div>
          )}

          {activeSection === 'followups' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3.5">
                <div>
                  <h2 className="text-sm font-bold text-[#0f172a]">
                    Auto Follow-Up Engine
                  </h2>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    Configure Touch 2 and Touch 3 delays and local queue execution.
                  </p>
                </div>
                <Badge variant="outline" className="whitespace-nowrap">
                  {followUpStatus.scheduled} Scheduled ({followUpStatus.storage})
                </Badge>
              </div>

              <ToggleRow
                label="Enable Auto-Follow-Ups (Touch 2 & Touch 3)"
                description="Automatically schedule Touch 2 & Touch 3 follow-ups by default in Direct Mailbox and Pipeline."
                checked={settings.autoFollowUpEnabled}
                onChange={(checked) => void savePartial({ autoFollowUpEnabled: checked })}
              />

              <ToggleRow
                label="Auto-Process Due Follow-Ups Locally"
                description="Automatically execute due follow-up jobs on app load when running locally without Supabase Cron."
                checked={settings.autoProcessLocalFollowUps}
                onChange={(checked) => void savePartial({ autoProcessLocalFollowUps: checked })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">
                    Touch 2 Delay (Days)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={settings.followUpDelayDays[0]}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 3);
                      void savePartial({
                        followUpDelayDays: [val, settings.followUpDelayDays[1]],
                      });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">
                    Touch 3 Delay (Days)
                  </label>
                  <Input
                    type="number"
                    min={2}
                    max={60}
                    value={settings.followUpDelayDays[1]}
                    onChange={(e) => {
                      const val = Math.max(2, Number(e.target.value) || 7);
                      void savePartial({
                        followUpDelayDays: [settings.followUpDelayDays[0], val],
                      });
                    }}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#f1f5f9] flex items-center justify-between gap-4">
                <span className="text-xs text-[#64748b]">
                  {followUpMessage || `${followUpStatus.sent} follow-ups sent so far.`}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="whitespace-nowrap shrink-0"
                  onClick={handleRunFollowUpsNow}
                  disabled={isRunningFollowUps}
                >
                  {isRunningFollowUps ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-emerald-600 mr-1.5" />
                  )}
                  Run Due Follow-Ups Now
                </Button>
              </div>
            </div>
          )}

          {activeSection === 'delivery' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3.5">
                <div>
                  <h2 className="text-sm font-bold text-[#0f172a]">
                    Resend Delivery &amp; Quota Targets
                  </h2>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    Control sandbox defaults, dry-run safety, and monthly send limits.
                  </p>
                </div>
                <Badge
                  variant={domainInfo?.connected ? 'emerald' : 'amber'}
                  className="whitespace-nowrap"
                >
                  {domainInfo?.connected ? 'RESEND LIVE' : 'MOCK MODE'}
                </Badge>
              </div>

              <ToggleRow
                label="Default Sandbox Sender (onboarding@resend.dev)"
                description="Start Direct Mailbox in Resend sandbox test mode by default."
                checked={settings.defaultSandboxMode}
                onChange={(checked) => void savePartial({ defaultSandboxMode: checked })}
              />

              <ToggleRow
                label="Default Pipeline Dry-Run Safety Mode"
                description="Simulate batch dispatches in Pipeline View without sending live emails by default."
                checked={settings.defaultDryRun}
                onChange={(checked) => void savePartial({ defaultDryRun: checked })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">
                    Monthly Email Quota
                  </label>
                  <Input
                    type="number"
                    min={100}
                    step={100}
                    value={settings.monthlyQuotaLimit}
                    onChange={(e) =>
                      void savePartial({
                        monthlyQuotaLimit: Math.max(100, Number(e.target.value) || 3000),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">
                    Daily Batch Target
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    value={settings.dailyBatchTarget}
                    onChange={(e) =>
                      void savePartial({
                        dailyBatchTarget: Math.max(1, Number(e.target.value) || 40),
                      })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'workspace' && (
            <div className="space-y-5">
              <div className="border-b border-[#f1f5f9] pb-3.5">
                <h2 className="text-sm font-bold text-[#0f172a]">
                  Workspace &amp; Identity Defaults
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5">
                  Set default brand routing, fallback sender identity, and view preferences.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">Active Brand</label>
                  <select
                    aria-label="Default Brand"
                    value={activeBrand}
                    onChange={(e) => setActiveBrand(e.target.value as 'egostix_media' | 'exelth')}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs font-medium text-[#0f172a]"
                  >
                    <option value="egostix_media">Egostix Media</option>
                    <option value="exelth">Exelth</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">Sender Profile</label>
                  <select
                    aria-label="Default Sender"
                    value={selectedSender.id}
                    onChange={(e) => setSelectedSenderId(e.target.value as 'titas' | 'arun')}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs font-medium text-[#0f172a]"
                  >
                    <option value="titas">Titas</option>
                    <option value="arun">Arun Roy</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">Custom @ Prefix</label>
                  <Input
                    className="h-9 text-xs"
                    value={customPrefix}
                    onChange={(e) => setCustomPrefix(e.target.value)}
                    placeholder="titas"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">
                    Default Pipeline View
                  </label>
                  <select
                    aria-label="Default Pipeline View"
                    value={settings.defaultPipelineView}
                    onChange={(e) =>
                      void savePartial({
                        defaultPipelineView: e.target.value as 'excel' | 'pipeline' | 'kanban',
                      })
                    }
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs font-medium text-[#0f172a]"
                  >
                    <option value="excel">Excel View</option>
                    <option value="pipeline">Pipeline View</option>
                    <option value="kanban">Kanban Board</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#334155]">
                    Template Preview Mode
                  </label>
                  <select
                    aria-label="Default Template Preview Mode"
                    value={settings.defaultTemplatePreview}
                    onChange={(e) =>
                      void savePartial({
                        defaultTemplatePreview: e.target.value as 'text' | 'html',
                      })
                    }
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs font-medium text-[#0f172a]"
                  >
                    <option value="text">Plain Text</option>
                    <option value="html">HTML Render</option>
                  </select>
                </div>
              </div>

              <ToggleRow
                label="Show Direct Mailbox Live Preview"
                description="Open the right-side email preview pane automatically in Direct Mailbox."
                checked={settings.defaultMailboxPreview}
                onChange={(checked) => void savePartial({ defaultMailboxPreview: checked })}
              />
            </div>
          )}

          {activeSection === 'campaigns' && (
            <div className="space-y-5">
              <div className="border-b border-[#f1f5f9] pb-3.5">
                <h2 className="text-sm font-bold text-[#0f172a]">
                  Campaigns, Accounts &amp; Overview
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5">
                  Universal defaults for warm-up caps, Resend domain sync, and Overview analytics.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#334155]">
                  Default Overview Time Range
                </label>
                <select
                  aria-label="Default Overview Time Range"
                  value={settings.defaultOverviewRange || '30d'}
                  onChange={(e) =>
                    void savePartial({
                      defaultOverviewRange: e.target.value as '7d' | '30d' | 'all',
                    })
                  }
                  className="w-full sm:w-64 h-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs font-medium text-[#0f172a]"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="all">All Time</option>
                </select>
              </div>

              <ToggleRow
                label="Enforce Account Warm-Up Daily Limits"
                description="Prevent campaigns and dispatches from exceeding each sending account's daily warm-up cap."
                checked={settings.enforceWarmupLimits ?? true}
                onChange={(checked) => void savePartial({ enforceWarmupLimits: checked })}
              />

              <ToggleRow
                label="Auto-Sync Resend Verified Domains"
                description="Automatically verify active Resend domains when loading Sending Accounts."
                checked={settings.autoSyncResendDomains ?? true}
                onChange={(checked) => void savePartial({ autoSyncResendDomains: checked })}
              />

              <ToggleRow
                label="Default Auto Follow-up on New Campaigns"
                description="Pre-enable Day 3 & Day 7 follow-ups when creating a new email campaign."
                checked={settings.defaultCampaignAutoFollowUp ?? true}
                onChange={(checked) => void savePartial({ defaultCampaignAutoFollowUp: checked })}
              />
            </div>
          )}
        </div>
      </div>

      <SupabaseSyncModal
        open={syncModalOpen}
        onOpenChange={setSyncModalOpen}
        onCompleted={() => void loadSyncAudit()}
        onInspectTable={(key) => setInspectTableKey(key)}
      />

      <SyncTableInspectorDialog
        tableKey={inspectTableKey}
        open={inspectTableKey !== null}
        onOpenChange={(o) => {
          if (!o) setInspectTableKey(null);
        }}
        onSynced={() => void loadSyncAudit()}
      />
    </div>
  );
}
