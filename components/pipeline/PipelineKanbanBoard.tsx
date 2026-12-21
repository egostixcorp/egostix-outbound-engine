'use client';

import React, { useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  MessageSquare,
  Pencil,
  Mail,
  Clock,
  GripVertical,
  Star,
} from 'lucide-react';
import { CrmStage, Lead, LeadActivityType } from '@/lib/types';
import { cleanCompanyName } from '@/lib/templates';
import { getLeadOriginMeta } from '@/lib/lead-source';
import BrandIcon from '@/components/BrandIcon';
import { Badge } from '@/components/ui/badge';

export const CRM_STAGE_COLUMNS: {
  id: CrmStage;
  label: string;
  dotClass: string;
  headerBg: string;
}[] = [
  { id: 'new', label: 'New / Ready', dotClass: 'bg-slate-400', headerBg: 'bg-slate-50/80' },
  { id: 'email_sent', label: 'Email Sent', dotClass: 'bg-emerald-500', headerBg: 'bg-emerald-50/70' },
  { id: 'dm_sent', label: 'DM Sent', dotClass: 'bg-sky-500', headerBg: 'bg-sky-50/70' },
  { id: 'replied', label: 'Replied', dotClass: 'bg-purple-500', headerBg: 'bg-purple-50/70' },
  { id: 'won', label: 'Won / Booked', dotClass: 'bg-amber-500', headerBg: 'bg-amber-50/70' },
];

export function resolveCrmStage(lead: Lead): CrmStage {
  if (lead.crmStage) return lead.crmStage;
  if (lead.status === 'replied') return 'replied';
  if (lead.status === 'opted_out') return 'opted_out';
  if (lead.status === 'sent') return 'email_sent';
  return 'new';
}

