'use client';

import React, { useState, useMemo, useEffect } from 'react';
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
import { BrandId, IndustryCategory, SendingAccount } from '@/lib/types';
import {
  Rocket,
  Save,
  UserCheck,
  FolderKanban,
  Users,
  Tag,
  Sparkles,
  AtSign,
} from 'lucide-react';

interface TemplateFolderOption {
  id: string;
  name: string;
  brandId: BrandId;
  industry?: string;
}

interface LeadSummary {
  id: string;
  brandId: BrandId;
  industry: IndustryCategory;
  email?: string;
  rawCategory?: string;
  sheetName?: string;
  status: string;
}

interface CreateCampaignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeBrand: BrandId;
  folders: TemplateFolderOption[];
  leads: LeadSummary[];
  onCreated: () => void;
}

export default function CreateCampaignDialog({
  open,
  onOpenChange,
  activeBrand,
  folders,
  leads,
  onCreated,
}: CreateCampaignDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brandId, setBrandId] = useState<BrandId>(activeBrand);
  const [senderId, setSenderId] = useState<'titas' | 'arun'>('titas');
  const [accounts, setAccounts] = useState<SendingAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [customPrefix, setCustomPrefix] = useState('');
  const [folderId, setFolderId] = useState('');
  const [clientCategory, setClientCategory] = useState<string>('all');
  const [autoFollowUp, setAutoFollowUp] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setClientCategory('all');
  }, [brandId]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/agent/accounts')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.accounts)) {
          setAccounts(d.accounts);
        }
      })
      .catch(() => {});
  }, [open]);

  const brandAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => a.brandId === brandId && a.isVerified && a.status !== 'paused'
      ),
    [accounts, brandId]
  );

  const selectedAccount = useMemo(
    () => brandAccounts.find((a) => a.id === selectedAccountId) || brandAccounts[0],
    [brandAccounts, selectedAccountId]
  );

  const sendingDomain = brandId === 'exelth' ? 'outreach.exelth.com' : 'outreach.egostix.com';
  const senderEmail =
    selectedAccount?.email || `${customPrefix.trim() || senderId}@${sendingDomain}`;

  const brandFolders = useMemo(() => {
    return folders.filter((f) => f.brandId === brandId);
  }, [folders, brandId]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => {
      if (l.brandId !== brandId) return;
      if (brandId === 'egostix_media' && l.industry === 'Healthcare/Clinics') return;
      const cat = (l.rawCategory || l.sheetName)?.trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort();
  }, [leads, brandId]);

  const { matchingLeadsCount, emailReadyCount, noEmailCount } = useMemo(() => {
    const matched = leads.filter((l) => {
      if (l.brandId !== brandId) return false;
      if (brandId === 'egostix_media' && l.industry === 'Healthcare/Clinics') return false;
      const cat = (l.rawCategory || l.sheetName)?.trim();
      if (clientCategory !== 'all' && cat !== clientCategory) return false;
      return true;
    });
    const emailReady = matched.filter((l) => Boolean(l.email && l.email.includes('@'))).length;
    return {
      matchingLeadsCount: matched.length,
      emailReadyCount: emailReady,
      noEmailCount: matched.length - emailReady,
    };
  }, [leads, brandId, clientCategory]);

  const handleSubmit = async (launchNow: boolean) => {
    setError(null);
    if (!name.trim()) {
      setError('Campaign name is required.');
      return;
    }
    const selectedFolderId = folderId || brandFolders[0]?.id;
    if (!selectedFolderId) {
      setError('Please create a Sequence Template folder for this brand first.');
      return;
    }
    const selectedFolder = brandFolders.find((f) => f.id === selectedFolderId);

    setSubmitting(true);
    try {
      const res = await fetch('/api/agent/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          brand_id: brandId,
          sender_id: selectedAccount?.email.startsWith('arun') ? 'arun' : senderId,
          custom_prefix: selectedAccount
            ? selectedAccount.email.split('@')[0]
            : customPrefix.trim() || undefined,
          folder_id: selectedFolderId,
          folder_name: selectedFolder?.name,
          lead_filter: { clientCategory },
          auto_follow_up: autoFollowUp,
          total_leads: matchingLeadsCount,
          email_ready_leads: emailReadyCount,
          launch_now: launchNow,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to create campaign');
      }
      setName('');
      setDescription('');
      setCustomPrefix('');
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
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-xl p-6">
        <DialogHeader className="mb-5">
          <DialogTitle className="text-lg font-semibold tracking-tight text-[#0f172a]">
            New Email Campaign
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748b]">
            Combine a target lead segment with a 3-touch sequence template.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Campaign Name */}
          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <Sparkles className="h-3.5 w-3.5 text-[#64748b]" />
              Campaign Name
            </label>
            <Input
              className="h-10 text-xs"
              placeholder="e.g. Kolkata Real Estate — Q4 Website Audit"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Brand & Sender */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div className="space-y-1.5">
                <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
                  Brand
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['egostix_media', 'exelth'] as BrandId[]).map((b) => {
                    const active = brandId === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          setBrandId(b);
                          setFolderId('');
                        }}
                        className={`h-10 flex items-center justify-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#0f172a] bg-slate-50 text-[#0f172a] shadow-2xs'
                            : 'border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50'
                        }`}
                      >
                        <BrandIcon brandId={b} className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {b === 'egostix_media' ? 'Egostix' : 'Exelth'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
                  <UserCheck className="h-3.5 w-3.5 text-[#64748b]" />
                  Sending Account
                </label>
                <select
                  value={selectedAccount?.id || ''}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                >
                  {brandAccounts.length === 0 ? (
                    <option value="">Default ({senderId})</option>
                  ) : (
                    brandAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.email} ({acc.warmupScore}% warm)
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[#64748b] pl-0.5">
              <AtSign className="h-3 w-3 text-[#94a3b8]" />
              <span>Sending as</span>
              <span className="font-medium text-[#0f172a]">{senderEmail}</span>
            </div>
          </div>

          {/* Sequence Template Folder */}
          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <FolderKanban className="h-3.5 w-3.5 text-[#64748b]" />
              Sequence Template Folder
            </label>
            <select
              value={folderId || brandFolders[0]?.id || ''}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              {brandFolders.length === 0 ? (
                <option value="">No template folders found for this brand</option>
              ) : (
                brandFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Client Category */}
          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <Tag className="h-3.5 w-3.5 text-[#64748b]" />
              Client Category
            </label>
            <select
              value={clientCategory}
              onChange={(e) => setClientCategory(e.target.value)}
              className="w-full h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="all">All Categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Audience Preview */}
          <div className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-slate-50/80 px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <Users className="h-4 w-4 text-[#475569] shrink-0" />
              <div>
                <p className="text-xs font-medium text-[#0f172a]">
                  Matching Audience: <span className="font-bold">{matchingLeadsCount} leads</span>{' '}
                  <span className="text-[11px] font-normal text-[#475569]">
                    ({emailReadyCount} with email · {noEmailCount} no email)
                  </span>
                </p>
                <p className="text-[11px] text-[#64748b]">
                  Auto follow-up (Day 3 &amp; Day 7) {autoFollowUp ? 'enabled' : 'disabled'}
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#0f172a] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoFollowUp}
                onChange={(e) => setAutoFollowUp(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#0f172a]"
              />
              Auto Follow-up
            </label>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-4 text-xs"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
            >
              <Save className="h-3.5 w-3.5 mr-1.5" />
              Save Draft
            </Button>
            <Button
              type="button"
              className="h-9 px-4 text-xs"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
            >
              <Rocket className="h-3.5 w-3.5 mr-1.5" />
              Save &amp; Launch
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
