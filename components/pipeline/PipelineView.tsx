'use client';

import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, FileSpreadsheet } from 'lucide-react';
import { useOutbound } from '@/components/OutboundProvider';
import { parseSpreadsheetBuffer, convertNormalizedToLeads } from '@/lib/normalizer';
import PipelineDataTable, { PipelineViewMode } from '@/components/pipeline/PipelineDataTable';
import PipelineKanbanBoard from '@/components/pipeline/PipelineKanbanBoard';
import LeadInspectorPanel from '@/components/pipeline/LeadInspectorPanel';
import LeadProfileSheet from '@/components/pipeline/LeadProfileSheet';
import { CrmStage, Lead } from '@/lib/types';
import { Button } from '@/components/ui/button';

export default function PipelineView() {
  const {
    leads,
    setLeads,
    loadingLeads,
    brandFilter,
    setBrandFilter,
    activeBrand,
    selectedSender,
    customPrefix,
    commitImportedLeads,
    updateLead,
    clearLeads,
    markLeadReplied,
    refreshQuotaStats,
    settings,
  } = useOutbound();

  const [viewMode, setViewMode] = useState<PipelineViewMode>(settings.defaultPipelineView);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activePreviewId, setActivePreviewId] = useState<string>('');
  const [profileLeadId, setProfileLeadId] = useState<string | null>(null);
  const [profileStartEditing, setProfileStartEditing] = useState(false);
  const [touchStage, setTouchStage] = useState<1 | 2 | 3>(1);
  const [dryRun, setDryRun] = useState(settings.defaultDryRun);
  const [autoFollowUp, setAutoFollowUp] = useState(settings.autoFollowUpEnabled);
  const [isSending, setIsSending] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<any>(null);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setViewMode(settings.defaultPipelineView);
    setDryRun(settings.defaultDryRun);
    setAutoFollowUp(settings.autoFollowUpEnabled);
  }, [settings.defaultPipelineView, settings.defaultDryRun, settings.autoFollowUpEnabled]);

  useEffect(() => {
    if (leads.length > 0 && !activePreviewId) {
      setActivePreviewId(leads[0].id);
      setSelectedIds(leads.filter((l) => Boolean(l.email)).map((l) => l.id));
    }
  }, [leads, activePreviewId]);

  const brandScopedLeads = leads.filter(
    (lead) => brandFilter === 'ALL' || lead.brandId === brandFilter
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const { results, sheets, summary } = parseSpreadsheetBuffer(buffer);
      const validResults = results.filter((r) => r.isValid);
      const batchMeta = {
        importBatchId: globalThis.crypto.randomUUID(),
        importFileName: file.name,
        importedAt: new Date().toISOString(),
      };
      const newLeads = convertNormalizedToLeads(validResults, batchMeta);

      if (newLeads.length > 0) {
        await commitImportedLeads(newLeads);
        setSelectedIds(newLeads.filter((l) => Boolean(l.email)).map((l) => l.id));
        setActivePreviewId(newLeads[0].id);
        setImportBanner(
          `Imported ${newLeads.length} leads across ${sheets.length || 1} sheet(s) (${summary.emailReady} Email-Ready, ${summary.socialOnly} Social/DM).`
        );
      } else {
        setImportBanner('No valid lead rows detected in the uploaded spreadsheet.');
      }
    } catch (err) {
      console.error('Excel/CSV import error', err);
      setImportBanner('Error parsing file. Ensure it is a valid .xlsx, .xls, or .csv file.');
    } finally {
      e.target.value = '';
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleSelectAll = (visibleIds: string[], allSelected: boolean) => {
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const activeLead = leads.find((l) => l.id === activePreviewId) || brandScopedLeads[0] || leads[0];
  const profileLead = profileLeadId ? leads.find((l) => l.id === profileLeadId) || null : null;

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
            selectedIds.includes(l.id) && l.email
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

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".csv,.xlsx,.xls"
      onChange={handleFileUpload}
      className="hidden"
    />
  );

  if (leads.length === 0 && !loadingLeads) {
    return (
      <div className="bg-white rounded-xl border-2 border-dashed border-[#cbd5e1] p-10 text-center max-w-lg mx-auto my-8 shadow-xs space-y-3">
        {hiddenFileInput}
        <div className="w-11 h-11 rounded-full bg-blue-50 text-[#2563eb] flex items-center justify-center mx-auto">
          <UploadCloud className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#0f172a]">Import Excel or CSV to Pipeline</h3>
          <p className="text-xs text-[#64748b]">
            Upload your multi-sheet <strong>.XLSX</strong>, <strong>.XLS</strong>, or{' '}
            <strong>.CSV</strong> file directly here to view every sheet in TanStack Table.
          </p>
        </div>
        <div className="pt-1">
          <Button onClick={() => fileInputRef.current?.click()}>
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Upload Excel / CSV</span>
          </Button>
        </div>
      </div>
    );
  }

  const handleCopyPitchAndOpen = async (lead: Lead) => {
    const pitchText =
      lead.pitchAngle?.trim() ||
      lead.recommendedOffer?.trim() ||
      `Hi ${lead.founderName || 'there'}, reaching out regarding ${lead.companyName}.`;

    try {
      await navigator.clipboard.writeText(pitchText);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }

    const socialUrl = lead.socialHandle && /^https?:\/\//i.test(lead.socialHandle) ? lead.socialHandle : '';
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
    <div className="space-y-3">
      {hiddenFileInput}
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

      {importBanner && (
        <div className="bg-blue-50 border border-blue-200 text-blue-900 px-3.5 py-2 rounded-lg text-xs flex items-center justify-between">
          <span>{importBanner}</span>
          <button
            type="button"
            onClick={() => setImportBanner(null)}
            className="text-blue-700 hover:text-blue-950 font-bold"
          >
            ×
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={viewMode === 'excel' || viewMode === 'kanban' ? 'lg:col-span-12' : 'lg:col-span-7'}>
          <PipelineDataTable
            leads={brandScopedLeads}
            loading={loadingLeads}
            viewMode={viewMode}
            setViewMode={setViewMode}
            selectedIds={selectedIds}
            activeLeadId={activeLead?.id}
            onSelectPreview={(id) => {
              setActivePreviewId(id);
            }}
            onDoubleClickLead={(lead) => {
              setActivePreviewId(lead.id);
              setProfileStartEditing(false);
              setProfileLeadId(lead.id);
            }}
            onEditLead={(lead, e) => {
              e.stopPropagation();
              setActivePreviewId(lead.id);
              setProfileStartEditing(true);
              setProfileLeadId(lead.id);
            }}
            onCopyPitchAndOpen={(lead, e) => {
              e.stopPropagation();
              void handleCopyPitchAndOpen(lead);
            }}
            onToggleSelect={toggleSelect}
            onToggleSelectAll={toggleSelectAll}
            onMarkReplied={(lead, e) => {
              e.stopPropagation();
              markLeadReplied(lead);
            }}
            onTriggerUpload={() => fileInputRef.current?.click()}
            onClearLeads={() => {
              clearLeads();
              setSelectedIds([]);
              setActivePreviewId('');
              setImportBanner(null);
            }}
            renderKanban={(filteredLeads) => (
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
                  setActivePreviewId(lead.id);
                  setProfileStartEditing(false);
                  setProfileLeadId(lead.id);
                }}
                onEditLead={(lead, e) => {
                  e.stopPropagation();
                  setActivePreviewId(lead.id);
                  setProfileStartEditing(true);
                  setProfileLeadId(lead.id);
                }}
              />
            )}
          />
        </div>

        {viewMode === 'pipeline' && (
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
        )}
      </div>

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
