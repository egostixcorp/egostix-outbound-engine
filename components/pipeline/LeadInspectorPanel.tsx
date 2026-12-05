'use client';

import React, { useState } from 'react';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Clock,
} from 'lucide-react';
import { Lead, BrandId } from '@/lib/types';
import { SenderProfile } from '@/lib/senders';
import { generateSequence, formatHtmlEmail } from '@/lib/templates';
import { getBrandConfig, buildCustomFromAddress } from '@/lib/brands';
import BrandIcon from '@/components/BrandIcon';

interface LeadInspectorPanelProps {
  activeLead?: Lead;
  activeBrand: BrandId;
  selectedSender: SenderProfile;
  customPrefix: string;
  touchStage: 1 | 2 | 3;
  setTouchStage: (stage: 1 | 2 | 3) => void;
  dryRun: boolean;
  setDryRun: (val: boolean) => void;
  autoFollowUp: boolean;
  setAutoFollowUp: (val: boolean) => void;
  selectedCount: number;
  isSending: boolean;
  dispatchResult: any;
  onLaunchCampaign: () => void;
}

export default function LeadInspectorPanel({
  activeLead,
  activeBrand,
  selectedSender,
  customPrefix,
  touchStage,
  setTouchStage,
  dryRun,
  setDryRun,
  autoFollowUp,
  setAutoFollowUp,
  selectedCount,
  isSending,
  dispatchResult,
  onLaunchCampaign,
}: LeadInspectorPanelProps) {
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [viewMode, setViewMode] = useState<'text' | 'html'>('text');

  const previewBrandConfig = activeLead
    ? getBrandConfig(activeLead.brandId)
    : getBrandConfig(activeBrand);
  const sequence = activeLead ? generateSequence(activeLead, touchStage, selectedSender.id) : null;
  const previewCustomFrom = activeLead
    ? buildCustomFromAddress(activeLead.brandId, selectedSender.name, customPrefix)
    : buildCustomFromAddress(activeBrand, selectedSender.name, customPrefix);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSubject(true);
    setTimeout(() => setCopiedSubject(false), 2000);
  };

  return (
    <div className="flex flex-col space-y-3">
      {activeLead && sequence && (
        <div className="bg-white rounded-lg border border-[#e2e8f0] p-3.5 shadow-xs space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <BrandIcon brandId={activeLead.brandId} size={16} />
              <span className="font-bold text-[#0f172a] truncate">{previewBrandConfig.name}</span>
            </div>

            <div className="flex items-center bg-[#f1f5f9] p-0.5 rounded border border-[#e2e8f0] text-[10px]">
              {[1, 2, 3].map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setTouchStage(stage as 1 | 2 | 3)}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    touchStage === stage
                      ? 'bg-white text-[#0f172a] shadow-xs font-semibold'
                      : 'text-[#64748b]'
                  }`}
                >
                  T{stage}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#64748b]">To:</span>
              <span className="font-mono font-medium text-[#0f172a] truncate max-w-[260px]">
                {activeLead.founderName}
                {activeLead.email ? ` <${activeLead.email}>` : ' (No Email — Social/DM)'}
              </span>
            </div>
            {(activeLead.phone || activeLead.locality || activeLead.website) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#64748b] font-mono">
                {activeLead.locality && (
                  <span className="bg-slate-100 px-1.5 py-0.5 rounded">{activeLead.locality}</span>
                )}
                {activeLead.phone && (
                  <span className="bg-blue-50 text-blue-800 px-1.5 py-0.5 rounded">{activeLead.phone}</span>
                )}
                {activeLead.website && (
                  <a
                    href={activeLead.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 underline truncate max-w-[160px]"
                  >
                    {activeLead.domain || activeLead.website}
                  </a>
                )}
              </div>
            )}
            {(activeLead.signalGap || activeLead.recommendedOffer) && (
              <div className="p-2 rounded bg-amber-50/70 border border-amber-200/80 text-[10px] space-y-0.5">
                {activeLead.signalGap && (
                  <div className="font-mono font-semibold text-amber-900">{activeLead.signalGap}</div>
                )}
                {activeLead.recommendedOffer && (
                  <div className="text-slate-700">{activeLead.recommendedOffer}</div>
                )}
                {activeLead.pitchAngle && (
                  <div className="text-slate-600 italic">{activeLead.pitchAngle}</div>
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#0f172a] truncate">{sequence.subject}</span>
              <button
                type="button"
                onClick={() => copyToClipboard(sequence.subject)}
                className="text-[#64748b] hover:text-[#0f172a] p-1 rounded hover:bg-[#f1f5f9] shrink-0"
                title="Copy subject"
              >
                {copiedSubject ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] font-mono text-[#64748b] truncate">
              From: {previewCustomFrom.emailOnly}
            </span>
            <div className="flex items-center bg-[#f1f5f9] p-0.5 rounded border border-[#e2e8f0] text-[10px]">
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`px-2 py-0.5 rounded ${
                  viewMode === 'text' ? 'bg-white text-[#0f172a] font-semibold' : 'text-[#64748b]'
                }`}
              >
                Plain
              </button>
              <button
                type="button"
                onClick={() => setViewMode('html')}
                className={`px-2 py-0.5 rounded ${
                  viewMode === 'html' ? 'bg-white text-[#0f172a] font-semibold' : 'text-[#64748b]'
                }`}
              >
                HTML
              </button>
            </div>
          </div>

          <div className="h-[190px] bg-[#f8fafc] p-3 rounded border border-[#e2e8f0] overflow-y-auto">
            {viewMode === 'text' ? (
              <div className="whitespace-pre-wrap font-sans text-xs text-[#334155] leading-relaxed">
                {sequence.body}
              </div>
            ) : (
              <div
                className="text-xs bg-white p-2.5 rounded border border-[#e2e8f0]"
                dangerouslySetInnerHTML={{
                  __html: formatHtmlEmail(sequence.body, activeLead, selectedSender.id),
                }}
              />
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg border border-[#e2e8f0] p-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-[#475569]">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => setDryRun(e.target.checked)}
              className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
            />
            <span>Dry-Run</span>
          </label>

          {touchStage === 1 && (
            <label className="flex items-center gap-1.5 cursor-pointer select-none text-[#334155] font-medium">
              <input
                type="checkbox"
                checked={autoFollowUp}
                onChange={(e) => setAutoFollowUp(e.target.checked)}
                className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
              />
              <Clock className="w-3 h-3 text-[#2563eb]" />
              <span>Auto Follow-Up (+3d/+7d)</span>
            </label>
          )}
        </div>

        {dispatchResult && (
          <div
            className={`p-2.5 rounded text-xs flex items-center gap-2 ${
              dispatchResult.success
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}
          >
            {dispatchResult.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{dispatchResult.success ? dispatchResult.message : dispatchResult.error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onLaunchCampaign}
          disabled={isSending || selectedCount === 0}
          className={`w-full py-2 px-4 rounded-lg font-semibold text-xs flex items-center justify-center space-x-2 transition-colors ${
            isSending || selectedCount === 0
              ? 'bg-[#cbd5e1] text-white cursor-not-allowed'
              : 'bg-[#0f172a] hover:bg-[#1e293b] text-white shadow-xs'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>{isSending ? 'Dispatching...' : `Launch Batch (${selectedCount} Leads)`}</span>
        </button>
      </div>
    </div>
  );
}