function formatActivityLabel(type: LeadActivityType): string {
  switch (type) {
    case 'email_sent':
      return 'Email Sent';
    case 'linkedin_dm':
      return 'LinkedIn DM';
    case 'social_dm':
      return 'Social DM';
    case 'pitch_copied':
      return 'Copied Pitch';
    case 'edited':
      return 'Profile Edited';
    case 'replied':
      return 'Replied';
    case 'stage_changed':
      return 'Stage Moved';
    default:
      return type;
  }
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return '';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

interface PipelineKanbanBoardProps {
  leads: Lead[];
  onMoveStage: (lead: Lead, nextStage: CrmStage) => Promise<void> | void;
  onCopyPitchAndOpen: (lead: Lead) => Promise<void> | void;
  onOpenLead: (lead: Lead) => void;
  onEditLead: (lead: Lead, e: React.MouseEvent) => void;
}

export default function PipelineKanbanBoard({
  leads,
  onMoveStage,
  onCopyPitchAndOpen,
  onOpenLead,
  onEditLead,
}: PipelineKanbanBoardProps) {
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<CrmStage | null>(null);

  const grouped = useMemo(() => {
    const map: Record<CrmStage, Lead[]> = {
      new: [],
      email_sent: [],
      dm_sent: [],
      replied: [],
      won: [],
      opted_out: [],
    };
    for (const lead of leads) {
      const stage = resolveCrmStage(lead);
      if (map[stage]) {
        map[stage].push(lead);
      } else {
        map.new.push(lead);
      }
    }
    return map;
  }, [leads]);

  const handleDropOnColumn = async (targetStage: CrmStage) => {
    setDragOverStage(null);
    if (!draggedLeadId) return;
    const lead = leads.find((l) => l.id === draggedLeadId);
    setDraggedLeadId(null);
    if (!lead || resolveCrmStage(lead) === targetStage) return;
    await onMoveStage(lead, targetStage);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
        {CRM_STAGE_COLUMNS.map((col) => {
          const items = grouped[col.id] || [];
          const isDropTarget = dragOverStage === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStage !== col.id) setDragOverStage(col.id);
              }}
              onDragLeave={() => {
                if (dragOverStage === col.id) setDragOverStage(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                void handleDropOnColumn(col.id);
              }}
              className={`rounded-xl border transition-colors min-h-[420px] flex flex-col ${
                isDropTarget
                  ? 'border-[#2563eb] bg-blue-50/40 ring-2 ring-[#2563eb]/20'
                  : 'border-[#e2e8f0] bg-[#f8fafc]'
              }`}
            >
              {/* Column Header */}
              <div
                className={`px-3 py-2.5 rounded-t-xl border-b border-[#e2e8f0] flex items-center justify-between ${col.headerBg}`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${col.dotClass}`} />
                  <span className="text-[11px] font-bold text-[#0f172a] uppercase tracking-wider">
                    {col.label}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-white text-[#475569] border border-[#e2e8f0]">
                  {items.length}
                </span>
              </div>

              {/* Cards */}
              <div className="p-2 space-y-2 flex-1 max-h-[540px] overflow-y-auto">
                {items.length === 0 ? (
                  <div className="h-24 rounded-lg border border-dashed border-[#cbd5e1] flex items-center justify-center text-[11px] text-[#94a3b8] px-3 text-center">
                    Drop lead card here
                  </div>
                ) : (
                  items.map((lead) => {
                    const latestActivity = lead.activities?.[0];
                    const isDragging = draggedLeadId === lead.id;
                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={() => setDraggedLeadId(lead.id)}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStage(null);
                        }}
                        onDoubleClick={() => onOpenLead(lead)}
                        title="Drag to move stage or double-click for full profile"
                        className={`bg-white rounded-lg border border-[#e2e8f0] p-2.5 shadow-xs hover:border-[#94a3b8] transition-all cursor-grab active:cursor-grabbing space-y-2 ${
                          isDragging ? 'opacity-50 scale-[0.98]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3 h-3 text-[#cbd5e1] shrink-0" />
                            <BrandIcon brandId={lead.brandId} size={13} />
                            <button
                              type="button"
                              onClick={() => onOpenLead(lead)}
                              className="text-xs font-semibold text-[#0f172a] hover:text-[#2563eb] truncate text-left"
                            >
                              {cleanCompanyName(lead.companyName)}
                            </button>
                          </div>
                          <Badge
                            variant={lead.score >= 85 ? 'teal' : 'secondary'}
                            className="shrink-0 text-[10px] px-1.5 py-0"
                          >
                            {lead.score}
                          </Badge>
                        </div>

                        <div className="text-[11px] text-[#475569] flex items-center justify-between gap-2">
                          <span className="truncate">{lead.founderName}</span>
                          {lead.locality && (
                            <span className="text-[10px] text-[#94a3b8] truncate">
                              {lead.locality}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1.5 text-[10px]">
                          {lead.email ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 truncate max-w-[65%]">
                              <Mail className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{lead.email}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 truncate max-w-[65%]">
                              <MessageSquare className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{lead.socialHandle || 'Social / DM Only'}</span>
                            </span>
                          )}
                          {(() => {
                            const originMeta = getLeadOriginMeta(lead);
                            return (
                              <span
                                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold shrink-0 ${originMeta.badgeClass}`}
                              >
                                {originMeta.shortLabel}
                                {typeof lead.googleRating === 'number' && (
                                  <span className="inline-flex items-center gap-0.5 ml-0.5 text-amber-700">
                                    <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                                    {lead.googleRating.toFixed(1)}
                                  </span>
                                )}
                              </span>
                            );
                          })()}
                        </div>

                        {lead.signalGap && (
                          <p className="text-[10px] text-[#64748b] line-clamp-2 leading-relaxed">
                            {lead.signalGap}
                          </p>
                        )}

                        {latestActivity && (
                          <div className="flex items-center justify-between text-[10px] text-[#64748b] bg-[#f8fafc] px-2 py-1 rounded border border-[#f1f5f9]">
                            <span className="font-medium text-[#334155] truncate">
                              {formatActivityLabel(latestActivity.type)}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[#94a3b8] shrink-0">
                              <Clock className="w-2.5 h-2.5" />
                              {formatRelativeTime(latestActivity.timestamp)}
                            </span>
                          </div>
                        )}

                        {/* Card Footer Actions */}
                        <div className="pt-1.5 border-t border-[#f1f5f9] flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => onEditLead(lead, e)}
                              title="Edit lead details"
                              aria-label={`Edit ${lead.companyName}`}
                              className="p-1 rounded text-[#64748b] hover:text-[#2563eb] hover:bg-blue-50 transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void onCopyPitchAndOpen(lead);
                              }}
                              title="Copy pitch & open profile"
                              aria-label={`Copy pitch and open profile for ${lead.companyName}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors"
                            >
                              <Copy className="w-2.5 h-2.5" />
                              <span>Copy & Open</span>
                              <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                            </button>
                          </div>

                          <select
                            aria-label={`Move ${lead.companyName} stage`}
                            value={resolveCrmStage(lead)}
                            onChange={(e) => void onMoveStage(lead, e.target.value as CrmStage)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-6 rounded border border-[#e2e8f0] bg-white px-1 text-[10px] font-medium text-[#334155] focus:outline-none focus:ring-1 focus:ring-[#2563eb]"
                          >
                            {CRM_STAGE_COLUMNS.map((stageOpt) => (
                              <option key={stageOpt.id} value={stageOpt.id}>
                                {stageOpt.label}
                              </option>
                            ))}
                            <option value="opted_out">Opted Out</option>
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
