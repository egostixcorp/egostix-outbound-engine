'use client';

import React, { useState, useEffect } from 'react';
import {
  Mail,
  Phone,
  Globe,
  MapPin,
  Sparkles,
  Tag,
  FileText,
  Reply,
  ExternalLink,
  Share2,
  Pencil,
  Save,
  X,
  Clock,
  Copy,
  History,
  FileSpreadsheet,
  Compass,
  Star,
} from 'lucide-react';
import { CrmStage, Lead, LeadActivityType } from '@/lib/types';
import { getBrandConfig } from '@/lib/brands';
import { getLeadOriginMeta } from '@/lib/lead-source';
import BrandIcon from '@/components/BrandIcon';
import { CRM_STAGE_COLUMNS, resolveCrmStage } from './PipelineKanbanBoard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

interface LeadProfileSheetProps {
  lead: Lead | null;
  open: boolean;
  initialEditing?: boolean;
  onOpenChange: (open: boolean) => void;
  onMarkReplied: (lead: Lead) => void;
  onSaveLead: (
    id: string,
    updates: Partial<Lead>,
    activity?: { type: LeadActivityType; note?: string }
  ) => Promise<Lead | null>;
  onCopyPitchAndOpen?: (lead: Lead) => Promise<void> | void;
}

export default function LeadProfileSheet({
  lead,
  open,
  initialEditing = false,
  onOpenChange,
  onMarkReplied,
  onSaveLead,
  onCopyPitchAndOpen,
}: LeadProfileSheetProps) {
  const [isEditing, setIsEditing] = useState(initialEditing);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [founderName, setFounderName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('');
  const [website, setWebsite] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [signalGap, setSignalGap] = useState('');
  const [recommendedOffer, setRecommendedOffer] = useState('');
  const [pitchAngle, setPitchAngle] = useState('');
  const [sourceNotes, setSourceNotes] = useState('');

  useEffect(() => {
    setIsEditing(initialEditing);
  }, [initialEditing, lead?.id, open]);

  useEffect(() => {
    if (!lead) return;
    setCompanyName(lead.companyName || '');
    setFounderName(lead.founderName || '');
    setEmail(lead.email || '');
    setPhone(lead.phone || '');
    setLocality(lead.locality || lead.rocName || '');
    setWebsite(lead.website || '');
    setSocialHandle(lead.socialHandle || '');
    setSignalGap(lead.signalGap || '');
    setRecommendedOffer(lead.recommendedOffer || '');
    setPitchAngle(lead.pitchAngle || '');
    setSourceNotes(lead.sourceNotes || '');
  }, [lead]);

  if (!lead) return null;

  const brand = getBrandConfig(lead.brandId);
  const rawEntries = lead.rawRow
    ? Object.entries(lead.rawRow).filter(([, v]) => String(v ?? '').trim() !== '')
    : [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSaveLead(lead.id, {
        companyName: companyName.trim() || lead.companyName,
        founderName: founderName.trim() || lead.founderName,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        locality: locality.trim(),
        website: website.trim(),
        socialHandle: socialHandle.trim(),
        signalGap: signalGap.trim(),
        recommendedOffer: recommendedOffer.trim(),
        pitchAngle: pitchAngle.trim(),
        sourceNotes: sourceNotes.trim(),
      });
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent onClose={() => onOpenChange(false)}>
        <SheetHeader>
          <div className="flex items-center gap-2 flex-wrap pr-6">
            <Badge variant={lead.brandId === 'exelth' ? 'teal' : 'blue'}>
              <BrandIcon brandId={lead.brandId} size={12} />
              <span>{brand.name}</span>
            </Badge>
            {(() => {
              const meta = getLeadOriginMeta(lead);
              const Icon =
                meta.origin === 'excel_csv'
                  ? FileSpreadsheet
                  : meta.origin === 'osm_map'
                  ? Compass
                  : Globe;
              return (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                >
                  <Icon className="w-3 h-3" />
                  {meta.label}
                </span>
              );
            })()}
            <Badge variant={lead.email ? 'emerald' : 'blue'}>
              {lead.email ? 'EMAIL READY' : 'SOCIAL / DM ONLY'}
            </Badge>
            <Badge variant={lead.score >= 75 ? 'amber' : 'secondary'}>ICP {lead.score}</Badge>
            {lead.sheetName && <Badge variant="outline">{lead.sheetName}</Badge>}
          </div>

          <SheetTitle>{lead.companyName}</SheetTitle>
          <SheetDescription>
            {lead.founderName}
            {lead.rawCategory ? ` • ${lead.rawCategory}` : ` • ${lead.industry}`}
            {lead.cin ? ` • ${lead.cin}` : ''}
          </SheetDescription>

          {lead.importedAt && (
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#64748b] pt-0.5">
              <Clock className="w-3 h-3" />
              <span>
                {lead.importFileName || 'Upload'} •{' '}
                {new Date(lead.importedAt).toLocaleString()}
              </span>
            </div>
          )}
        </SheetHeader>

        {isEditing ? (
          <form onSubmit={handleSave} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#334155]">Business Name</label>
                  <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#334155]">Owner / Contact</label>
                  <Input value={founderName} onChange={(e) => setFounderName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#334155]">Email</label>
                  <Input
                    type="email"
                    placeholder="founder@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#334155]">Phone</label>
                  <Input
                    placeholder="+91 98..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#334155]">Locality</label>
                  <Input value={locality} onChange={(e) => setLocality(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#334155]">Website</label>
                  <Input
                    placeholder="https://..."
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#334155]">Social Handle / Page</label>
                <Input value={socialHandle} onChange={(e) => setSocialHandle(e.target.value)} />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#334155]">Egostix Signal / Gap</label>
                <Input
                  placeholder="NO_WEBSITE, NO_ONLINE_BOOKING..."
                  value={signalGap}
                  onChange={(e) => setSignalGap(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#334155]">Recommended Offer (INR)</label>
                <Input value={recommendedOffer} onChange={(e) => setRecommendedOffer(e.target.value)} />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#334155]">Draft Pitch Angle</label>
                <textarea
                  rows={3}
                  value={pitchAngle}
                  onChange={(e) => setPitchAngle(e.target.value)}
                  className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs text-[#0f172a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#334155]">Verification & Source Notes</label>
                <textarea
                  rows={2}
                  value={sourceNotes}
                  onChange={(e) => setSourceNotes(e.target.value)}
                  className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs text-[#0f172a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </Button>
              <Button type="submit" size="sm" disabled={isSaving}>
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="rounded-lg border border-[#e2e8f0] bg-white p-3.5 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Contact & Channels
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                    <span className="font-mono text-[#0f172a]">
                      {lead.email || <span className="text-[#94a3b8] italic">No email provided</span>}
                    </span>
                  </div>

                  {lead.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                      <span className="font-mono text-[#0f172a]">{lead.phone}</span>
                    </div>
                  )}

                  {(lead.locality || lead.rocName) && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                      <span className="text-[#334155]">{lead.locality || lead.rocName}</span>
                    </div>
                  )}

                  {lead.website && (
                    <div className="flex items-center gap-2">
                      <Globe className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                      <a
                        href={lead.website}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[#2563eb] hover:underline inline-flex items-center gap-1 truncate"
                      >
                        <span className="truncate">{lead.website}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  )}

                  {(typeof lead.googleRating === 'number' ||
                    lead.googleMapsUri ||
                    (typeof lead.mapLat === 'number' && typeof lead.mapLng === 'number')) && (
                    <div className="mt-2 pt-2.5 border-t border-[#f1f5f9] space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                        Map &amp; Places Verification
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {typeof lead.googleRating === 'number' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            {lead.googleRating.toFixed(1)}
                            {typeof lead.googleReviewsCount === 'number' && (
                              <span className="text-[#64748b] font-normal">
                                ({lead.googleReviewsCount} reviews)
                              </span>
                            )}
                          </span>
                        )}
                        {typeof lead.mapLat === 'number' && typeof lead.mapLng === 'number' && (
                          <span className="font-mono text-[10px] text-[#64748b]">
                            {lead.mapLat.toFixed(4)}, {lead.mapLng.toFixed(4)}
                          </span>
                        )}
                        {lead.googleMapsUri && (
                          <a
                            href={lead.googleMapsUri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563eb] hover:underline"
                          >
                            Google Maps <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {lead.socialHandle && (
                    <div className="flex items-center gap-2">
                      <Share2 className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                      {/^https?:\/\//i.test(lead.socialHandle) ? (
                        <a
                          href={lead.socialHandle}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[#2563eb] hover:underline inline-flex items-center gap-1 truncate"
                        >
                          <span className="truncate">{lead.socialHandle}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="font-mono text-[#334155] truncate">{lead.socialHandle}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {(lead.signalGap || lead.recommendedOffer || lead.pitchAngle || lead.sourceNotes) && (
                <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    Outreach Intelligence
                  </div>

                  {lead.signalGap && (
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-[#64748b] flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-600" /> Signal / Gap
                      </span>
                      <div className="font-mono text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                        {lead.signalGap}
                      </div>
                    </div>
                  )}

                  {lead.recommendedOffer && (
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-[#64748b] flex items-center gap-1">
                        <Tag className="w-3 h-3 text-[#2563eb]" /> Recommended Offer
                      </span>
                      <div className="text-xs font-medium text-[#0f172a]">{lead.recommendedOffer}</div>
                    </div>
                  )}

                  {lead.pitchAngle && (
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-[#64748b]">Draft Pitch Angle</span>
                      <div className="text-xs text-[#334155] leading-relaxed bg-white p-2.5 rounded border border-[#e2e8f0]">
                        {lead.pitchAngle}
                      </div>
                    </div>
                  )}

                  {lead.sourceNotes && (
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-[#64748b] flex items-center gap-1">
                        <FileText className="w-3 h-3" /> Verification & Source Notes
                      </span>
                      <div className="text-[11px] text-[#475569]">{lead.sourceNotes}</div>
                    </div>
                  )}
                </div>
              )}

              {/* CRM Stage & Outreach Activity Timeline */}
              <div className="rounded-lg border border-[#e2e8f0] bg-white p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] flex items-center gap-1">
                    <History className="w-3 h-3" />
                    <span>CRM Stage & Activity</span>
                  </div>
                  <select
                    aria-label="CRM Stage"
                    value={resolveCrmStage(lead)}
                    onChange={(e) => {
                      const nextStage = e.target.value as CrmStage;
                      void onSaveLead(
                        lead.id,
                        { crmStage: nextStage },
                        {
                          type: 'stage_changed',
                          note: `Stage moved to ${nextStage.replace('_', ' ')}`,
                        }
                      );
                    }}
                    className="h-7 rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 text-[11px] font-semibold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                  >
                    {CRM_STAGE_COLUMNS.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.label}
                      </option>
                    ))}
                    <option value="opted_out">Opted Out</option>
                  </select>
                </div>

                {onCopyPitchAndOpen && (
                  <div className="pt-1 border-t border-[#f1f5f9] flex items-center justify-between gap-2 flex-wrap">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] text-indigo-700 border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50"
                      onClick={async () => {
                        await onCopyPitchAndOpen(lead);
                        setCopiedNotice(true);
                        setTimeout(() => setCopiedNotice(false), 2000);
                      }}
                    >
                      <Copy className="w-3 h-3" />
                      <span>
                        {copiedNotice ? 'Copied Pitch & Logged!' : 'Copy Pitch & Open Profile'}
                      </span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </Button>
                    <span className="text-[10px] text-[#64748b]">
                      Update CRM stage manually after sending
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 pt-1 border-t border-[#f1f5f9]">
                  {!lead.activities || lead.activities.length === 0 ? (
                    <div className="text-[11px] text-[#94a3b8]">
                      No activity logged yet. Send an email, edit fields, or log a DM above.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {lead.activities.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-start justify-between gap-2 text-[11px] bg-[#f8fafc] px-2.5 py-1.5 rounded border border-[#f1f5f9]"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#0f172a] capitalize">
                              {act.type.replace('_', ' ')}
                            </span>
                            {act.note && (
                              <span className="text-[#475569]"> — {act.note}</span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-[#94a3b8] shrink-0">
                            {new Date(act.timestamp).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {rawEntries.length > 0 && (
                <div className="rounded-lg border border-[#e2e8f0] overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#f8fafc] border-b border-[#e2e8f0] text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Spreadsheet Fields ({rawEntries.length})
                  </div>
                  <div className="divide-y divide-[#e2e8f0]">
                    {rawEntries.map(([key, val]) => (
                      <div key={key} className="px-3.5 py-2 grid grid-cols-12 gap-2 text-[11px]">
                        <span className="col-span-4 font-semibold text-[#64748b] truncate" title={key}>
                          {key}
                        </span>
                        <span className="col-span-8 text-[#0f172a] break-words">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between gap-2">
              <div className="text-[11px] font-mono text-[#64748b]">
                Status: <strong className="text-[#0f172a] uppercase">{lead.status}</strong>
              </div>
              <div className="flex items-center gap-2">
                {lead.status === 'sent' && (
                  <Button variant="outline" size="sm" onClick={() => onMarkReplied(lead)}>
                    <Reply className="w-3.5 h-3.5 text-purple-600" />
                    <span>Mark Replied</span>
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </Button>
                <Button size="sm" onClick={() => onOpenChange(false)}>
                  Done
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
