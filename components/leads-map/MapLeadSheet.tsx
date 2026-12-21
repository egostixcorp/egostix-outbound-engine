'use client';

import React from 'react';
import Link from 'next/link';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import BrandIcon from '@/components/BrandIcon';
import { DiscoveredMapLead } from '@/lib/types';
import {
  Clock,
  Download,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  SendHorizontal,
  Star,
  Tag,
} from 'lucide-react';

interface MapLeadSheetProps {
  lead: DiscoveredMapLead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  importing?: boolean;
  onImportLead: (lead: DiscoveredMapLead) => void;
}

export default function MapLeadSheet({
  lead,
  open,
  onOpenChange,
  importing,
  onImportLead,
}: MapLeadSheetProps) {
  if (!lead) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent onClose={() => onOpenChange(false)} className="p-0">
        <div className="p-6 border-b border-[#f1f5f9] space-y-3">
          <div className="flex items-center gap-2 pr-8">
            <BrandIcon brandId={lead.brandId} size={18} />
            <Badge variant="outline" className="text-[10px]">
              <Tag className="h-3 w-3 mr-1" />
              {lead.rawCategory}
            </Badge>
            {lead.isDuplicate ? (
              <Badge
                variant="outline"
                className="bg-violet-50 text-violet-700 border-violet-200 text-[10px]"
              >
                Already in Pipeline
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
              >
                New Discovered Lead
              </Badge>
            )}
          </div>

          <SheetHeader className="space-y-1 text-left">
            <SheetTitle className="text-lg font-bold text-[#0f172a]">
              {lead.companyName}
            </SheetTitle>
            <SheetDescription className="text-xs text-[#64748b]">
              {lead.industry} · {lead.brandId === 'exelth' ? 'Exelth' : 'Egostix Media'}
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Quality Score */}
          <div className="rounded-xl border border-[#e2e8f0] bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#0f172a]">Lead Completeness Score</span>
              <span className="font-mono font-bold text-sm text-[#0f172a]">
                {lead.score} / 100
              </span>
            </div>
            <Progress value={lead.score} />
          </div>

          {/* Google Maps Verification Signals (hidden on OpenStreetMap leads) */}
          {(lead.source === 'google_maps' ||
            typeof lead.rating === 'number' ||
            lead.googleMapsUri) && (
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1e40af]">
                  Google Maps Verification
                </span>
                {lead.businessStatus && (
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-white text-[#334155] border-blue-200"
                  >
                    {lead.businessStatus}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                {typeof lead.rating === 'number' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {lead.rating.toFixed(1)}
                    {typeof lead.userRatingCount === 'number' && (
                      <span className="text-[#64748b] font-normal">
                        ({lead.userRatingCount} reviews)
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[#64748b]">No rating (Pro SKU)</span>
                )}

                {typeof lead.openNow === 'boolean' && (
                  <Badge
                    variant="outline"
                    className={
                      lead.openNow
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                        : 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]'
                    }
                  >
                    <Clock className="h-3 w-3 mr-1" />
                    {lead.openNow ? 'Open Now' : 'Closed'}
                  </Badge>
                )}
              </div>

              {lead.googleMapsUri && (
                <a
                  href={lead.googleMapsUri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563eb] hover:underline"
                >
                  Open full listing on Google Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          {/* Contact Details */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
              Contact &amp; Location
            </h3>

            <div className="rounded-xl border border-[#e2e8f0] divide-y divide-[#f1f5f9] bg-white">
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="inline-flex items-center gap-2 text-[#64748b]">
                  <Mail className="h-3.5 w-3.5" /> Email
                </span>
                <span className="font-mono text-[#0f172a] truncate">
                  {lead.email || '—'}
                </span>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="inline-flex items-center gap-2 text-[#64748b]">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </span>
                <span className="font-mono text-[#0f172a] truncate">
                  {lead.phone || '—'}
                </span>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="inline-flex items-center gap-2 text-[#64748b]">
                  <Globe className="h-3.5 w-3.5" /> Website
                </span>
                {lead.website ? (
                  <a
                    href={lead.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#2563eb] hover:underline truncate max-w-[230px]"
                  >
                    <span className="truncate">
                      {lead.website.replace(/^https?:\/\//, '')}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-[#94a3b8]">—</span>
                )}
              </div>

              <div className="flex items-start justify-between px-3.5 py-2.5 gap-3">
                <span className="inline-flex items-center gap-2 text-[#64748b] shrink-0">
                  <MapPin className="h-3.5 w-3.5" /> Locality
                </span>
                <span className="text-right text-[#0f172a]">
                  {lead.locality || '—'}
                </span>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                <span className="text-[#64748b]">Coordinates</span>
                <span className="font-mono text-[11px] text-[#475569]">
                  {lead.lat.toFixed(5)}, {lead.lng.toFixed(5)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-end gap-2">
          {lead.email && (
            <Link href={`/?to=${encodeURIComponent(lead.email)}`}>
              <Button variant="outline" size="sm" className="text-xs whitespace-nowrap">
                <SendHorizontal className="h-3.5 w-3.5 mr-1.5" />
                Direct Mailbox
              </Button>
            </Link>
          )}
          <Button
            size="sm"
            disabled={lead.isDuplicate || importing}
            onClick={() => onImportLead(lead)}
            className="text-xs whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 mr-1.5" />
            {lead.isDuplicate
              ? 'Already in Pipeline'
              : importing
              ? 'Importing...'
              : 'Import to Pipeline'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
