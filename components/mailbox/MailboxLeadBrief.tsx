'use client';

import React, { useState, useEffect } from 'react';
import {
  Mail,
  Phone,
  Globe,
  MapPin,
  Sparkles,
  Tag,
  Copy,
  ExternalLink,
  Pencil,
  Save,
  X,
  Plus,
  UserCheck,
} from 'lucide-react';
import { CrmStage, Lead, LeadActivityType } from '@/lib/types';
import { getBrandConfig } from '@/lib/brands';
import BrandIcon from '@/components/BrandIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CRM_STAGE_COLUMNS, resolveCrmStage } from '@/components/pipeline/PipelineKanbanBoard';

interface MailboxLeadBriefProps {
  lead: Lead | null;
  onAddRecipient: (lead: Lead) => void;
  onInsertPitch: (lead: Lead) => void;
  onSaveLead: (
    id: string,
    updates: Partial<Lead>,
    activity?: { type: LeadActivityType; note?: string }
  ) => Promise<Lead | null>;
}

export default function MailboxLeadBrief({
  lead,
  onAddRecipient,
  onInsertPitch,
  onSaveLead,
}: MailboxLeadBriefProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('');
  const [website, setWebsite] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [signalGap, setSignalGap] = useState('');
  const [pitchAngle, setPitchAngle] = useState('');

  useEffect(() => {
    if (!lead) return;
    setEmail(lead.email || '');
    setPhone(lead.phone || '');
    setLocality(lead.locality || '');
    setWebsite(lead.website || '');
    setSocialHandle(lead.socialHandle || '');
    setSignalGap(lead.signalGap || '');
    setPitchAngle(lead.pitchAngle || '');
    setIsEditing(false);
  }, [lead]);

  if (!lead) {
    return (
      <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-5 text-center space-y-2">
        <div className="w-9 h-9 rounded-full bg-blue-50 text-[#2563eb] flex items-center justify-center mx-auto">
          <UserCheck className="w-4 h-4" />
        </div>
        <div className="text-xs font-semibold text-[#0f172a]">No Lead Selected</div>
        <p className="text-[11px] text-[#64748b] leading-relaxed">
          Click <strong>+ Pick Lead</strong> in the composer and choose a lead (or click its{' '}
          <strong>Open</strong> icon) to view their full brief here while writing your email.
        </p>
      </div>
    );
  }

  const brand = getBrandConfig(lead.brandId);
  const rawEntries = lead.rawRow
    ? Object.entries(lead.rawRow).filter(([, val]) => String(val ?? '').trim() !== '')
    : [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSaveLead(lead.id, {
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        locality: locality.trim(),
        website: website.trim(),
        socialHandle: socialHandle.trim(),
        signalGap: signalGap.trim(),
        pitchAngle: pitchAngle.trim(),
      });
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden flex flex-col max-h-[540px]">
      {/* Compact Header */}
      <div className="p-3 border-b border-[#e2e8f0] bg-[#f8fafc] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <Badge variant={lead.brandId === 'exelth' ? 'teal' : 'blue'}>
              <BrandIcon brandId={lead.brandId} size={11} />
              <span>{brand.name}</span>
            </Badge>
            <Badge variant={lead.email ? 'emerald' : 'secondary'}>
              {lead.email ? 'EMAIL READY' : 'SOCIAL / DM'}
            </Badge>
            <Badge variant={lead.score >= 75 ? 'amber' : 'secondary'}>ICP {lead.score}</Badge>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                title="Edit lead fields"
                aria-label="Edit lead fields"
                className="p-1 rounded text-[#64748b] hover:text-[#2563eb] hover:bg-blue-50 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-[#0f172a] truncate">{lead.companyName}</h3>
            <p className="text-[11px] text-[#64748b] truncate">
              {lead.founderName}
              {lead.rawCategory ? ` • ${lead.rawCategory}` : ` • ${lead.industry}`}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onAddRecipient(lead)}
            className="h-6 px-2 text-[10px] shrink-0"
          >
            <Plus className="w-3 h-3 text-[#2563eb]" />
            <span>Use in To:</span>
          </Button>
        </div>
      </div>

      {/* Body */}
      {isEditing ? (
        <form onSubmit={handleSave} className="p-3 overflow-y-auto space-y-2.5 text-xs">
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-[#334155]">Email</label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} className="h-7 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-[#334155]">Phone</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-7 text-xs" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-[#334155]">Locality</label>
              <Input value={locality} onChange={(e) => setLocality(e.target.value)} className="h-7 text-xs" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-[#334155]">Website</label>
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} className="h-7 text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-[#334155]">Social Handle / URL</label>
            <Input value={socialHandle} onChange={(e) => setSocialHandle(e.target.value)} className="h-7 text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-[#334155]">Signal / Gap</label>
            <Input value={signalGap} onChange={(e) => setSignalGap(e.target.value)} className="h-7 text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-[#334155]">Draft Pitch Angle</label>
            <textarea
              rows={3}
              value={pitchAngle}
              onChange={(e) => setPitchAngle(e.target.value)}
              className="w-full rounded-lg border border-[#e2e8f0] p-2 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)} className="h-7 text-[11px]">
              <X className="w-3 h-3" />
              <span>Cancel</span>
            </Button>
            <Button type="submit" size="sm" disabled={isSaving} className="h-7 text-[11px]">
              <Save className="w-3 h-3" />
              <span>{isSaving ? 'Saving...' : 'Save'}</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="p-3 overflow-y-auto space-y-3 text-xs">
          {/* Contact Quick Info */}
          <div className="space-y-1.5 text-[11px] bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[#0f172a] truncate">
              <Mail className="w-3 h-3 text-[#64748b] shrink-0" />
              <span className="truncate">{lead.email || 'No email recorded'}</span>
            </div>
            {lead.phone && (
              <div className="flex items-center gap-1.5 font-mono text-[#334155] truncate">
                <Phone className="w-3 h-3 text-[#64748b] shrink-0" />
                <span className="truncate">{lead.phone}</span>
              </div>
            )}
            {(lead.locality || lead.rocName) && (
              <div className="flex items-center gap-1.5 text-[#334155] truncate">
                <MapPin className="w-3 h-3 text-[#64748b] shrink-0" />
                <span className="truncate">{lead.locality || lead.rocName}</span>
              </div>
            )}
            {lead.website && (
              <a
                href={lead.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 font-mono text-[#2563eb] hover:underline truncate"
              >
                <Globe className="w-3 h-3 shrink-0" />
                <span className="truncate">{lead.website.replace(/^https?:\/\/(www\.)?/i, '')}</span>
                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              </a>
            )}
            {lead.socialHandle && (
              <div className="flex items-center gap-1.5 font-mono text-[#475569] truncate">
                <ExternalLink className="w-3 h-3 text-[#64748b] shrink-0" />
                <span className="truncate">{lead.socialHandle}</span>
              </div>
            )}
          </div>

          {/* Outreach Intelligence */}
          {(lead.signalGap || lead.recommendedOffer || lead.pitchAngle) && (
            <div className="space-y-2 rounded-lg border border-[#e2e8f0] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Outreach Intelligence
                </span>
                {lead.pitchAngle && (
                  <button
                    type="button"
                    onClick={() => onInsertPitch(lead)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-semibold transition-colors"
                  >
                    <Copy className="w-2.5 h-2.5" />
                    <span>Insert Pitch</span>
                  </button>
                )}
              </div>

              {lead.signalGap && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
                  <span className="font-mono text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded truncate">
                    {lead.signalGap}
                  </span>
                </div>
              )}

              {lead.recommendedOffer && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#0f172a]">
                  <Tag className="w-3 h-3 text-[#2563eb] shrink-0" />
                  <span>{lead.recommendedOffer}</span>
                </div>
              )}

              {lead.pitchAngle && (
                <div className="text-[11px] text-[#334155] bg-[#f8fafc] p-2 rounded border border-[#f1f5f9] leading-relaxed">
                  {lead.pitchAngle}
                </div>
              )}
            </div>
          )}

          {/* CRM Stage Quick Switch */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              CRM Stage
            </span>
            <select
              aria-label="CRM Stage"
              value={resolveCrmStage(lead)}
              onChange={(e) => {
                const nextStage = e.target.value as CrmStage;
                void onSaveLead(
                  lead.id,
                  { crmStage: nextStage },
                  { type: 'stage_changed', note: `Stage moved to ${nextStage.replace('_', ' ')}` }
                );
              }}
              className="h-6 rounded border border-[#e2e8f0] bg-white px-1.5 text-[11px] font-semibold text-[#0f172a]"
            >
              {CRM_STAGE_COLUMNS.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.label}
                </option>
              ))}
              <option value="opted_out">Opted Out</option>
            </select>
          </div>

          {/* All Spreadsheet Fields */}
          {rawEntries.length > 0 && (
            <div className="rounded-lg border border-[#e2e8f0] overflow-hidden">
              <div className="px-2.5 py-1.5 bg-[#f8fafc] border-b border-[#e2e8f0] text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Spreadsheet Fields ({rawEntries.length})
              </div>
              <div className="divide-y divide-[#f1f5f9]">
                {rawEntries.map(([key, val]) => (
                  <div key={key} className="px-2.5 py-1.5 grid grid-cols-12 gap-1.5 text-[10px]">
                    <span className="col-span-5 font-semibold text-[#64748b] truncate" title={key}>
                      {key}
                    </span>
                    <span className="col-span-7 text-[#0f172a] break-words">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
