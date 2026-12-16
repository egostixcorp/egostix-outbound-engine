'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import BrandIcon from '@/components/BrandIcon';
import { AccountProvider, BrandId } from '@/lib/types';
import { AtSign, Flame, Mail, Plus, ShieldCheck } from 'lucide-react';

interface CreateAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  verifiedDomains: string[];
  onCreated: () => void;
}

export default function CreateAccountDialog({
  open,
  onOpenChange,
  verifiedDomains,
  onCreated,
}: CreateAccountDialogProps) {
  const [label, setLabel] = useState('');
  const [prefix, setPrefix] = useState('');
  const [selectedDomain, setSelectedDomain] = useState(
    verifiedDomains[0] || 'outreach.egostix.com'
  );
  const [email, setEmail] = useState('');
  const [provider, setProvider] = useState<AccountProvider>('resend');
  const [brandId, setBrandId] = useState<BrandId>('egostix_media');
  const [dailyLimit, setDailyLimit] = useState('20');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const domainsList =
    verifiedDomains.length > 0 ? verifiedDomains : ['outreach.egostix.com'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalEmail =
      provider === 'resend'
        ? `${prefix.trim().toLowerCase()}@${selectedDomain || domainsList[0]}`
        : email.trim().toLowerCase();

    if (!label.trim() || !finalEmail || !finalEmail.includes('@') || finalEmail.startsWith('@')) {
      setError('Please enter a valid account label and email/prefix.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/agent/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim(),
          email: finalEmail,
          provider,
          brand_id: brandId,
          daily_limit: Number(dailyLimit) || 20,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to add account');
      }
      setLabel('');
      setPrefix('');
      setEmail('');
      setDailyLimit('20');
      onOpenChange(false);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-lg p-6">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-semibold text-[#0f172a]">
            Add Sending Account
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748b]">
            Create a verified Resend domain inbox or connect Google / Microsoft.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#64748b]" />
              Provider
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'resend', label: 'Resend Domain' },
                  { id: 'google', label: 'Google' },
                  { id: 'microsoft', label: 'Microsoft' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`h-10 rounded-md border px-3 text-xs font-medium transition-colors ${
                    provider === p.id
                      ? 'border-[#0f172a] bg-slate-50 text-[#0f172a]'
                      : 'border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
                Brand
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['egostix_media', 'exelth'] as BrandId[]).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBrandId(b)}
                    className={`h-10 flex items-center justify-center gap-2 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                      brandId === b
                        ? 'border-[#0f172a] bg-slate-50 text-[#0f172a]'
                        : 'border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50'
                    }`}
                  >
                    <BrandIcon brandId={b} className="h-4 w-4 shrink-0" />
                    <span>{b === 'egostix_media' ? 'Egostix' : 'Exelth'}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
                <Flame className="h-3.5 w-3.5 text-[#64748b]" />
                Daily Warm-Up Limit
              </label>
              <Input
                type="number"
                min={5}
                max={500}
                className="h-10 text-xs"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <Mail className="h-3.5 w-3.5 text-[#64748b]" />
              Account Label
            </label>
            <Input
              className="h-10 text-xs"
              placeholder="e.g. Growth — Egostix Outreach"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          {provider === 'resend' ? (
            <div className="space-y-1.5">
              <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
                <AtSign className="h-3.5 w-3.5 text-[#64748b]" />
                Verified Resend Address
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  className="h-10 text-xs"
                  placeholder="prefix (e.g. growth)"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                />
                <select
                  value={selectedDomain}
                  onChange={(e) => setSelectedDomain(e.target.value)}
                  className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs text-[#0f172a]"
                >
                  {domainsList.map((d) => (
                    <option key={d} value={d}>
                      @{d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
                <AtSign className="h-3.5 w-3.5 text-[#64748b]" />
                Sending Email Address
              </label>
              <Input
                type="email"
                className="h-10 text-xs"
                placeholder="e.g. titas@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-4 text-xs"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="h-9 px-4 text-xs" disabled={submitting}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              {submitting ? 'Adding...' : 'Add Account'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
