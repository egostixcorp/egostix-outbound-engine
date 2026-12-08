'use client';

import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { Lead } from '@/lib/types';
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
  const [activeSheet, setActiveSheet] = useState<string>('ALL');
  const [activeBatch, setActiveBatch] = useState<string>('ALL');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'email_ready' | 'social_dm_only'>('ALL');
  const [localityFilter, setLocalityFilter] = useState<string>('ALL');
  const [signalFilter, setSignalFilter] = useState<string>('ALL');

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
      if (l.sheetName) names.add(l.sheetName);
    }
    return Array.from(names);
  }, [leads]);

  const scopedLeads = useMemo(() => {
    return leads.filter((l) => {
      if (activeBatch !== 'ALL' && l.importBatchId !== activeBatch) return false;
      if (activeSheet !== 'ALL' && l.sheetName !== activeSheet) return false;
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
  }, [leads, activeBatch, activeSheet, channelFilter, localityFilter, signalFilter]);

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
      {/* Top Workbench Toolbar */}
      <div className="bg-white p-3 rounded-xl border border-[#e2e8f0] shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Sheet Tabs (multi-sheet Excel support) */}
          <div className="flex flex-wrap items-center gap-2">
            <TabsList>
              <TabsTrigger active={activeSheet === 'ALL'} onClick={() => setActiveSheet('ALL')}>
                All Leads ({leads.length})
              </TabsTrigger>
              {sheetTabs.map((sheet) => (
                <TabsTrigger
                  key={sheet}
                  active={activeSheet === sheet}
                  onClick={() => setActiveSheet(sheet)}
                >
                  {sheet} ({leads.filter((l) => l.sheetName === sheet).length})
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsList>
              <TabsTrigger active={viewMode === 'excel'} onClick={() => setViewMode('excel')}>
                <Table2 className="w-3 h-3" />
                <span>Excel View</span>
              </TabsTrigger>
              <TabsTrigger active={viewMode === 'pipeline'} onClick={() => setViewMode('pipeline')}>
                <LayoutList className="w-3 h-3" />
                <span>Pipeline View</span>
              </TabsTrigger>
              <TabsTrigger active={viewMode === 'kanban'} onClick={() => setViewMode('kanban')}>
                <LayoutGrid className="w-3 h-3" />
                <span>Kanban Board</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Right Actions: Import Excel/CSV + Column Visibility + Clear */}
          <div className="flex items-center gap-2">
            {viewMode === 'excel' && (
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowColumnMenu((prev) => !prev)}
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

            <Button size="sm" onClick={onTriggerUpload}>
              <Upload className="w-3.5 h-3.5" />
              <span>Import Excel / CSV</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={onClearLeads}
              title="Clear all leads"
              aria-label="Clear all leads"
              className="h-7 w-7 hover:text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Search, Location Filter, Signal/Gap Filter, Batch Filter & Channel Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f1f5f9]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <Input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder="Search business, owner, locality, social, or signal..."
              className="pl-8 h-8"
            />
          </div>

          <select
            value={localityFilter}
            onChange={(e) => setLocalityFilter(e.target.value)}
            aria-label="Filter by location"
            className="h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
          >
            <option value="ALL">All Locations ({leads.length})</option>
            {localityOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.value} ({opt.count})
              </option>
            ))}
          </select>

          <select
            value={signalFilter}
            onChange={(e) => setSignalFilter(e.target.value)}
            aria-label="Filter by Egostix signal or gap"
            className="h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
          >
            <option value="ALL">All Signals / Gaps ({signalOptions.length})</option>
            {signalOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.value} ({opt.count})
              </option>
            ))}
          </select>

          {(localityFilter !== 'ALL' || signalFilter !== 'ALL' || globalFilter.trim() !== '') && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setLocalityFilter('ALL');
                setSignalFilter('ALL');
                setGlobalFilter('');
              }}
              className="h-8 text-[11px] text-[#64748b] hover:text-[#0f172a]"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </Button>
          )}

          {importBatches.length > 0 && (
            <select
              value={activeBatch}
              onChange={(e) => setActiveBatch(e.target.value)}
              aria-label="Filter by upload batch"
              className="h-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-[11px] font-medium text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
            >
              <option value="ALL">All Uploads ({importBatches.length})</option>
              {importBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} — {b.count}
                </option>
              ))}
            </select>
          )}

          <TabsList>
            <TabsTrigger
              active={channelFilter === 'ALL'}
              onClick={() => setChannelFilter('ALL')}
            >
              All
            </TabsTrigger>
            <TabsTrigger
              active={channelFilter === 'email_ready'}
              onClick={() => setChannelFilter('email_ready')}
            >
              Email Ready ({leads.filter((l) => Boolean(l.email)).length})
            </TabsTrigger>
            <TabsTrigger
              active={channelFilter === 'social_dm_only'}
              onClick={() => setChannelFilter('social_dm_only')}
            >
              Social / DM ({leads.filter((l) => !l.email).length})
            </TabsTrigger>
          </TabsList>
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
                            ? 'sticky right-0 z-30 bg-[#f8fafc] border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]'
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
                                ? `sticky right-0 z-10 border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)] ${pinnedBg}`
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
