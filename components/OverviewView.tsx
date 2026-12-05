'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  FileSpreadsheet,
  Filter,
  Mail,
  SendHorizontal,
  LayoutGrid,
  BarChart3,
  Settings,
  ArrowRight,
  CheckCircle2,
  MousePointerClick,
  Copy,
  ExternalLink,
  RefreshCw,
  Clock,
  Sparkles,
  MapPin,
  AtSign,
} from 'lucide-react';
import { useOutbound } from '@/components/OutboundProvider';
import BrandIcon from '@/components/BrandIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type StepId = 'import' | 'filter' | 'dispatch' | 'kanban' | 'monitor';

interface EngineStep {
  id: StepId;
  number: string;
  shortTitle: string;
  title: string;
  route: string;
  routeLabel: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
  actions: { label: string; detail: string }[];
}

const ENGINE_STEPS: EngineStep[] = [
  {
    id: 'import',
    number: '01',
    shortTitle: 'Import Excel / CSV',
    title: 'Upload Multi-Sheet Spreadsheets & Tag Unique Batches',
    route: '/pipeline',
    routeLabel: 'Open Pipeline & Leads',
    summary:
      'Drop any .xlsx, .xls, or .csv file. The normalizer parses every sheet, detects emails vs social-only leads, and stamps a unique timestamped batch ID.',
    icon: FileSpreadsheet,
    actions: [
      {
        label: 'Click "Import Excel / CSV"',
        detail: 'Top-right toolbar in Pipeline & Leads parses all sheets automatically.',
      },
      {
        label: 'Filter by Upload Batch',
        detail: 'Use the timestamped "All Uploads" dropdown to isolate any specific file.',
      },
      {
        label: 'Double-Click Any Row',
        detail: 'Opens the right-side Profile Sheet to fill missing emails, phones, or gaps.',
      },
    ],
  },
  {
    id: 'filter',
    number: '02',
    shortTitle: 'Route & Filter',
    title: 'Dual-Brand Routing, Location & Signal Filtering',
    route: '/pipeline',
    routeLabel: 'Filter Leads in Pipeline',
    summary:
      'Leads auto-route to Exelth or Egostix Media. Filter instantly by Location (including clues from Social & Ad Proof) and Egostix Signal / Gaps.',
    icon: Filter,
    actions: [
      {
        label: 'Pick Location & Signal / Gap',
        detail: 'Use the two toolbar dropdowns to isolate e.g. "New Town" + "RUNNING_META_ADS".',
      },
      {
        label: 'Switch Brand & Sender',
        detail: 'Use the Sidebar footer to choose Exelth or Egostix Media + Titas or Arun.',
      },
      {
        label: 'Customize @ Prefix',
        detail: 'Set titas@, arun@, hello@, or growth@ on your verified outreach subdomain.',
      },
    ],
  },
  {
    id: 'dispatch',
    number: '03',
    shortTitle: 'Sequences & Send',
    title: 'Craft Touch 1/2/3 Templates & Dispatch via Resend',
    route: '/',
    routeLabel: 'Open Direct Mailbox',
    summary:
      'Build Campaign Angle folders in Sequence Templates, then launch 1:1 emails in Direct Mailbox or batch sequences in Pipeline with Auto Follow-Up enabled.',
    icon: SendHorizontal,
    actions: [
      {
        label: 'Create Angles in Templates',
        detail: 'Author Touch 1 (Hook), Touch 2 (Demo), and Touch 3 (Breakup) with {{variables}}.',
      },
      {
        label: 'Toggle "Auto Follow-Up" ON',
        detail: 'Touch 2 (+3d) and Touch 3 (+7d) schedule automatically when Touch 1 sends.',
      },
      {
        label: 'Click "Send Email" or "Launch"',
        detail: 'Dispatches via Resend API and logs every message to Sent History.',
      },
    ],
  },
  {
    id: 'kanban',
    number: '04',
    shortTitle: 'Social & Kanban',
    title: 'Work Social/DM Leads & Track Stages on Kanban Board',
    route: '/pipeline/kanban',
    routeLabel: 'Open Kanban Board',
    summary:
      'For leads without email, copy their tailored pitch and open their social/LinkedIn profile in one click, then drag cards across CRM stages manually.',
    icon: LayoutGrid,
    actions: [
      {
        label: 'Click "Copy Pitch & Open Profile"',
        detail: 'Copies the draft pitch to clipboard, opens the social URL, and logs the trace.',
      },
      {
        label: 'Drag Cards Across Stages',
        detail: 'Move leads across New / Ready → Email Sent → DM Sent → Replied → Won.',
      },
      {
        label: 'Click "Mark Replied"',
        detail: 'Stops any pending Touch 2 or Touch 3 follow-ups for that prospect immediately.',
      },
    ],
  },
  {
    id: 'monitor',
    number: '05',
    shortTitle: 'Sync & Backup',
    title: 'Live Resend Status Sync, Local Follow-Ups & Backups',
    route: '/analytics',
    routeLabel: 'Open Analytics & Quota',
    summary:
      'Sync real Resend delivery events (delivered, bounced, sent), configure Local-Only mode in Settings, and download JSON backups anytime.',
    icon: BarChart3,
    actions: [
      {
        label: 'Click "Sync Resend API"',
        detail: 'Refreshes Recent Outbound Dispatch Log with live Resend delivery statuses.',
      },
      {
        label: 'Configure /settings',
        detail: 'Toggle Local-Only Storage, Auto-Process Local Follow-Ups, and quota targets.',
      },
      {
        label: 'Profile & Agent Telemetry',
        detail: 'Top-right icons show Supabase Login status and active coding agent traces.',
      },
    ],
  },
];

