'use client';

import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  ColumnDef,
  SortingState,
  VisibilityState,
} from '@tanstack/react-table';
import {
  ArrowUpDown,
  Columns3,
  Reply,
  Table2,
  LayoutList,
  LayoutGrid,
  Search,
  Upload,
  Trash2,
  ExternalLink,
  Pencil,
  Copy,
  MapPin,
  RotateCcw,
  Zap,
  Folder,
  FileSpreadsheet,
  Compass,
  Globe,
  Star,
} from 'lucide-react';
import { Lead, LeadSourceOrigin } from '@/lib/types';
import { getLeadOriginMeta, inferLeadSource } from '@/lib/lead-source';
import { cleanCompanyName } from '@/lib/templates';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';

export type PipelineViewMode = 'excel' | 'pipeline' | 'kanban';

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

function resolveSocialAdProof(lead: Lead): string {
  if (!lead.rawRow) return '';
  if (lead.rawRow['Social & Ad Proof']) return lead.rawRow['Social & Ad Proof'].trim();
  const key = Object.keys(lead.rawRow).find((k) => /social.*proof|ad.*proof/i.test(k));
  return key ? String(lead.rawRow[key] || '').trim() : '';
}

function matchKnownLocality(text: string): string {
  if (!text) return '';
  const compact = text.toLowerCase().replace(/\s+/g, '');
  if (compact.includes('newtown')) return 'New Town';
  const lower = text.toLowerCase();
  for (const loc of KNOWN_LOCALITIES) {
    if (lower.includes(loc.toLowerCase())) {
      return loc === 'Bangalore' ? 'Bengaluru' : loc;
    }
  }
  return '';
}

function resolveLeadLocality(lead: Lead): string {
  const explicit =
    lead.locality?.trim() ||
    lead.rawRow?.['Locality']?.trim() ||
    lead.rawRow?.['Location']?.trim() ||
    lead.rawRow?.['City']?.trim() ||
    '';
  if (explicit) return explicit;

  const adProof = resolveSocialAdProof(lead);
  if (adProof) {
    const parenMatch = adProof.match(/\(([^)]+)\)/);
    if (parenMatch?.[1]) {
      const inner = parenMatch[1].trim();
      const matchedInner = matchKnownLocality(inner);
      if (matchedInner) return matchedInner;
      if (inner.length >= 3 && inner.length <= 40) return inner;
    }
    const matchedProof = matchKnownLocality(adProof);
    if (matchedProof) return matchedProof;
  }

  const socialText = `${lead.socialHandle || ''} ${lead.rawRow?.['Social Handle / Page'] || ''}`.trim();
  const matchedSocial = matchKnownLocality(socialText);
  if (matchedSocial) return matchedSocial;

  return '';
}

