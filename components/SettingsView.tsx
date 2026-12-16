'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Cloud,
  Download,
  LogOut,
  Lock,
  Clock,
  SendHorizontal,
  Sliders,
  CheckCircle2,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useOutbound } from '@/components/OutboundProvider';
import { AppSettings } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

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
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-[#f1f5f9] last:border-b-0">
      <div className="space-y-0.5">
        <div className="text-xs font-semibold text-[#0f172a]">{label}</div>
        <div className="text-[11px] text-[#64748b]">{description}</div>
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
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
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

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [followUpStatus, setFollowUpStatus] = useState<{
    scheduled: number;
    sent: number;
    storage: string;
  }>({ scheduled: 0, sent: 0, storage: 'local' });
  const [isRunningFollowUps, setIsRunningFollowUps] = useState(false);
  const [followUpMessage, setFollowUpMessage] = useState<string | null>(null);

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
  }, []);

  const savePartial = async (updates: Partial<AppSettings>, label = 'Settings saved') => {
    const res = await updateSettings(updates);
    if (res) {
      setSavedNotice(label);
      setTimeout(() => setSavedNotice(null), 2000);
      await loadFollowUpStatus();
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
      setFollowUpMessage(data.message || `Processed ${data.processed || 0} due follow-up(s).`);
      await loadFollowUpStatus();
      await refreshAll();
    } catch (err: any) {
      setFollowUpMessage(err.message || 'Failed to process follow-ups');
    } finally {
      setIsRunningFollowUps(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2 rounded-lg text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span className="font-medium">{savedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 1: Cloud Sync, Login & Data Backup */}
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#2563eb]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                Cloud Sync, Login & Data Backup
              </h2>
            </div>
            <Badge variant={userEmail ? 'emerald' : 'secondary'}>
              {userEmail ? 'SYNCED' : 'LOCAL'}
            </Badge>
          </div>

          <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] flex items-center justify-between gap-3">
            {userEmail ? (
              <>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Active Supabase Session
                  </div>
                  <div className="text-xs font-mono font-semibold text-[#0f172a] truncate">
                    {userEmail}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={signOut}>
                  <LogOut className="w-3.5 h-3.5 text-rose-600" />
                  <span>Sign Out</span>
                </Button>
              </>
            ) : (
              <>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0f172a]">
                    Not signed in to Supabase Sync
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    Login for data uploading & team-wide sync across devices.
                  </div>
                </div>
                <Link href="/login">
                  <Button size="sm">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sync Login</span>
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

          <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="text-xs font-semibold text-[#0f172a]">Full Workspace Backup</div>
              <div className="text-[11px] text-[#64748b]">
                Export leads, templates, sent history, and follow-up jobs as JSON.
              </div>
            </div>
            <a href="/api/system/backup" download>
              <Button variant="outline" size="sm">
                <Download className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>Download Backup</span>
              </Button>
            </a>
          </div>
        </div>

        {/* Card 2: Auto Follow-Up Engine */}
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#2563eb]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                Auto Follow-Up Engine
              </h2>
            </div>
            <Badge variant="outline">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">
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
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">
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

          <div className="pt-2 border-t border-[#f1f5f9] flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-[#64748b]">
              {followUpMessage || `${followUpStatus.sent} follow-ups sent so far.`}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRunFollowUpsNow}
              disabled={isRunningFollowUps}
            >
              {isRunningFollowUps ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <Play className="w-3.5 h-3.5 text-emerald-600" />
              )}
              <span>Run Due Follow-Ups Now</span>
            </Button>
          </div>
        </div>

        {/* Card 3: Resend Delivery & Quota Targets */}
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
            <div className="flex items-center gap-2">
              <SendHorizontal className="w-4 h-4 text-[#2563eb]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                Resend Delivery & Quota Targets
              </h2>
            </div>
            <Badge variant={domainInfo?.connected ? 'emerald' : 'amber'}>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">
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
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">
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

        {/* Card 4: Workspace Defaults (Mailbox, Pipeline & Templates) */}
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#2563eb]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                Workspace & Identity Defaults
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">Active Brand</label>
              <select
                aria-label="Default Brand"
                value={activeBrand}
                onChange={(e) => setActiveBrand(e.target.value as 'egostix_media' | 'exelth')}
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 text-xs font-medium text-[#0f172a]"
              >
                <option value="egostix_media">Egostix Media</option>
                <option value="exelth">Exelth</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">Sender Profile</label>
              <select
                aria-label="Default Sender"
                value={selectedSender.id}
                onChange={(e) => setSelectedSenderId(e.target.value as 'titas' | 'arun')}
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 text-xs font-medium text-[#0f172a]"
              >
                <option value="titas">Titas</option>
                <option value="arun">Arun Roy</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">Custom @ Prefix</label>
              <Input
                value={customPrefix}
                onChange={(e) => setCustomPrefix(e.target.value)}
                placeholder="titas"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">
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
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 text-xs font-medium text-[#0f172a]"
              >
                <option value="excel">Excel View</option>
                <option value="pipeline">Pipeline View</option>
                <option value="kanban">Kanban Board</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#334155]">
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
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 text-xs font-medium text-[#0f172a]"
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

        {/* Universal Campaigns, Accounts & Overview Controls */}
        <div className="bg-white border border-[#e2e8f0] rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 border-b border-[#f1f5f9] pb-2">
            <Sliders className="w-4 h-4 text-[#0f172a]" />
            <h2 className="text-sm font-bold text-[#0f172a]">
              Campaigns, Accounts &amp; Overview
            </h2>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#334155]">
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
              className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 text-xs font-medium text-[#0f172a]"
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
      </div>
    </div>
  );
}