function StepMockup({ stepId }: { stepId: StepId }) {
  if (stepId === 'import') {
    return (
      <div className="rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-3 space-y-2.5 shadow-inner">
        <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-[#e2e8f0]">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0f172a] text-white">
              Excel View
            </span>
            <span className="text-[10px] text-[#64748b] font-mono">new_town_kolkata_leads.xlsx</span>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563eb] text-white text-[10px] font-semibold ring-2 ring-blue-300">
            <FileSpreadsheet className="w-3 h-3" />
            Import Excel / CSV
          </span>
        </div>
        <div className="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden text-[10px]">
          <div className="grid grid-cols-12 bg-[#f1f5f9] px-2.5 py-1.5 font-semibold text-[#475569] border-b border-[#e2e8f0]">
            <span className="col-span-4">Business Name</span>
            <span className="col-span-3">Locality</span>
            <span className="col-span-3">Channel</span>
            <span className="col-span-2 text-right">Status / Edit</span>
          </div>
          <div className="grid grid-cols-12 px-2.5 py-2 items-center border-b border-[#f1f5f9]">
            <span className="col-span-4 font-semibold text-[#0f172a] truncate">Orbit Group Kolkata</span>
            <span className="col-span-3 text-[#475569] truncate">New Town</span>
            <span className="col-span-3">
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-mono">SOCIAL/DM</span>
            </span>
            <span className="col-span-2 text-right font-mono text-[#2563eb]">Edit</span>
          </div>
          <div className="grid grid-cols-12 px-2.5 py-2 items-center">
            <span className="col-span-4 font-semibold text-[#0f172a] truncate">Apex Dental Clinic</span>
            <span className="col-span-3 text-[#475569] truncate">Salt Lake</span>
            <span className="col-span-3">
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono">EMAIL</span>
            </span>
            <span className="col-span-2 text-right font-mono text-emerald-700">Ready</span>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === 'filter') {
    return (
      <div className="rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-3 space-y-2.5 shadow-inner">
        <div className="bg-white p-2.5 rounded-lg border border-[#e2e8f0] flex flex-wrap items-center gap-2 text-[10px]">
          <span className="px-2 py-1 rounded border border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] flex-1">
            Search locality, social, signal...
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-300 bg-blue-50 text-[#1d4ed8] font-semibold">
            <MapPin className="w-3 h-3" /> New Town (14)
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-amber-50 text-amber-800 font-semibold">
            <Sparkles className="w-3 h-3" /> RUNNING_META_ADS
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <div className="bg-white p-2.5 rounded-lg border border-teal-200 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-teal-800">
              <BrandIcon brandId="exelth" size={13} />
              <span>Exelth Routing</span>
            </div>
            <div className="font-mono text-[#475569]">titas@outreach.exelth.com</div>
          </div>
          <div className="bg-white p-2.5 rounded-lg border border-blue-200 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-blue-800">
              <BrandIcon brandId="egostix_media" size={13} />
              <span>Egostix Media Routing</span>
            </div>
            <div className="font-mono text-[#475569]">titas@outreach.egostix.com</div>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === 'dispatch') {
    return (
      <div className="rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-3 space-y-2.5 shadow-inner">
        <div className="bg-white p-3 rounded-lg border border-[#e2e8f0] space-y-2 text-[10px]">
          <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-1.5">
            <span className="font-mono text-[#475569]">
              From: <strong className="text-[#0f172a]">Titas &lt;titas@outreach.egostix.com&gt;</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
              <Clock className="w-2.5 h-2.5" /> Auto Follow-Up: ON (+3d, +7d)
            </span>
          </div>
          <div className="font-semibold text-xs text-[#0f172a]">
            Quick question on {'{{companyName}}'} booking flow
          </div>
          <div className="text-[#64748b] leading-relaxed">
            Hi {'{{firstName}}'}, noticed {'{{signalGap}}'} on your landing page...
          </div>
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1 font-mono text-[9px]">
              <span className="px-1.5 py-0.5 rounded bg-[#0f172a] text-white">Touch 1</span>
              <ArrowRight className="w-2.5 h-2.5 text-[#94a3b8]" />
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#475569]">Touch 2 (+3d)</span>
              <ArrowRight className="w-2.5 h-2.5 text-[#94a3b8]" />
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#475569]">Touch 3 (+7d)</span>
            </div>
            <span className="px-2.5 py-1 rounded bg-[#2563eb] text-white font-semibold">
              Send Email
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === 'kanban') {
    return (
      <div className="rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-3 space-y-2 shadow-inner">
        <div className="grid grid-cols-3 gap-2 text-[10px]">
          {[
            { title: 'New / Ready', dot: 'bg-slate-400', card: 'Orbit Group', action: 'Copy & Open' },
            { title: 'DM Sent', dot: 'bg-sky-500', card: 'East Kolkata Home', action: 'Stage: DM Sent' },
            { title: 'Replied', dot: 'bg-purple-500', card: 'Kreate Properties', action: 'Follow-ups Stopped' },
          ].map((col) => (
            <div key={col.title} className="bg-white rounded-lg border border-[#e2e8f0] p-2 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-[#0f172a]">
                <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                <span className="truncate">{col.title}</span>
              </div>
              <div className="p-1.5 rounded border border-[#e2e8f0] bg-[#f8fafc] space-y-1">
                <div className="font-semibold text-[#0f172a] truncate">{col.card}</div>
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                  <Copy className="w-2.5 h-2.5" />
                  <span>{col.action}</span>
                  <ExternalLink className="w-2 h-2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-3 space-y-2.5 shadow-inner">
      <div className="bg-white p-2.5 rounded-lg border border-[#e2e8f0] flex items-center justify-between text-[10px]">
        <span className="font-bold text-[#0f172a] uppercase tracking-wider">
          Recent Outbound Dispatch Log
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#0f172a]">
          <RefreshCw className="w-3 h-3 text-[#2563eb]" /> Sync Resend API
        </span>
      </div>
      <div className="bg-white p-2.5 rounded-lg border border-[#e2e8f0] flex items-center justify-between text-[10px]">
        <div>
          <div className="font-semibold text-[#0f172a]">Local-Only Storage Mode</div>
          <div className="text-[#64748b]">Auto-process due follow-ups without Supabase</div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#2563eb] text-white font-mono font-semibold">
          ACTIVE
        </span>
      </div>
    </div>
  );
}

export default function OverviewView() {
  const { leads, sentCount, folders, settings, domainInfo } = useOutbound();
  const [activeStepId, setActiveStepId] = useState<StepId>('import');

  const activeStep = ENGINE_STEPS.find((s) => s.id === activeStepId) || ENGINE_STEPS[0];
  const ActiveIcon = activeStep.icon;

  const emailReadyCount = leads.filter((l) => Boolean(l.email)).length;
  const repliedCount = leads.filter((l) => l.status === 'replied' || l.crmStage === 'replied').length;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Hero Blueprint Banner + Live System Telemetry */}
      <section className="bg-white rounded-2xl border border-[#e2e8f0] shadow-xs p-5 lg:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            {/* <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#2563eb] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full font-semibold">
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>Egostix Outbound Engine • Interactive Operator Guide</span>
            </div> */}
            <h2 className="text-xl lg:text-2xl font-bold tracking-tight text-[#0f172a]">
              From Raw Spreadsheets to Booked Replies in 5 Steps
            </h2>
            <p className="text-xs lg:text-sm text-[#475569] leading-relaxed">
              Click any stage in the architecture diagram below to see the exact buttons to press,
              live UI mockups, and direct links to each workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link href="/pipeline">
              <Button size="sm">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Start in Pipeline</span>
              </Button>
            </Link>
            <Link href="/">
              <Button variant="outline" size="sm">
                <SendHorizontal className="w-3.5 h-3.5" />
                <span>Direct Mailbox</span>
              </Button>
            </Link>
            <Link href="/pipeline/kanban">
              <Button variant="outline" size="sm">
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kanban Board</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Live Telemetry KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#f1f5f9]">
          <div className="rounded-xl bg-[#f8fafc] border border-[#e2e8f0] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Pipeline Leads
            </div>
            <div className="text-lg font-bold font-mono text-[#0f172a] mt-0.5">{leads.length}</div>
            <div className="text-[10px] font-mono text-[#64748b]">{emailReadyCount} email-ready</div>
          </div>

          <div className="rounded-xl bg-[#f8fafc] border border-[#e2e8f0] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Dispatched / Quota
            </div>
            <div className="text-lg font-bold font-mono text-[#2563eb] mt-0.5">
              {sentCount} / {settings.monthlyQuotaLimit}
            </div>
            <div className="text-[10px] font-mono text-[#64748b]">
              {domainInfo?.connected ? 'Resend Live' : 'Mock Dev Mode'}
            </div>
          </div>

          <div className="rounded-xl bg-[#f8fafc] border border-[#e2e8f0] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Templates & Replies
            </div>
            <div className="text-lg font-bold font-mono text-[#0f172a] mt-0.5">
              {folders.length} Folders
            </div>
            <div className="text-[10px] font-mono text-purple-700">{repliedCount} replied</div>
          </div>

          <div className="rounded-xl bg-[#f8fafc] border border-[#e2e8f0] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Storage & Follow-Ups
            </div>
            <div className="text-lg font-bold font-mono text-emerald-700 mt-0.5">
              {settings.storageMode === 'local_only' ? 'Local JSON' : 'Auto Sync'}
            </div>
            <div className="text-[10px] font-mono text-[#64748b]">
              Delays: +{settings.followUpDelayDays[0]}d / +{settings.followUpDelayDays[1]}d
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 5-Stage Architecture Diagram */}
      <section className="bg-white rounded-2xl border border-[#e2e8f0] shadow-xs p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
            Interactive Engine Flow Diagram (Click a Stage)
          </h3>
          <span className="text-[11px] font-mono text-[#64748b]">
            Step {activeStep.number} of 05
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2 items-stretch">
          {ENGINE_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isSelected = step.id === activeStepId;
            return (
              <div key={step.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveStepId(step.id)}
                  className={`flex-1 text-left p-3 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${
                    isSelected
                      ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-sm'
                      : 'bg-[#f8fafc] text-[#0f172a] border-[#e2e8f0] hover:border-[#94a3b8] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        isSelected ? 'text-blue-300' : 'text-[#2563eb]'
                      }`}
                    >
                      {step.number}
                    </span>
                    <Icon
                      className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-[#64748b]'}`}
                    />
                  </div>
                  <div className="text-xs font-semibold truncate">{step.shortTitle}</div>
                </button>
                {idx < ENGINE_STEPS.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-[#94a3b8] shrink-0 hidden md:block" />
                )}
              </div>
            );
          })}
        </div>

        {/* Active Step Spotlight: Actions (Left) + Live HTML UI Mockup (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t border-[#f1f5f9] items-start">
          <div className="lg:col-span-6 space-y-3.5">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-blue-50 text-[#2563eb] border border-blue-200">
                <ActiveIcon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#2563eb]">
                  Step {activeStep.number} • {activeStep.route}
                </div>
                <h4 className="text-base font-bold text-[#0f172a]">{activeStep.title}</h4>
              </div>
            </div>

            <p className="text-xs text-[#475569] leading-relaxed">{activeStep.summary}</p>

            <div className="space-y-2">
              {activeStep.actions.map((act) => (
                <div
                  key={act.label}
                  className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#f8fafc] border border-[#e2e8f0]"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-[#0f172a]">{act.label}</div>
                    <div className="text-[11px] text-[#64748b]">{act.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <Link href={activeStep.route}>
                <Button size="sm">
                  <span>{activeStep.routeLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
              Interactive UI Mockup Preview
            </div>
            <StepMockup stepId={activeStep.id} />
          </div>
        </div>
      </section>

      {/* Reference Cards: Dual-Brand Routing, Sender Profiles, and Coding Agent Telemetry */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#e2e8f0] p-4 space-y-3 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
            Dual-Brand Subdomain Routing
          </div>
          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-lg bg-teal-50/70 border border-teal-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrandIcon brandId="exelth" size={16} />
                <div>
                  <div className="font-bold text-teal-900">Exelth</div>
                  <div className="text-[10px] font-mono text-teal-700">outreach.exelth.com</div>
                </div>
              </div>
              <Badge variant="teal">Clinics</Badge>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrandIcon brandId="egostix_media" size={16} />
                <div>
                  <div className="font-bold text-blue-900">Egostix Media</div>
                  <div className="text-[10px] font-mono text-blue-700">outreach.egostix.com</div>
                </div>
              </div>
              <Badge variant="blue">Agency / SaaS</Badge>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#e2e8f0] p-4 space-y-3 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0f172a] flex items-center gap-1.5">
            <AtSign className="w-3.5 h-3.5 text-[#2563eb]" />
            <span>Sender Profiles & @ Prefix</span>
          </div>
          <p className="text-[11px] text-[#64748b]">
            Switch between <strong>Titas</strong> and <strong>Arun Roy</strong> in the Sidebar
            footer or <Link href="/settings" className="text-[#2563eb] hover:underline">Settings</Link>.
            Customize any prefix (<code className="font-mono">titas@</code>,{' '}
            <code className="font-mono">growth@</code>) while keeping replies routed to each
            founder&apos;s inbox.
          </p>
          <div className="flex items-center gap-2 pt-1">
            <Link href="/templates">
              <Button variant="outline" size="sm">
                <Mail className="w-3 h-3" />
                <span>Templates</span>
              </Button>
            </Link>
            <Link href="/settings">
              <Button variant="outline" size="sm">
                <Settings className="w-3 h-3" />
                <span>Settings</span>
              </Button>
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#e2e8f0] p-4 space-y-3 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
            Connected Coding Agent Badge
          </div>
          <p className="text-[11px] text-[#64748b]">
            The top-right header icon animates whenever an AI coding agent calls{' '}
            <code className="font-mono">/api/agent/*</code> with{' '}
            <code className="font-mono">x-agent-client</code> or <code className="font-mono">User-Agent</code>.
          </p>
          <div className="flex items-center gap-2.5 pt-1">
            {[
              { name: 'Antigravity', src: '/images/agents/antigravity.png' },
              { name: 'Claude', src: '/images/agents/claude.png' },
              { name: 'ChatGPT', src: '/images/agents/chatgpt.png' },
              { name: 'OpenCode', src: '/images/agents/opencode.png' },
            ].map((ag) => (
              <div key={ag.name} className="flex flex-col items-center gap-1">
                <Image
                  src={ag.src}
                  alt={ag.name}
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-full border border-[#e2e8f0]"
                />
                <span className="text-[9px] font-mono text-[#64748b]">{ag.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
