'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GoogleMapsUsageSummary } from '@/lib/google-maps-usage-store';

interface GoogleUsageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usage: GoogleMapsUsageSummary | null;
  onSaved: (next: GoogleMapsUsageSummary) => void;
}

export default function GoogleUsageDialog({
  open,
  onOpenChange,
  usage,
  onSaved,
}: GoogleUsageDialogProps) {
  const [extPro, setExtPro] = useState('0');
  const [extEnterprise, setExtEnterprise] = useState('0');
  const [extMapLoads, setExtMapLoads] = useState('0');
  const [proCap, setProCap] = useState('5000');
  const [enterpriseCap, setEnterpriseCap] = useState('1000');
  const [mapLoadsCap, setMapLoadsCap] = useState('10000');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!usage) return;
    setExtPro(String(usage.record.extProOffset));
    setExtEnterprise(String(usage.record.extEnterpriseOffset));
    setExtMapLoads(String(usage.record.extMapLoadsOffset));
    setProCap(String(usage.record.proCap));
    setEnterpriseCap(String(usage.record.enterpriseCap));
    setMapLoadsCap(String(usage.record.mapLoadsCap));
  }, [usage, open]);

  const handleSave = async (resetAppCounters = false) => {
    setSaving(true);
    try {
      const res = await fetch('/api/leads-map/usage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_offsets',
          extProOffset: Math.max(0, Number(extPro) || 0),
          extEnterpriseOffset: Math.max(0, Number(extEnterprise) || 0),
          extMapLoadsOffset: Math.max(0, Number(extMapLoads) || 0),
          proCap: Math.max(1, Number(proCap) || 5000),
          enterpriseCap: Math.max(1, Number(enterpriseCap) || 1000),
          mapLoadsCap: Math.max(1, Number(mapLoadsCap) || 10000),
          resetAppCounters,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.usage) {
        onSaved(data.usage);
        onOpenChange(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Shared Google Maps API Ledger</DialogTitle>
          <DialogDescription>
            Track calls made by your other app sharing the same{' '}
            <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> so remaining free caps stay accurate.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3 space-y-2">
            <div className="font-semibold text-[#0f172a]">
              Places Nearby/Text — Enterprise (Phone, Website, Ratings)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#64748b] block mb-1">
                  Other App Calls ({usage?.record.monthKey})
                </label>
                <Input
                  type="number"
                  min={0}
                  value={extEnterprise}
                  onChange={(e) => setExtEnterprise(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#64748b] block mb-1">
                  Monthly Free Cap
                </label>
                <Input
                  type="number"
                  min={1}
                  value={enterpriseCap}
                  onChange={(e) => setEnterpriseCap(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3 space-y-2">
            <div className="font-semibold text-[#0f172a]">
              Places Nearby/Text — Pro (Name, Address, Coordinates)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#64748b] block mb-1">
                  Other App Calls
                </label>
                <Input
                  type="number"
                  min={0}
                  value={extPro}
                  onChange={(e) => setExtPro(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#64748b] block mb-1">
                  Monthly Free Cap
                </label>
                <Input
                  type="number"
                  min={1}
                  value={proCap}
                  onChange={(e) => setProCap(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3 space-y-2">
            <div className="font-semibold text-[#0f172a]">
              Dynamic Map Loads (Google Maps JS UI)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#64748b] block mb-1">
                  Other App Loads
                </label>
                <Input
                  type="number"
                  min={0}
                  value={extMapLoads}
                  onChange={(e) => setExtMapLoads(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#64748b] block mb-1">
                  Monthly Free Cap
                </label>
                <Input
                  type="number"
                  min={1}
                  value={mapLoadsCap}
                  onChange={(e) => setMapLoadsCap(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#f1f5f9]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          >
            Reset App Counters
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="text-xs"
            >
              {saving ? 'Saving...' : 'Save Shared Offsets'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
