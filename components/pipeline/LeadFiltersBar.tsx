'use client';

import React from 'react';
import { Search, Trash2 } from 'lucide-react';

interface LeadFiltersBarProps {
  capitalFilter: string;
  setCapitalFilter: (val: string) => void;
  industryFilter: string;
  setIndustryFilter: (val: string) => void;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  onlyTier1: boolean;
  setOnlyTier1: (val: boolean) => void;
  allFilteredSelected: boolean;
  onSelectAllFiltered: () => void;
  onClearLeads: () => void;
}

export default function LeadFiltersBar({
  capitalFilter,
  setCapitalFilter,
  industryFilter,
  setIndustryFilter,
  searchQuery,
  setSearchQuery,
  onlyTier1,
  setOnlyTier1,
  allFilteredSelected,
  onSelectAllFiltered,
  onClearLeads,
}: LeadFiltersBarProps) {
  return (
    <div className="bg-white p-3 rounded-lg border border-[#e2e8f0] shadow-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[#64748b] font-medium">Cap:</span>
          {['ALL', '<10L', '>=10L'].map((cap) => (
            <button
              key={cap}
              type="button"
              onClick={() => setCapitalFilter(cap)}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                capitalFilter === cap
                  ? 'bg-[#0f172a] text-white font-semibold'
                  : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]'
              }`}
            >
              {cap === 'ALL' ? 'All' : cap === '<10L' ? '<₹10L' : '≥₹10L'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {['ALL', 'Tech/AI', 'SMB/Manufacturing', 'Creator/Web', 'Healthcare/Clinics'].map((ind) => (
            <button
              key={ind}
              type="button"
              onClick={() => setIndustryFilter(ind)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                industryFilter === ind
                  ? 'bg-[#2563eb] text-white font-semibold'
                  : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]'
              }`}
            >
              {ind === 'Healthcare/Clinics'
                ? 'Clinics'
                : ind === 'SMB/Manufacturing'
                ? 'SMB'
                : ind}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#f1f5f9]">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            placeholder="Search company, founder, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-2.5 py-1 text-xs rounded border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563eb] text-[#0f172a]"
          />
        </div>

        <div className="flex items-center gap-2.5 text-[11px]">
          <label className="flex items-center gap-1 cursor-pointer text-[#475569] select-none">
            <input
              type="checkbox"
              checked={onlyTier1}
              onChange={(e) => setOnlyTier1(e.target.checked)}
              className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
            />
            <span>75+ Score</span>
          </label>

          <button
            type="button"
            onClick={onSelectAllFiltered}
            className="text-[#2563eb] hover:text-[#1d4ed8] font-semibold"
          >
            {allFilteredSelected ? 'Deselect All' : 'Select All'}
          </button>

          <button
            type="button"
            onClick={onClearLeads}
            title="Clear all leads"
            aria-label="Clear all leads"
            className="text-[#64748b] hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
