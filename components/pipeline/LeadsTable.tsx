'use client';

import React from 'react';
import { Reply } from 'lucide-react';
import { Lead } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { cleanCompanyName } from '@/lib/templates';

interface LeadsTableProps {
  leads: Lead[];
  loading: boolean;
  selectedIds: string[];
  activeLeadId?: string;
  onSelectPreview: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onMarkReplied: (lead: Lead, e: React.MouseEvent) => void;
}

export default function LeadsTable({
  leads,
  loading,
  selectedIds,
  activeLeadId,
  onSelectPreview,
  onToggleSelect,
  onMarkReplied,
}: LeadsTableProps) {
  return (
    <div className="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden shadow-xs">
      <div className="overflow-x-auto max-h-[540px]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] sticky top-0 z-10 font-semibold">
            <tr>
              <th className="py-2 px-2.5 w-8">#</th>
              <th className="py-2 px-2.5">Company & Founder</th>
              <th className="py-2 px-2.5">Brand</th>
              <th className="py-2 px-2.5">Cap</th>
              <th className="py-2 px-2.5 text-center">Score</th>
              <th className="py-2 px-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e2e8f0]">
            {loading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-32" /></td>
                  <td className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-24" /></td>
                  <td className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-40" /></td>
                  <td className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-20" /></td>
                  <td className="py-2.5 px-2.5"><Skeleton className="h-5 w-16 rounded-full" /></td>
                  <td className="py-2.5 px-2.5 text-right"><Skeleton className="h-5 w-16 ml-auto rounded-full" /></td>
                </tr>
              ))
            ) : leads.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-[#94a3b8]">
                  No matching leads found.
                </td>
              </tr>
            ) : (
              leads.map((lead) => {
                const isSelected = selectedIds.includes(lead.id);
                const isActive = activeLeadId === lead.id;
                const isTier1 = lead.score >= 75;
                const isExelth = lead.brandId === 'exelth';

                return (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectPreview(lead.id)}
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? isExelth
                          ? 'bg-teal-50/70 border-l-2 border-l-teal-600'
                          : 'bg-[#eff6ff]/70 border-l-2 border-l-[#2563eb]'
                        : 'hover:bg-[#f8fafc]'
                    }`}
                  >
                    <td
                      className="py-2 px-2.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSelect(lead.id);
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(lead.id)}
                        className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
                      />
                    </td>

                    <td className="py-2 px-2.5">
                      <div className="font-semibold text-[#0f172a] truncate max-w-[190px]">
                        {cleanCompanyName(lead.companyName)}
                      </div>
                      <div className="text-[10px] text-[#64748b] truncate max-w-[190px]">
                        {lead.founderName} •{' '}
                        <span className="font-mono">
                          {lead.email || lead.phone || lead.domain || 'Social / DM'}
                        </span>
                      </div>
                    </td>

                    <td className="py-2 px-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold font-mono border ${
                          isExelth
                            ? 'bg-teal-50 text-teal-800 border-teal-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {isExelth ? 'EXELTH' : 'MEDIA'}
                      </span>
                    </td>

                    <td className="py-2 px-2.5 font-mono text-[10px] font-semibold text-[#0f172a]">
                      {lead.authorizedCapital > 0
                        ? `₹${(lead.authorizedCapital / 100000).toFixed(1)}L`
                        : lead.contactChannel === 'social_dm_only'
                        ? 'Social/DM'
                        : 'Email'}
                    </td>

                    <td className="py-2 px-2.5 text-center">
                      <span
                        className={`font-mono font-bold text-[11px] px-1.5 py-0.5 rounded ${
                          isTier1
                            ? 'bg-[#fef3c7] text-[#92400e] border border-[#fde68a]'
                            : 'bg-[#f1f5f9] text-[#475569]'
                        }`}
                      >
                        {lead.score}
                      </span>
                    </td>

                    <td className="py-2 px-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {lead.status === 'sent' && (
                          <button
                            type="button"
                            onClick={(e) => onMarkReplied(lead, e)}
                            title="Mark replied & stop follow-ups"
                            className="p-1 rounded text-purple-600 hover:bg-purple-50"
                          >
                            <Reply className="w-3 h-3" />
                          </button>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase font-mono border ${
                            lead.status === 'replied'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : lead.status === 'sent'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {lead.status === 'pending' ? 'Ready' : lead.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
