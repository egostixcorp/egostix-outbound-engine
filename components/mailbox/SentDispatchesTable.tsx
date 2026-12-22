'use client';

import React, { useMemo, useState } from 'react';
import {
  SendHorizontal,
  Reply,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
  Search,
  Calendar as CalendarIcon,
  X,
} from 'lucide-react';
import { DirectEmailMessage } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, DateRange } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

function toPlainPreview(body?: string): string {
  if (!body) return '';
  return body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

interface SentDispatchesTableProps {
  sentHistory: DirectEmailMessage[];
  onMarkReplied: (email: string) => void;
  isLoading?: boolean;
}

export default function SentDispatchesTable({
  sentHistory,
  onMarkReplied,
  isLoading = false,
}: SentDispatchesTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'delivered' | 'sent' | 'failed' | 'simulated'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7d' | '30d' | 'custom'>('all');
  const [dateRange, setDateRange] = useState<DateRange>({});
  const [calendarOpen, setCalendarOpen] = useState(false);

  const applyPreset = (preset: 'all' | 'today' | '7d' | '30d') => {
    setDatePreset(preset);
    if (preset === 'all') {
      setDateRange({});
      setCalendarOpen(false);
      return;
    }
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const start = new Date(end);
    if (preset === '7d') start.setDate(start.getDate() - 6);
    if (preset === '30d') start.setDate(start.getDate() - 29);
    setDateRange({ from: start, to: end });
    setCalendarOpen(false);
  };

  const dateLabel = useMemo(() => {
    if (datePreset === 'today') return 'Today';
    if (datePreset === '7d') return 'Last 7 Days';
    if (datePreset === '30d') return 'Last 30 Days';
    if (!dateRange.from) return 'All Dates';
    const fmt = (d: Date) =>
      d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    if (!dateRange.to || dateRange.from.getTime() === dateRange.to.getTime()) {
      return fmt(dateRange.from);
    }
    return `${dateRange.from.toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${dateRange.to.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  }, [datePreset, dateRange]);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const startMs = dateRange.from
      ? new Date(
          dateRange.from.getFullYear(),
          dateRange.from.getMonth(),
          dateRange.from.getDate(),
          0,
          0,
          0,
          0
        ).getTime()
      : null;
    const endDate = dateRange.to || dateRange.from;
    const endMs = endDate
      ? new Date(
          endDate.getFullYear(),
          endDate.getMonth(),
          endDate.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;

    return sentHistory.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (startMs !== null && endMs !== null) {
        const sentMs = new Date(item.sentAt).getTime();
        if (Number.isNaN(sentMs) || sentMs < startMs || sentMs > endMs) return false;
      }
      if (q) {
        const hit =
          item.to.join(', ').toLowerCase().includes(q) ||
          item.subject.toLowerCase().includes(q) ||
          item.from.toLowerCase().includes(q) ||
          (item.body || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [sentHistory, statusFilter, searchQuery, dateRange]);

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden">
      {/* Header + Filter Bar */}
      <div className="px-4 py-3 border-b border-[#e2e8f0] bg-[#f8fafc] space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-bold text-[#0f172a] uppercase tracking-wider">
              Sent Dispatches
            </h3>
            <p className="text-[11px] text-[#64748b]">
              Mark a recipient as replied to automatically cancel pending follow-ups.
            </p>
          </div>
          <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            {filtered.length} / {sentHistory.length} Sent
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recipient, subject, or body..."
              className="w-full h-7 pl-8 pr-2.5 rounded-lg border border-[#e2e8f0] bg-white text-[11px] text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date & Calendar Range Popover */}
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={`h-7 inline-flex items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    dateRange.from
                      ? 'bg-[#0f172a] border-[#0f172a] text-white'
                      : 'bg-white border-[#e2e8f0] text-[#334155] hover:bg-slate-50'
                  }`}
                >
                  <CalendarIcon className="w-3 h-3 shrink-0" />
                  <span className="whitespace-nowrap">{dateLabel}</span>
                  {dateRange.from && (
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label="Clear date filter"
                      onClick={(e) => {
                        e.stopPropagation();
                        applyPreset('all');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          applyPreset('all');
                        }
                      }}
                      className="ml-0.5 rounded-full p-0.5 hover:bg-white/20"
                    >
                      <X className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-auto max-w-[calc(100vw-2rem)] p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-1 pb-2 border-b border-[#f1f5f9]">
                  {(
                    [
                      { id: 'all', label: 'All Dates' },
                      { id: 'today', label: 'Today' },
                      { id: '7d', label: 'Last 7d' },
                      { id: '30d', label: 'Last 30d' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                        datePreset === p.id
                          ? 'bg-[#0f172a] text-white'
                          : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <Calendar
                  mode="range"
                  selected={dateRange}
                  onSelect={(next: DateRange) => {
                    setDatePreset('custom');
                    setDateRange(next || {});
                  }}
                />
              </PopoverContent>
            </Popover>

            <div className="inline-flex items-center gap-1 bg-white p-0.5 rounded-lg border border-[#e2e8f0] text-[10px]">
              {(['all', 'delivered', 'sent', 'failed', 'simulated'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2 py-0.5 rounded font-semibold uppercase cursor-pointer transition-colors ${
                    statusFilter === st
                      ? 'bg-[#0f172a] text-white'
                      : 'text-[#64748b] hover:text-[#0f172a]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-[#f8fafc] text-[#475569] font-semibold border-b border-[#e2e8f0]">
              <tr>
                <th className="py-2.5 px-3">Recipient</th>
                <th className="py-2.5 px-3">Subject &amp; Body</th>
                <th className="py-2.5 px-3 hidden md:table-cell">From</th>
                <th className="py-2.5 px-3 text-right">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="py-3 px-3">
                    <Skeleton className="h-3.5 w-32 mb-1.5" />
                    <Skeleton className="h-2.5 w-20" />
                  </td>
                  <td className="py-3 px-3">
                    <Skeleton className="h-3.5 w-48 mb-1.5" />
                    <Skeleton className="h-3 w-64" />
                  </td>
                  <td className="py-3 px-3 hidden md:table-cell">
                    <Skeleton className="h-3 w-28" />
                  </td>
                  <td className="py-3 px-3 text-right">
                    <Skeleton className="h-6 w-20 ml-auto rounded-full" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center text-slate-400 space-y-2">
          <SendHorizontal className="w-7 h-7 mx-auto text-slate-300" />
          <p className="text-xs">
            {sentHistory.length === 0
              ? 'No direct emails sent yet.'
              : 'No dispatches match your current filter.'}
          </p>
        </div>
      ) : (
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-[#f8fafc] text-[#475569] font-semibold border-b border-[#e2e8f0] shadow-[0_1px_0_0_#e2e8f0]">
              <tr>
                <th className="py-2.5 px-3">Recipient</th>
                <th className="py-2.5 px-3">Subject &amp; Body</th>
                <th className="py-2.5 px-3 hidden md:table-cell">From</th>
                <th className="py-2.5 px-3 text-right">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                  <td className="py-2.5 px-3 max-w-[140px] sm:max-w-[180px]">
                    <div className="font-mono font-semibold text-[#0f172a] truncate">
                      {item.to.join(', ')}
                    </div>
                    <div className="text-[10px] font-mono text-[#94a3b8] mt-0.5">
                      {new Date(item.sentAt).toLocaleString([], {
                        month: 'short',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </td>

                  <td className="py-2.5 px-3 max-w-[160px] sm:max-w-[260px] md:max-w-[340px]">
                    <div className="font-semibold text-[#0f172a] truncate">{item.subject}</div>
                    {item.body ? (
                      <div className="mt-0.5">
                        <div
                          className={`text-[11px] text-[#475569] ${
                            expandedId === item.id
                              ? 'whitespace-pre-wrap bg-[#f8fafc] p-2.5 rounded-lg border border-[#e2e8f0] mt-1 max-h-40 overflow-y-auto leading-relaxed'
                              : 'truncate'
                          }`}
                        >
                          {expandedId === item.id
                            ? item.format === 'html'
                              ? toPlainPreview(item.body)
                              : item.body
                            : toPlainPreview(item.body)}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId((prev) => (prev === item.id ? null : item.id))
                          }
                          className="text-[10px] font-semibold text-[#2563eb] hover:underline mt-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] rounded"
                        >
                          {expandedId === item.id ? 'Hide body' : 'Show body'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-[#94a3b8]">No body preview</span>
                    )}
                  </td>

                  <td className="py-2.5 px-3 text-[11px] text-[#475569] font-mono max-w-[210px] hidden md:table-cell">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          item.brandId === 'exelth'
                            ? 'bg-teal-50 text-teal-800 border border-teal-200'
                            : item.brandId === 'sandbox'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-blue-50 text-blue-800 border border-blue-200'
                        }`}
                      >
                        {item.brandId === 'exelth'
                          ? 'Exelth'
                          : item.brandId === 'sandbox'
                          ? 'Sandbox'
                          : 'Media'}
                      </span>
                      <span className="truncate">{item.from}</span>
                    </div>
                  </td>

                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onMarkReplied(item.to[0])}
                        aria-label={`Mark ${item.to[0] || 'recipient'} as replied`}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 inline-flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                        title="Mark replied & stop scheduled follow-ups"
                      >
                        <Reply className="w-3 h-3" />
                        <span>Mark Replied</span>
                      </button>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-md border font-bold uppercase ${
                          item.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.status === 'failed'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : item.status === 'simulated'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {item.status === 'delivered' ? (
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                        ) : item.status === 'failed' ? (
                          <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                        ) : item.status === 'simulated' ? (
                          <FlaskConical className="w-2.5 h-2.5 text-amber-600" />
                        ) : (
                          <SendHorizontal className="w-2.5 h-2.5 text-blue-600" />
                        )}
                        <span>{item.status}</span>
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
