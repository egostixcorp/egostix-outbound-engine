'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Table2, RotateCcw, MapPin, Zap, FileSpreadsheet, Compass, Globe, Folder } from 'lucide-react';
import { useOutbound } from '@/components/OutboundProvider';
import { inferLeadSource } from '@/lib/lead-source';
import { Skeleton } from '@/components/ui/skeleton';
import { CrmStage, Lead } from '@/lib/types';
import PipelineKanbanBoard, {
  CRM_STAGE_COLUMNS,
  resolveCrmStage,
} from '@/components/pipeline/PipelineKanbanBoard';
import LeadProfileSheet from '@/components/pipeline/LeadProfileSheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const KNOWN_LOCALITIES = [
  'Action Area 1',
  'Action Area 2',
  'Action Area 3',
  'New Town',
  'Salt Lake',
  'Sector V',
  'Rajarhat',
  'Park Street',
  'Ballygunge',
  'Kolkata',
  'Bengaluru',
  'Bangalore',
  'Mumbai',
  'Pune',
  'Delhi',
  'Noida',
  'Gurugram',
  'Hyderabad',
  'Chennai',
  'Ahmedabad',
  'Indore',
  'Coimbatore',
];

function resolveLeadLocality(lead: Lead): string {
  const explicit =
    lead.locality?.trim() ||
    lead.rawRow?.['Locality']?.trim() ||
    lead.rawRow?.['Location']?.trim() ||
    lead.rawRow?.['City']?.trim() ||
    '';
  if (explicit) return explicit;

  const adProof = lead.rawRow?.['Social & Ad Proof']?.trim() || '';
  if (adProof) {
    const paren = adProof.match(/\(([^)]+)\)/);
    if (paren?.[1]) return paren[1].trim();
  }

  const combined = `${adProof} ${lead.socialHandle || ''}`.toLowerCase();
  if (combined.replace(/\s+/g, '').includes('newtown')) return 'New Town';
  for (const loc of KNOWN_LOCALITIES) {
    if (combined.includes(loc.toLowerCase())) {
      return loc === 'Bangalore' ? 'Bengaluru' : loc;
    }
  }
  return '';
}

