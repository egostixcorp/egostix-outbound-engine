'use client';

import React from 'react';
import Link from 'next/link';
import { FileText, SendHorizontal, Clock, GripVertical, FolderPlus, Inbox } from 'lucide-react';
import { BrandId } from '@/lib/types';
import { SequenceTemplateItem, CampaignFolder } from '@/lib/template-store';

interface MailboxSubRailProps {
  activeTab: 'compose' | 'inbox' | 'sent' | 'followups';
  onSelectTab: (tab: 'compose' | 'inbox' | 'sent' | 'followups') => void;
  inboxCount: number;
  sentCount: number;
  scheduledFollowUpCount: number;
  templateBrandTab: BrandId;
  setTemplateBrandTab: (brand: BrandId) => void;
  selectedMailboxFolder: string;
  setSelectedMailboxFolder: (folderId: string) => void;
  brandFolders: CampaignFolder[];
  curatedTemplates: SequenceTemplateItem[];
  onApplyTemplate: (template: SequenceTemplateItem) => void;
  onDragStartTemplate: (e: React.DragEvent, template: SequenceTemplateItem) => void;
}

export default function MailboxSubRail({
  activeTab,
  onSelectTab,
  inboxCount,
  sentCount,
  scheduledFollowUpCount,
  templateBrandTab,
  setTemplateBrandTab,
  selectedMailboxFolder,
  setSelectedMailboxFolder,
  brandFolders,
  curatedTemplates,
  onApplyTemplate,
  onDragStartTemplate,
}: MailboxSubRailProps) {
  return (
    <div className="lg:col-span-3 space-y-3">
      <div className="bg-white rounded-lg border border-[#e2e8f0] p-1 space-y-0.5 text-xs shadow-xs">
        <button
          type="button"
          onClick={() => onSelectTab('compose')}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md font-medium transition-colors ${
            activeTab === 'compose'
              ? 'bg-[#0f172a] text-white font-semibold'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2">
            <FileText className="w-3.5 h-3.5" />
            <span>Compose</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('inbox')}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md font-medium transition-colors ${
            activeTab === 'inbox'
              ? 'bg-[#0f172a] text-white font-semibold'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2">
            <Inbox className="w-3.5 h-3.5" />
            <span>Inbox / Replies</span>
          </span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
              activeTab === 'inbox' ? 'bg-slate-800 text-slate-200' : 'bg-[#f1f5f9] text-[#64748b]'
            }`}
          >
            {inboxCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('sent')}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md font-medium transition-colors ${
            activeTab === 'sent'
              ? 'bg-[#0f172a] text-white font-semibold'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2">
            <SendHorizontal className="w-3.5 h-3.5" />
            <span>Sent Dispatches</span>
          </span>
          <span
            className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold ${
              activeTab === 'sent' ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {sentCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('followups')}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md font-medium transition-colors ${
            activeTab === 'followups'
              ? 'bg-[#0f172a] text-white font-semibold'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" />
            <span>Auto Follow-Ups</span>
          </span>
          <span
            className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold ${
              activeTab === 'followups'
                ? 'bg-slate-800 text-slate-200'
                : scheduledFollowUpCount > 0
                ? 'bg-blue-50 text-blue-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {scheduledFollowUpCount}
          </span>
        </button>
      </div>

      <div className="bg-white rounded-lg border border-[#e2e8f0] p-2.5 space-y-2 text-xs shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">
            Sequence Templates
          </span>
          <span className="text-[9px] text-[#64748b] font-mono">Click / Drag</span>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-0.5 rounded-md border border-[#e2e8f0] text-[11px]">
          <button
            type="button"
            onClick={() => setTemplateBrandTab('egostix_media')}
            className={`py-1 px-1.5 rounded font-medium transition-all ${
              templateBrandTab === 'egostix_media'
                ? 'bg-white text-[#0f172a] font-bold shadow-xs'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            Egostix Media
          </button>
          <button
            type="button"
            onClick={() => setTemplateBrandTab('exelth')}
            className={`py-1 px-1.5 rounded font-medium transition-all ${
              templateBrandTab === 'exelth'
                ? 'bg-white text-teal-800 font-bold shadow-xs'
                : 'text-[#64748b] hover:text-teal-900'
            }`}
          >
            Exelth
          </button>
        </div>

        <select
          value={selectedMailboxFolder}
          onChange={(e) => setSelectedMailboxFolder(e.target.value)}
          aria-label="Filter template campaign angle"
          className="w-full bg-[#f8fafc] border border-slate-200 rounded px-2 py-1 text-[11px] font-medium text-slate-700 focus:outline-none cursor-pointer"
        >
          <option value="ALL">All Angles ({curatedTemplates.length})</option>
          {brandFolders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
          {curatedTemplates.length === 0 ? (
            <div className="p-3 text-center border border-dashed border-slate-200 rounded-md bg-slate-50/60 space-y-1.5">
              <p className="text-[11px] text-[#64748b]">No campaign angles saved yet.</p>
              <Link
                href="/templates"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563eb] hover:underline"
              >
                <FolderPlus className="w-3 h-3" />
                <span>Create Angle</span>
              </Link>
            </div>
          ) : (
            curatedTemplates.map((tmpl) => {
            const isExelth = tmpl.brandId === 'exelth';
            return (
              <div
                key={tmpl.id}
                draggable
                onDragStart={(e) => onDragStartTemplate(e, tmpl)}
                onClick={() => onApplyTemplate(tmpl)}
                className={`p-2 rounded-md border cursor-grab active:cursor-grabbing hover:shadow-xs transition-all space-y-0.5 group select-none ${
                  isExelth
                    ? 'bg-teal-50/40 border-teal-200/80 hover:bg-teal-50/80'
                    : 'bg-slate-50/60 border-slate-200 hover:bg-blue-50/40 hover:border-blue-200'
                }`}
                title="Click to apply or drag into composer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-[11px] text-[#0f172a] flex items-center gap-1 truncate">
                    <GripVertical className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">
                      T{tmpl.touchStage}:{' '}
                      {(tmpl.name || tmpl.subject || `Touch ${tmpl.touchStage}`).replace(
                        /^(Exelth|Media|WhatsApp|EHR|Web|Tally|AI PoC)\s*(Touch\s*\d*:|:)?\s*/i,
                        ''
                      )}
                    </span>
                  </span>
                  <span
                    className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                      isExelth ? 'bg-teal-100 text-teal-800' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    T{tmpl.touchStage}
                  </span>
                </div>
                <div className="text-[10px] text-[#64748b] truncate pl-4">{tmpl.subject}</div>
              </div>
            );
          })
          )}
        </div>
      </div>
    </div>
  );
}
