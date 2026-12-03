'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Inbox, FileSpreadsheet } from 'lucide-react';
import { useOutbound } from '@/components/OutboundProvider';
import LeadFiltersBar from '@/components/pipeline/LeadFiltersBar';
import LeadsTable from '@/components/pipeline/LeadsTable';
import LeadInspectorPanel from '@/components/pipeline/LeadInspectorPanel';

export default function PipelineView() {
  const {
    leads,
    setLeads,
    loadingLeads,
    brandFilter,
    activeBrand,
    selectedSender,
    customPrefix,
    clearLeads,
    markLeadReplied,
    refreshQuotaStats,
  } = useOutbound();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activePreviewId, setActivePreviewId] = useState<string>('');
  const [touchStage, setTouchStage] = useState<1 | 2 | 3>(1);
  const [industryFilter, setIndustryFilter] = useState<string>('ALL');
  const [capitalFilter, setCapitalFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyTier1, setOnlyTier1] = useState(false);
  const [dryRun, setDryRun] = useState(false);
  const [autoFollowUp, setAutoFollowUp] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<any>(null);

  useEffect(() => {
    if (leads.length > 0 && !activePreviewId) {
      setActivePreviewId(leads[0].id);
      setSelectedIds(leads.map((l) => l.id));
    }
  }, [leads, activePreviewId]);

  const filteredLeads = leads.filter((lead) => {
    if (brandFilter !== 'ALL' && lead.brandId !== brandFilter) return false;
    if (industryFilter !== 'ALL' && lead.industry !== industryFilter) return false;
    if (capitalFilter !== 'ALL' && lead.capitalTier !== capitalFilter) return false;
    if (onlyTier1 && lead.score < 75) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !lead.companyName.toLowerCase().includes(q) &&
        !lead.founderName.toLowerCase().includes(q) &&
        !lead.email.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const allFilteredSelected =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.includes(l.id));

  const selectAllFiltered = () => {
    const allFilteredIds = filteredLeads.map((l) => l.id);
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !allFilteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  };

  const activeLead = leads.find((l) => l.id === activePreviewId) || filteredLeads[0] || leads[0];

  const handleLaunchCampaign = async () => {
    if (selectedIds.length === 0) return;
    setIsSending(true);
    setDispatchResult(null);

    try {
      const res = await fetch('/api/campaign/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: selectedIds,
          touchStage,
          dryRun,
          senderId: selectedSender.id,
          customPrefix,
          autoFollowUp: autoFollowUp && touchStage === 1,
        }),
      });

      const data = await res.json();
      setDispatchResult(data);

      if (data.success) {
        setLeads((prev) =>
          prev.map((l) =>
            selectedIds.includes(l.id)
              ? { ...l, status: 'sent', sentAt: new Date().toISOString() }
              : l
          )
        );
        refreshQuotaStats();
      }
    } catch (err: any) {
      setDispatchResult({ error: err.message || 'Network request failed' });
    } finally {
      setIsSending(false);
    }
  };

  if (leads.length === 0 && !loadingLeads) {
    return (
      <div className="bg-white rounded-xl border border-[#e2e8f0] p-10 text-center max-w-lg mx-auto my-8 shadow-xs space-y-3">
        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
          <Inbox className="w-5 h-5 text-slate-600" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#0f172a]">No Outbound Leads Loaded</h3>
          <p className="text-xs text-[#64748b]">
            Import a CSV/XLSX prospect list in Data Normalizer to begin.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/normalizer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0f172a] hover:bg-[#1e293b] text-white rounded-lg text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ingest CSV / XLSX</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 flex flex-col space-y-3">
        <LeadFiltersBar
          capitalFilter={capitalFilter}
          setCapitalFilter={setCapitalFilter}
          industryFilter={industryFilter}
          setIndustryFilter={setIndustryFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onlyTier1={onlyTier1}
          setOnlyTier1={setOnlyTier1}
          allFilteredSelected={allFilteredSelected}
          onSelectAllFiltered={selectAllFiltered}
          onClearLeads={() => {
            clearLeads();
            setSelectedIds([]);
            setActivePreviewId('');
          }}
        />

        <LeadsTable
          leads={filteredLeads}
          loading={loadingLeads}
          selectedIds={selectedIds}
          activeLeadId={activeLead?.id}
          onSelectPreview={setActivePreviewId}
          onToggleSelect={toggleSelect}
          onMarkReplied={(lead, e) => {
            e.stopPropagation();
            markLeadReplied(lead);
          }}
        />
      </div>

      <div className="lg:col-span-5">
        <LeadInspectorPanel
          activeLead={activeLead}
          activeBrand={activeBrand}
          selectedSender={selectedSender}
          customPrefix={customPrefix}
          touchStage={touchStage}
          setTouchStage={setTouchStage}
          dryRun={dryRun}
          setDryRun={setDryRun}
          autoFollowUp={autoFollowUp}
          setAutoFollowUp={setAutoFollowUp}
          selectedCount={selectedIds.length}
          isSending={isSending}
          dispatchResult={dispatchResult}
          onLaunchCampaign={handleLaunchCampaign}
        />
      </div>
    </div>
  );
}