function extractSignalTokens(signalGap?: string): string[] {
  if (!signalGap) return [];
  return signalGap
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function KanbanPageView() {
  const { leads, loadingLeads, brandFilter, setBrandFilter, updateLead, markLeadReplied } = useOutbound();

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<
    'ALL' | 'excel_csv' | 'osm_map' | 'google_maps' | 'manual'
  >('ALL');
  const [localityFilter, setLocalityFilter] = useState('ALL');
  const [signalFilter, setSignalFilter] = useState('ALL');
  const [profileLeadId, setProfileLeadId] = useState<string | null>(null);
  const [profileStartEditing, setProfileStartEditing] = useState(false);

  const brandScopedLeads = useMemo(
    () => leads.filter((l) => brandFilter === 'ALL' || l.brandId === brandFilter),
    [leads, brandFilter]
  );

  const localityOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of brandScopedLeads) {
      const loc = resolveLeadLocality(l) || 'Unspecified';
      counts.set(loc, (counts.get(loc) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => {
        if (a[0] === 'Unspecified') return 1;
        if (b[0] === 'Unspecified') return -1;
        return a[0].localeCompare(b[0]);
      })
      .map(([value, count]) => ({ value, count }));
  }, [brandScopedLeads]);

  const signalOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of brandScopedLeads) {
      for (const tok of extractSignalTokens(l.signalGap)) {
        counts.set(tok, (counts.get(tok) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, count }));
  }, [brandScopedLeads]);

  const filteredLeads = useMemo(() => {
    const q = search.toLowerCase().trim();
    return brandScopedLeads.filter((l) => {
      if (sourceFilter !== 'ALL' && inferLeadSource(l) !== sourceFilter) return false;
      if (localityFilter !== 'ALL') {
        const loc = resolveLeadLocality(l) || 'Unspecified';
        if (loc !== localityFilter) return false;
      }
      if (signalFilter !== 'ALL') {
        const tokens = extractSignalTokens(l.signalGap);
        if (!tokens.includes(signalFilter)) return false;
      }
      if (q) {
        const loc = resolveLeadLocality(l).toLowerCase();
        const hit =
          l.companyName.toLowerCase().includes(q) ||
          l.founderName.toLowerCase().includes(q) ||
          (l.email || '').toLowerCase().includes(q) ||
          (l.socialHandle || '').toLowerCase().includes(q) ||
          (l.signalGap || '').toLowerCase().includes(q) ||
          loc.includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [brandScopedLeads, sourceFilter, localityFilter, signalFilter, search]);

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const col of CRM_STAGE_COLUMNS) map[col.id] = 0;
    for (const l of filteredLeads) {
      const st = resolveCrmStage(l);
      if (st in map) map[st]++;
    }
    return map;
  }, [filteredLeads]);

  const profileLead = profileLeadId ? leads.find((l) => l.id === profileLeadId) || null : null;

  const handleCopyPitchAndOpen = async (lead: Lead) => {
    const pitchText =
      lead.pitchAngle?.trim() ||
      lead.recommendedOffer?.trim() ||
      `Hi ${lead.founderName || 'there'}, reaching out regarding ${lead.companyName}.`;

    try {
      await navigator.clipboard.writeText(pitchText);
    } catch {}

    const socialUrl =
      lead.socialHandle && /^https?:\/\//i.test(lead.socialHandle) ? lead.socialHandle : '';
    const websiteUrl = lead.website && /^https?:\/\//i.test(lead.website) ? lead.website : '';
    const targetUrl = socialUrl || websiteUrl;

    if (targetUrl) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }

    await updateLead(
      lead.id,
      {},
      {
        type: 'pitch_copied',
        note: targetUrl ? 'Copied pitch & opened profile' : 'Copied pitch to clipboard',
      }
    );
  };

  return (
    <div className="space-y-4">
      {leads.length > 0 && (
        <div className="md:hidden flex items-center gap-1.5 bg-white p-1.5 rounded-lg border border-[#e2e8f0] text-[11px]">
          {(
            [
              { id: 'ALL', label: `All (${leads.length})` },
              { id: 'exelth', label: `Exelth (${leads.filter((l) => l.brandId === 'exelth').length})` },
              { id: 'egostix_media', label: `Media (${leads.filter((l) => l.brandId === 'egostix_media').length})` },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBrandFilter(b.id)}
              className={`flex-1 py-1 px-2 rounded font-semibold transition-colors ${
                brandFilter === b.id
                  ? b.id === 'exelth'
                    ? 'bg-teal-700 text-white'
                    : 'bg-[#0f172a] text-white'
                  : 'text-[#475569] hover:bg-slate-50'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}
      {/* Stage Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {CRM_STAGE_COLUMNS.map((col) => (
          <div
            key={col.id}
            className="bg-white rounded-xl border border-[#e2e8f0] px-3.5 py-2.5 flex items-center justify-between shadow-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${col.dotClass}`} />
              <span className="text-[11px] font-semibold text-[#475569] truncate">{col.label}</span>
            </div>
            <span className="text-base font-bold font-mono tabular-nums text-[#0f172a]">
              {stageCounts[col.id] || 0}
            </span>
          </div>
        ))}
      </div>

      {/* Dual-Section Structured Card (Enterprise Dashboard) */}
      <div className="rounded-xl border border-[#e2e8f0] bg-white shadow-xs overflow-hidden">
        <div className="bg-[#f8fafc] border-b border-[#e2e8f0] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-[#0f172a]">
              All Leads ({brandScopedLeads.length})
            </span>
            <span className="text-[11px] font-medium text-[#64748b]">
              Kanban Board
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(sourceFilter !== 'ALL' || localityFilter !== 'ALL' || signalFilter !== 'ALL' || search.trim() !== '') && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSourceFilter('ALL');
                  setLocalityFilter('ALL');
                  setSignalFilter('ALL');
                  setSearch('');
                }}
                className="h-8 text-[11px]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </Button>
            )}

            <Link href="/pipeline">
              <Button variant="outline" size="sm" className="h-8 bg-white text-xs">
                <Table2 className="w-3.5 h-3.5" />
                <span>Table View</span>
              </Button>
            </Link>
          </div>
        </div>

        <div className="p-3 sm:p-3.5 space-y-2.5">
          <div
            className={`grid grid-cols-2 ${
              brandScopedLeads.some((l) => inferLeadSource(l) === 'manual')
                ? 'sm:grid-cols-5'
                : 'sm:grid-cols-4'
            } gap-1.5 bg-[#f8fafc] p-1 rounded-lg border border-[#e2e8f0]`}
          >
            {(
              [
                { id: 'ALL', label: 'All Origins', icon: Table2, activeClass: 'bg-[#0f172a] text-white' },
                { id: 'excel_csv', label: 'Excel / CSV', icon: FileSpreadsheet, activeClass: 'bg-emerald-700 text-white' },
                { id: 'osm_map', label: 'OpenStreetMap', icon: Compass, activeClass: 'bg-indigo-700 text-white' },
                { id: 'google_maps', label: 'Google Maps', icon: Globe, activeClass: 'bg-amber-700 text-white' },
                ...(brandScopedLeads.some((l) => inferLeadSource(l) === 'manual')
                  ? [{ id: 'manual' as const, label: 'Manual', icon: Folder, activeClass: 'bg-slate-700 text-white' }]
                  : []),
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? `${tab.activeClass} shadow-xs`
                      : 'bg-white text-[#475569] hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, owner, locality, social, or signal..."
              className="pl-8 h-9 text-xs bg-white border-[#e2e8f0]"
            />
          </div>

          <div className="flex flex-row flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[140px]">
              <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              <select
                value={localityFilter}
                onChange={(e) => setLocalityFilter(e.target.value)}
                aria-label="Filter Kanban by location"
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-white pl-7 pr-2 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
              >
                <option value="ALL">All Locations ({brandScopedLeads.length})</option>
                {localityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value} ({opt.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex-1 min-w-[140px]">
              <Zap className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              <select
                value={signalFilter}
                onChange={(e) => setSignalFilter(e.target.value)}
                aria-label="Filter Kanban by signal or gap"
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-white pl-7 pr-2 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
              >
                <option value="ALL">All Signals / Gaps ({signalOptions.length})</option>
                {signalOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value} ({opt.count})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      {loadingLeads ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, colIdx) => (
            <div key={colIdx} className="bg-white rounded-xl border border-[#e2e8f0] p-3 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#f1f5f9]">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-8 rounded-full" />
              </div>
              {Array.from({ length: 3 }).map((_, cardIdx) => (
                <div key={cardIdx} className="p-3 rounded-lg border border-[#f1f5f9] space-y-2">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-4 w-16 rounded-full" />
                    <Skeleton className="h-4 w-10" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <PipelineKanbanBoard
          leads={filteredLeads}
          onMoveStage={async (lead: Lead, nextStage: CrmStage) => {
            await updateLead(
              lead.id,
              { crmStage: nextStage },
              {
                type: 'stage_changed',
                note: `Stage moved to ${nextStage.replace('_', ' ')}`,
              }
            );
          }}
          onCopyPitchAndOpen={handleCopyPitchAndOpen}
          onOpenLead={(lead) => {
            setProfileStartEditing(false);
            setProfileLeadId(lead.id);
          }}
          onEditLead={(lead, e) => {
            e.stopPropagation();
            setProfileStartEditing(true);
            setProfileLeadId(lead.id);
          }}
        />
      )}

      <LeadProfileSheet
        lead={profileLead}
        open={Boolean(profileLead)}
        initialEditing={profileStartEditing}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setProfileLeadId(null);
            setProfileStartEditing(false);
          }
        }}
        onMarkReplied={markLeadReplied}
        onSaveLead={updateLead}
        onCopyPitchAndOpen={handleCopyPitchAndOpen}
      />
    </div>
  );
}