function extractSignalTokens(signalGap?: string): string[] {
  if (!signalGap) return [];
  return signalGap
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface PipelineDataTableProps {
  leads: Lead[];
  loading: boolean;
  viewMode: PipelineViewMode;
  setViewMode: (mode: PipelineViewMode) => void;
  selectedIds: string[];
  activeLeadId?: string;
  onSelectPreview: (id: string) => void;
  onDoubleClickLead: (lead: Lead) => void;
  onEditLead: (lead: Lead, e: React.MouseEvent) => void;
  onCopyPitchAndOpen?: (lead: Lead, e: React.MouseEvent) => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (visibleIds: string[], allSelected: boolean) => void;
  onMarkReplied: (lead: Lead, e: React.MouseEvent) => void;
  onTriggerUpload: () => void;
  onClearLeads: () => void;
  renderKanban?: (filteredLeads: Lead[]) => React.ReactNode;
}

export default function PipelineDataTable({
  leads,
  loading,
  viewMode,
  setViewMode,
  selectedIds,
  activeLeadId,
  onSelectPreview,
  onDoubleClickLead,
  onEditLead,
  onCopyPitchAndOpen,
  onToggleSelect,
  onToggleSelectAll,
  onMarkReplied,
  onTriggerUpload,
  onClearLeads,
  renderKanban,
}: PipelineDataTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const columnMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (columnMenuRef.current && !columnMenuRef.current.contains(e.target as Node)) {
        setShowColumnMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowColumnMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);
  const [activeSheet, setActiveSheet] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<
    'ALL' | 'excel_csv' | 'osm_map' | 'google_maps' | 'manual'
  >('ALL');
  const [activeBatch, setActiveBatch] = useState<string>('ALL');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'email_ready' | 'social_dm_only'>('ALL');
  const [localityFilter, setLocalityFilter] = useState<string>('ALL');
  const [signalFilter, setSignalFilter] = useState<string>('ALL');

  const sourceCounts = useMemo(() => {
    const counts: Record<'ALL' | 'excel_csv' | 'osm_map' | 'google_maps' | 'manual', number> = {
      ALL: leads.length,
      excel_csv: 0,
      osm_map: 0,
      google_maps: 0,
      manual: 0,
    };
    for (const l of leads) {
      const origin = inferLeadSource(l);
      counts[origin]++;
    }
    return counts;
  }, [leads]);

  const localityOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of leads) {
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
  }, [leads]);

  const signalOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of leads) {
      const tokens = extractSignalTokens(l.signalGap);
      for (const tok of tokens) {
        counts.set(tok, (counts.get(tok) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, count }));
  }, [leads]);

  const importBatches = useMemo(() => {
    const map = new Map<string, { id: string; label: string; count: number }>();
    for (const l of leads) {
      if (l.importBatchId) {
        const existing = map.get(l.importBatchId);
        if (existing) {
          existing.count++;
        } else {
          const timeStr = l.importedAt
            ? new Date(l.importedAt).toLocaleString([], {
                month: 'short',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '';
          map.set(l.importBatchId, {
            id: l.importBatchId,
            label: `${l.importFileName || 'Import'}${timeStr ? ` (${timeStr})` : ''}`,
            count: 1,
          });
        }
      }
    }
    return Array.from(map.values());
  }, [leads]);

  // Extract unique Excel sheet names or fallback to rawCategory
  const sheetTabs = useMemo(() => {
    const names = new Set<string>();
    for (const l of leads) {
      const cat = (l.sheetName || l.rawCategory || '').trim();
      if (cat) names.add(cat);
    }
    return Array.from(names).sort();
  }, [leads]);

  const scopedLeads = useMemo(() => {
    return leads.filter((l) => {
      if (sourceFilter !== 'ALL' && inferLeadSource(l) !== sourceFilter) return false;
      if (activeBatch !== 'ALL' && l.importBatchId !== activeBatch) return false;
      const cat = (l.sheetName || l.rawCategory || '').trim();
      if (activeSheet !== 'ALL' && cat !== activeSheet) return false;
      if (channelFilter !== 'ALL') {
        const ch = l.contactChannel || (l.email ? 'email_ready' : 'social_dm_only');
        if (ch !== channelFilter) return false;
      }
      if (localityFilter !== 'ALL') {
        const loc = resolveLeadLocality(l) || 'Unspecified';
        if (loc !== localityFilter) return false;
      }
      if (signalFilter !== 'ALL') {
        const tokens = extractSignalTokens(l.signalGap);
        if (!tokens.includes(signalFilter)) return false;
      }
      return true;
    });
  }, [leads, sourceFilter, activeBatch, activeSheet, channelFilter, localityFilter, signalFilter]);

  const sourceScopedForChannelCounts = useMemo(() => {
    if (sourceFilter === 'ALL') return leads;
    return leads.filter((l) => inferLeadSource(l) === sourceFilter);
  }, [leads, sourceFilter]);

  // Discover dynamic Excel column headers when in Excel View
  const rawExcelHeaders = useMemo(() => {
    const headerSet = new Set<string>();
    for (const l of scopedLeads) {
      if (l.rawRow) {
        for (const k of Object.keys(l.rawRow)) {
          if (k.trim()) headerSet.add(k);
        }
      }
    }
    return Array.from(headerSet);
  }, [scopedLeads]);

  const visibleIds = useMemo(() => scopedLeads.map((l) => l.id), [scopedLeads]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const columns = useMemo<ColumnDef<Lead>[]>(() => {
    const selectCol: ColumnDef<Lead> = {
      id: 'select',
      header: () => (
        <input
          type="checkbox"
          aria-label="Select all visible rows"
          checked={allVisibleSelected}
          onChange={() => onToggleSelectAll(visibleIds, allVisibleSelected)}
          className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
        />
      ),
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            aria-label={`Select ${row.original.companyName}`}
            checked={selectedIds.includes(row.original.id)}
            onChange={() => onToggleSelect(row.original.id)}
            className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    };

    const statusCol: ColumnDef<Lead> = {
      id: 'status',
      accessorKey: 'status',
      header: 'Status / Edit',
      cell: ({ row }) => {
        const lead = row.original;
        const stageLabel =
          lead.crmStage === 'won'
            ? 'WON'
            : lead.crmStage === 'dm_sent'
            ? 'DM SENT'
            : lead.status === 'pending'
            ? 'Ready'
            : lead.status.toUpperCase();
        return (
          <div className="inline-flex items-center gap-1 whitespace-nowrap">
            <button
              type="button"
              onClick={(e) => onEditLead(lead, e)}
              title="Edit email, phone, or gaps"
              aria-label={`Edit ${lead.companyName}`}
              className="p-1 rounded text-[#64748b] hover:text-[#2563eb] hover:bg-blue-50 transition-colors"
            >
              <Pencil className="w-3 h-3" />
            </button>
            {onCopyPitchAndOpen && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyPitchAndOpen(lead, e);
                }}
                title="Copy draft pitch & open social/website profile"
                aria-label={`Copy pitch and open profile for ${lead.companyName}`}
                className="p-1 rounded text-[#64748b] hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
              >
                <Copy className="w-3 h-3" />
              </button>
            )}
            {lead.status === 'sent' && (
              <button
                type="button"
                onClick={(e) => onMarkReplied(lead, e)}
                title="Mark replied & stop follow-ups"
                aria-label={`Mark ${lead.companyName} as replied`}
                className="p-1 rounded text-purple-600 hover:bg-purple-50"
              >
                <Reply className="w-3 h-3" />
              </button>
            )}
            <Badge
              variant={
                lead.status === 'replied' || lead.crmStage === 'won'
                  ? 'teal'
                  : lead.status === 'sent' || lead.crmStage === 'dm_sent'
                  ? 'emerald'
                  : 'secondary'
              }
            >
              {stageLabel}
            </Badge>
          </div>
        );
      },
    };

    if (viewMode === 'excel' && rawExcelHeaders.length > 0) {
      const dynamicCols: ColumnDef<Lead>[] = rawExcelHeaders.map((header) => ({
        id: `raw_${header}`,
        accessorFn: (row) => row.rawRow?.[header] ?? '',
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="inline-flex items-center gap-1 hover:text-[#0f172a] transition-colors cursor-pointer"
          >
            <span>{header}</span>
            <ArrowUpDown className="w-3 h-3 opacity-50" />
          </button>
        ),
        cell: ({ getValue }) => {
          const val = String(getValue() ?? '').trim();
          if (!val) return <span className="text-[#cbd5e1]">—</span>;
          if (/^https?:\/\//i.test(val)) {
            return (
              <a
                href={val}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2563eb] hover:underline max-w-[200px] truncate"
                title={val}
              >
                <span className="truncate">{val.replace(/^https?:\/\/(www\.)?/i, '')}</span>
                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              </a>
            );
          }
          return (
            <span className="block max-w-[240px] truncate text-[#1e293b]" title={val}>
              {val}
            </span>
          );
        },
      }));

      return [selectCol, ...dynamicCols, statusCol];
    }

    if (viewMode === 'excel') {
      const flatExcelCols: ColumnDef<Lead>[] = [
        {
          accessorKey: 'companyName',
          header: 'Company',
          cell: ({ row }) => (
            <span className="font-semibold text-[#0f172a] block max-w-[190px] truncate">
              {cleanCompanyName(row.original.companyName)}
            </span>
          ),
        },
        {
          accessorKey: 'founderName',
          header: 'Founder',
          cell: ({ row }) => (
            <span className="text-[#334155] block max-w-[130px] truncate">
              {row.original.founderName || '—'}
            </span>
          ),
        },
        {
          accessorKey: 'email',
          header: 'Email',
          cell: ({ row }) => (
            <span className="font-mono text-[11px] text-[#0f172a] block max-w-[180px] truncate">
              {row.original.email || '—'}
            </span>
          ),
        },
        {
          accessorKey: 'phone',
          header: 'Phone',
          cell: ({ row }) => (
            <span className="font-mono text-[11px] text-[#334155] whitespace-nowrap">
              {row.original.phone || '—'}
            </span>
          ),
        },
        {
          id: 'excelLocality',
          accessorFn: (row) => resolveLeadLocality(row),
          header: 'Locality',
          cell: ({ getValue }) => (
            <span className="text-[11px] text-[#475569] block max-w-[150px] truncate">
              {String(getValue() || '—')}
            </span>
          ),
        },
        {
          id: 'excelCategory',
          accessorFn: (row) => row.rawCategory || row.sheetName || row.industry,
          header: 'Category',
          cell: ({ getValue }) => (
            <span className="text-[11px] text-[#475569] whitespace-nowrap">
              {String(getValue() || '—')}
            </span>
          ),
        },
        {
          id: 'excelOrigin',
          accessorFn: (row) => getLeadOriginMeta(row).shortLabel,
          header: 'Source',
          cell: ({ row }) => {
            const meta = getLeadOriginMeta(row.original);
            return (
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
              >
                {meta.shortLabel}
              </span>
            );
          },
        },
        {
          accessorKey: 'score',
          header: 'Score',
          cell: ({ row }) => (
            <span className="font-mono text-[11px] font-semibold text-[#0f172a]">
              {row.original.score}
            </span>
          ),
        },
      ];
      return [selectCol, ...flatExcelCols, statusCol];
    }

    // Compact Pipeline View columns
    return [
      selectCol,
      {
        accessorKey: 'companyName',
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="inline-flex items-center gap-1 hover:text-[#0f172a]"
          >
            <span>Company & Contact</span>
            <ArrowUpDown className="w-3 h-3 opacity-50" />
          </button>
        ),
        cell: ({ row }) => {
          const lead = row.original;
          return (
            <div className="max-w-[210px]">
              <div className="font-semibold text-[#0f172a] truncate">
                {cleanCompanyName(lead.companyName)}
              </div>
              <div className="text-[10px] text-[#64748b] truncate">
                {lead.founderName} •{' '}
                <span className="font-mono">
                  {lead.email || lead.phone || lead.domain || 'Social / DM'}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: 'origin',
        accessorFn: (row) => inferLeadSource(row),
        header: 'Source',
        cell: ({ row }) => {
          const lead = row.original;
          const meta = getLeadOriginMeta(lead);
          const Icon =
            meta.origin === 'excel_csv'
              ? FileSpreadsheet
              : meta.origin === 'osm_map'
              ? Compass
              : Globe;
          return (
            <div className="space-y-0.5 whitespace-nowrap">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
              >
                <Icon className="w-2.5 h-2.5 shrink-0" />
                {meta.shortLabel}
              </span>
              {typeof lead.googleRating === 'number' && (
                <div className="flex items-center gap-1 text-[10px] text-amber-700 font-medium pl-0.5">
                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                  <span>{lead.googleRating.toFixed(1)}</span>
                  {typeof lead.googleReviewsCount === 'number' && (
                    <span className="text-[#64748b]">({lead.googleReviewsCount})</span>
                  )}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: 'channel',
        accessorFn: (row) => row.contactChannel || (row.email ? 'email_ready' : 'social_dm_only'),
        header: 'Channel',
        cell: ({ row }) => {
          const isEmail = Boolean(row.original.email);
          return (
            <Badge variant={isEmail ? 'emerald' : 'blue'}>
              {isEmail ? 'EMAIL' : 'SOCIAL/DM'}
            </Badge>
          );
        },
      },
      {
        id: 'locality',
        accessorFn: (row) => resolveLeadLocality(row),
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="inline-flex items-center gap-1 hover:text-[#0f172a]"
          >
            <span>Locality</span>
            <ArrowUpDown className="w-3 h-3 opacity-50" />
          </button>
        ),
        cell: ({ row }) => {
          const loc = resolveLeadLocality(row.original);
          if (!loc) return <span className="text-[#cbd5e1]">—</span>;
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#334155] max-w-[150px] truncate" title={loc}>
              <MapPin className="w-3 h-3 text-[#64748b] shrink-0" />
              <span className="truncate">{loc}</span>
            </span>
          );
        },
      },
      {
        id: 'social',
        accessorFn: (row) => row.socialHandle || resolveSocialAdProof(row) || '',
        header: 'Social',
        cell: ({ row }) => {
          const handle = row.original.socialHandle?.trim();
          const adProof = resolveSocialAdProof(row.original);
          if (!handle && !adProof) return <span className="text-[#cbd5e1]">—</span>;
          return (
            <div className="max-w-[190px] space-y-0.5">
              {handle && (
                /^https?:\/\//i.test(handle) ? (
                  <a
                    href={handle}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2563eb] hover:underline max-w-full truncate"
                    title={handle}
                  >
                    <span className="truncate">{handle.replace(/^https?:\/\/(www\.)?/i, '')}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                ) : (
                  <div className="font-mono text-[11px] text-[#334155] truncate" title={handle}>
                    {handle}
                  </div>
                )
              )}
              {adProof && (
                <div className="text-[10px] text-[#64748b] truncate" title={adProof}>
                  {adProof}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: 'signalGap',
        accessorFn: (row) => row.signalGap || '',
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="inline-flex items-center gap-1 hover:text-[#0f172a]"
          >
            <span>Egostix Signal & Gaps</span>
            <ArrowUpDown className="w-3 h-3 opacity-50" />
          </button>
        ),
        cell: ({ row }) => {
          const tokens = extractSignalTokens(row.original.signalGap);
          if (tokens.length === 0) return <span className="text-[#cbd5e1]">—</span>;
          return (
            <div className="flex flex-wrap gap-1 max-w-[220px]" title={row.original.signalGap}>
              {tokens.slice(0, 2).map((tok) => (
                <Badge key={tok} variant="amber" className="text-[9px] px-1.5 py-0 font-mono">
                  {tok}
                </Badge>
              ))}
              {tokens.length > 2 && (
                <span className="text-[10px] text-[#64748b]">+{tokens.length - 2}</span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'brandId',
        header: 'Brand',
        cell: ({ row }) => {
          const isExelth = row.original.brandId === 'exelth';
          return (
            <Badge variant={isExelth ? 'teal' : 'blue'}>
              {isExelth ? 'EXELTH' : 'MEDIA'}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'score',
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="inline-flex items-center gap-1 hover:text-[#0f172a]"
          >
            <span>Score</span>
            <ArrowUpDown className="w-3 h-3 opacity-50" />
          </button>
        ),
        cell: ({ row }) => {
          const score = row.original.score;
          return (
            <Badge variant={score >= 75 ? 'amber' : 'secondary'} className="tabular-nums">
              {score}
            </Badge>
          );
        },
      },
      statusCol,
    ];
  }, [
    viewMode,
    rawExcelHeaders,
    selectedIds,
    allVisibleSelected,
    visibleIds,
    onToggleSelect,
    onToggleSelectAll,
    onMarkReplied,
  ]);

  const table = useReactTable({
    data: scopedLeads,
    columns,
    state: {
      sorting,
      globalFilter,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    globalFilterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue || '').toLowerCase().trim();
      if (!q) return true;
      const l = row.original;
      const resolvedLoc = resolveLeadLocality(l);
      const adProof = resolveSocialAdProof(l);
      return (
        l.companyName.toLowerCase().includes(q) ||
        l.founderName.toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.locality || '').toLowerCase().includes(q) ||
        resolvedLoc.toLowerCase().includes(q) ||
        (l.socialHandle || '').toLowerCase().includes(q) ||
        adProof.toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (l.signalGap || '').toLowerCase().includes(q) ||
        (l.rawCategory || '').toLowerCase().includes(q)
      );
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="space-y-3">
      {/* Dual-Section Structured Card (Enterprise Dashboard) */}
      <div className="rounded-xl border border-[#e2e8f0] bg-white shadow-xs overflow-visible">
        {/* Top Header: Views & Import Actions */}
        <div className="bg-[#f8fafc] border-b border-[#e2e8f0] rounded-t-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <select
              value={activeSheet}
              onChange={(e) => setActiveSheet(e.target.value)}
              aria-label="Select lead category"
              className="bg-transparent text-sm font-bold text-[#0f172a] focus:outline-none cursor-pointer pr-1 truncate"
            >
              <option value="ALL">All Leads ({leads.length})</option>
              {sheetTabs.map((sheet) => (
                <option key={sheet} value={sheet}>
                  {sheet} ({leads.filter((l) => (l.sheetName || l.rawCategory || '').trim() === sheet).length})
                </option>
              ))}
            </select>

            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as 'excel' | 'pipeline' | 'kanban')}
              aria-label="Select view mode"
              className="bg-transparent text-[11px] font-medium text-[#64748b] focus:outline-none cursor-pointer pr-1 -mt-0.5 w-fit"
            >
              <option value="excel">Excel View</option>
              <option value="pipeline">Pipeline View</option>
              <option value="kanban">Kanban Board</option>
            </select>
          </div>

          {/* Right Actions: Columns + Import Excel/CSV + Clear */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {viewMode === 'excel' && (
              <div ref={columnMenuRef} className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowColumnMenu((prev) => !prev)}
                  className="bg-white h-8 px-2.5 text-xs"
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Columns</span>
                </Button>
                {showColumnMenu && (
                  <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-[#e2e8f0] rounded-lg shadow-lg z-30 p-2 max-h-64 overflow-y-auto space-y-1">
                    {table
                      .getAllLeafColumns()
                      .filter((c) => c.getCanHide())
                      .map((col) => (
                        <label
                          key={col.id}
                          className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-[#f8fafc] text-[11px] text-[#334155] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={col.getIsVisible()}
                            onChange={col.getToggleVisibilityHandler()}
                            className="rounded border-[#cbd5e1] text-[#2563eb]"
                          />
                          <span className="truncate">{col.id.replace(/^raw_/, '')}</span>
                        </label>
                      ))}
                  </div>
                )}
              </div>
            )}

            <Button size="sm" onClick={onTriggerUpload} className="h-8 px-2.5 sm:px-3 text-xs bg-[#0f172a] hover:bg-[#1e293b] text-white">
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import Excel / CSV</span>
              <span className="sm:hidden">Import</span>
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={onClearLeads}
              title="Clear all leads"
              aria-label="Clear all leads"
              className="h-8 w-8 bg-white hover:text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Body: Lead Origin Tabs, Search, 3-Way Filters & Segmented Channel Bar */}
        <div className="p-3 sm:p-3.5 space-y-2.5">
          {/* Lead Origin Differentiator Strip (Excel / CSV vs OpenStreetMap vs Google Maps) */}
          <div
            role="tablist"
            aria-label="Filter leads by discovery origin"
            className={`grid grid-cols-2 ${
              sourceCounts.manual > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
            } gap-1.5 bg-[#f8fafc] p-1 rounded-lg border border-[#e2e8f0]`}
          >
            {(
              [
                {
                  id: 'ALL',
                  label: 'All Origins',
                  count: sourceCounts.ALL,
                  icon: Table2,
                  activeClass: 'bg-[#0f172a] text-white border-[#0f172a]',
                },
                {
                  id: 'excel_csv',
                  label: 'Excel / CSV',
                  count: sourceCounts.excel_csv,
                  icon: FileSpreadsheet,
                  activeClass: 'bg-emerald-700 text-white border-emerald-700',
                },
                {
                  id: 'osm_map',
                  label: 'OpenStreetMap',
                  count: sourceCounts.osm_map,
                  icon: Compass,
                  activeClass: 'bg-indigo-700 text-white border-indigo-700',
                },
                {
                  id: 'google_maps',
                  label: 'Google Maps',
                  count: sourceCounts.google_maps,
                  icon: Globe,
                  activeClass: 'bg-amber-700 text-white border-amber-700',
                },
                ...(sourceCounts.manual > 0
                  ? [
                      {
                        id: 'manual' as const,
                        label: 'Manual',
                        count: sourceCounts.manual,
                        icon: Folder,
                        activeClass: 'bg-slate-700 text-white border-slate-700',
                      },
                    ]
                  : []),
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSourceFilter(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? `${tab.activeClass} shadow-xs`
                      : 'bg-white text-[#475569] border-transparent hover:border-[#e2e8f0] hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#475569]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <Input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder="Search business, owner, locality, social, or signal..."
              className="pl-8 h-9 text-xs bg-white border-[#e2e8f0]"
            />
          </div>

          {/* 3-Way Filter Row */}
          <div className="flex flex-row flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[135px]">
              <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              <select
                value={localityFilter}
                onChange={(e) => setLocalityFilter(e.target.value)}
                aria-label="Filter by location"
                className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-white pl-7 pr-2 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
              >
                <option value="ALL">All Locations ({leads.length})</option>
                {localityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value} ({opt.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex-1 min-w-[135px]">
              <Zap className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              <select
                value={signalFilter}
                onChange={(e) => setSignalFilter(e.target.value)}
                aria-label="Filter by Egostix signal or gap"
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

            {importBatches.length > 0 && (
              <div className="relative flex-1 min-w-[135px]">
                <Folder className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
                <select
                  value={activeBatch}
                  onChange={(e) => setActiveBatch(e.target.value)}
                  aria-label="Filter by upload batch"
                  className="w-full h-8 rounded-lg border border-[#e2e8f0] bg-white pl-7 pr-2 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                >
                  <option value="ALL">All Uploads ({importBatches.length})</option>
                  {importBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label} — {b.count}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(activeSheet !== 'ALL' || sourceFilter !== 'ALL' || localityFilter !== 'ALL' || signalFilter !== 'ALL' || activeBatch !== 'ALL' || channelFilter !== 'ALL' || globalFilter.trim() !== '') && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActiveSheet('ALL');
                  setSourceFilter('ALL');
                  setLocalityFilter('ALL');
                  setSignalFilter('ALL');
                  setActiveBatch('ALL');
                  setChannelFilter('ALL');
                  setGlobalFilter('');
                }}
                className="h-8 text-[11px] text-[#64748b] hover:text-[#0f172a] shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </Button>
            )}
          </div>

          {/* Segmented Channel Filter Bar */}
          <div className="flex flex-wrap sm:grid sm:grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-lg border border-[#e2e8f0] text-[11px]">
            <button
              type="button"
              onClick={() => setChannelFilter('ALL')}
              className={`py-1.5 px-2 rounded-md font-semibold transition-colors duration-150 text-center truncate ${
                channelFilter === 'ALL'
                  ? 'bg-[#0f172a] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0f172a]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setChannelFilter('email_ready')}
              className={`py-1.5 px-2 rounded-md font-semibold transition-colors duration-150 flex items-center justify-center gap-1.5 truncate ${
                channelFilter === 'email_ready'
                  ? 'bg-[#0f172a] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0f172a]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">
                Email Ready ({sourceScopedForChannelCounts.filter((l) => Boolean(l.email)).length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setChannelFilter('social_dm_only')}
              className={`py-1.5 px-2 rounded-md font-semibold transition-colors duration-150 flex items-center justify-center gap-1.5 truncate ${
                channelFilter === 'social_dm_only'
                  ? 'bg-[#0f172a] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0f172a]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
              <span className="truncate">
                Social / DM ({sourceScopedForChannelCounts.filter((l) => !l.email).length})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Kanban Board or TanStack Table Container */}
      {viewMode === 'kanban' && renderKanban ? (
        renderKanban(table.getFilteredRowModel().rows.map((r) => r.original))
      ) : (
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <Table containerClassName="max-h-[580px] overflow-auto">
            <TableHeader className="sticky top-0 z-20 bg-[#f8fafc] shadow-[0_1px_0_0_#e2e8f0]">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-[#f8fafc]">
                  {headerGroup.headers.map((header) => {
                    const isPinnedRight = header.column.id === 'status';
                    return (
                      <TableHead
                        key={header.id}
                        className={
                          isPinnedRight
                            ? 'md:sticky md:right-0 md:z-30 bg-[#f8fafc] md:border-l md:border-[#e2e8f0] md:shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]'
                            : 'bg-[#f8fafc]'
                        }
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <TableRow key={idx}>
                    {columns.map((_, colIdx) => (
                      <TableCell key={colIdx} className="py-3">
                        <Skeleton className="h-4 w-full max-w-[140px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center text-[#94a3b8]">
                    No matching rows found.
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => {
                  const isActive = activeLeadId === row.original.id;
                  const isExelth = row.original.brandId === 'exelth';
                  return (
                    <TableRow
                      key={row.id}
                      data-state={selectedIds.includes(row.original.id) ? 'selected' : undefined}
                      onClick={() => onSelectPreview(row.original.id)}
                      onDoubleClick={() => onDoubleClickLead(row.original)}
                      title="Double-click to view full business profile"
                      className={`cursor-pointer ${
                        isActive
                          ? isExelth
                            ? 'bg-teal-50/70 border-l-2 border-l-teal-600'
                            : 'bg-[#eff6ff]/80 border-l-2 border-l-[#2563eb]'
                          : ''
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isPinnedRight = cell.column.id === 'status';
                        const pinnedBg = isActive
                          ? isExelth
                            ? 'bg-teal-50'
                            : 'bg-[#eff6ff]'
                          : 'bg-white';
                        return (
                          <TableCell
                            key={cell.id}
                            className={
                              isPinnedRight
                                ? `md:sticky md:right-0 md:z-10 md:border-l md:border-[#e2e8f0] md:shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)] ${pinnedBg}`
                                : undefined
                            }
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
