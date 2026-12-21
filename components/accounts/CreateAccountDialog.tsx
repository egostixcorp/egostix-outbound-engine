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
import { Badge } from '@/components/ui/badge';
import BrandIcon from '@/components/BrandIcon';
import { AccountProvider, BrandId } from '@/lib/types';
import {
  AtSign,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Lock,
  Mail,
  Plus,
  Server,
  ShieldCheck,
} from 'lucide-react';

type UiProvider = 'resend' | 'google' | 'microsoft' | 'smtp';

interface CreateAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  verifiedDomains: string[];
  onCreated: () => void;
}

function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? 'text' : 'password'}
        className="h-9 pr-9 text-xs font-mono"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
        aria-label={visible ? 'Hide secret' : 'Show secret'}
      >
        {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

export default function CreateAccountDialog({
  open,
  onOpenChange,
  verifiedDomains,
  onCreated,
}: CreateAccountDialogProps) {
  const [uiProvider, setUiProvider] = useState<UiProvider>('resend');
  const [googleAuthMode, setGoogleAuthMode] = useState<'oauth' | 'app_password'>('oauth');

  const [label, setLabel] = useState('');
  const [prefix, setPrefix] = useState('');
  const [selectedDomain, setSelectedDomain] = useState(
    verifiedDomains[0] || 'outreach.egostix.com'
  );
  const [email, setEmail] = useState('');
  const [brandId, setBrandId] = useState<BrandId>('egostix_media');
  const [dailyLimit, setDailyLimit] = useState('20');

  // Google OAuth / App Password UI fields
  const [googleClientId, setGoogleClientId] = useState('');
  const [googleClientSecret, setGoogleClientSecret] = useState('');
  const [googleRefreshToken, setGoogleRefreshToken] = useState('');
  const [googleAppPassword, setGoogleAppPassword] = useState('');

  // Microsoft Entra / Graph UI fields
  const [msTenantId, setMsTenantId] = useState('common');
  const [msClientId, setMsClientId] = useState('');
  const [msClientSecret, setMsClientSecret] = useState('');
  const [msRefreshToken, setMsRefreshToken] = useState('');

  // Custom SMTP UI fields
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpTls, setSmtpTls] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const domainsList =
    verifiedDomains.length > 0 ? verifiedDomains : ['outreach.egostix.com'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalEmail =
      uiProvider === 'resend'
        ? `${prefix.trim().toLowerCase()}@${selectedDomain || domainsList[0]}`
        : email.trim().toLowerCase();

    if (!label.trim() || !finalEmail || !finalEmail.includes('@') || finalEmail.startsWith('@')) {
      setError('Please enter a valid account label and email/prefix.');
      return;
    }

    const mappedProvider: AccountProvider =
      uiProvider === 'smtp' ? 'resend' : uiProvider;

    setSubmitting(true);
    try {
      const res = await fetch('/api/agent/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim(),
          email: finalEmail,
          provider: mappedProvider,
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
      <DialogContent
        onClose={() => onOpenChange(false)}
        className="max-w-xl p-6 max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-semibold text-[#0f172a]">
            Add Sending Account
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748b]">
            Connect a verified Resend domain, Google Workspace, Microsoft 365, or Custom SMTP inbox.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* 4-Tab Provider Selector */}
          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#64748b]" />
              Email Provider
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'resend', label: 'Resend' },
                  { id: 'google', label: 'Google' },
                  { id: 'microsoft', label: 'Microsoft' },
                  { id: 'smtp', label: 'Custom SMTP' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setUiProvider(p.id)}
                  className={`h-9 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    uiProvider === p.id
                      ? 'border-[#0f172a] bg-[#0f172a] text-white shadow-2xs'
                      : 'border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Brand & Daily Warm-Up Limit */}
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
                    className={`h-9 flex items-center justify-center gap-2 rounded-md border px-2.5 text-xs font-medium transition-colors ${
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
                className="h-9 text-xs"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
              />
            </div>
          </div>

          {/* Account Label */}
          <div className="space-y-1.5">
            <label className="h-4 flex items-center gap-1.5 text-xs font-medium text-[#0f172a]">
              <Mail className="h-3.5 w-3.5 text-[#64748b]" />
              Account Label
            </label>
            <Input
              className="h-9 text-xs"
              placeholder="e.g. Growth — Egostix Outreach"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          {/* Provider-Specific Credential Panels */}
          {uiProvider === 'resend' && (
            <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0f172a] flex items-center gap-1.5">
                  <AtSign className="h-3.5 w-3.5 text-[#2563eb]" />
                  Verified Resend Address
                </span>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                  Uses RESEND_API_KEY
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  className="h-9 text-xs bg-white"
                  placeholder="prefix (e.g. growth)"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                />
                <select
                  value={selectedDomain}
                  onChange={(e) => setSelectedDomain(e.target.value)}
                  className="h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs text-[#0f172a]"
                >
                  {domainsList.map((d) => (
                    <option key={d} value={d}>
                      @{d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {uiProvider === 'google' && (
            <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0f172a] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#2563eb]" />
                  Google Workspace / Gmail Credentials
                </span>
                <div className="inline-flex rounded-md border border-[#e2e8f0] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setGoogleAuthMode('oauth')}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                      googleAuthMode === 'oauth'
                        ? 'bg-[#0f172a] text-white'
                        : 'text-[#64748b]'
                    }`}
                  >
                    OAuth 2.0
                  </button>
                  <button
                    type="button"
                    onClick={() => setGoogleAuthMode('app_password')}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                      googleAuthMode === 'app_password'
                        ? 'bg-[#0f172a] text-white'
                        : 'text-[#64748b]'
                    }`}
                  >
                    App Password
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#334155]">
                  Google Email Address
                </label>
                <Input
                  type="email"
                  className="h-9 text-xs bg-white"
                  placeholder="titas@egostix.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {googleAuthMode === 'oauth' ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#334155]">
                        Google Client ID
                      </label>
                      <Input
                        className="h-9 text-xs font-mono bg-white"
                        placeholder="xxxx.apps.googleusercontent.com"
                        value={googleClientId}
                        onChange={(e) => setGoogleClientId(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#334155]">
                        Google Client Secret
                      </label>
                      <SecretInput
                        value={googleClientSecret}
                        onChange={setGoogleClientSecret}
                        placeholder="GOCSPX-..."
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#334155]">
                      OAuth Refresh Token (Scope: gmail.send)
                    </label>
                    <SecretInput
                      value={googleRefreshToken}
                      onChange={setGoogleRefreshToken}
                      placeholder="1//0g..."
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#334155]">
                      16-Character Google App Password
                    </label>
                    <SecretInput
                      value={googleAppPassword}
                      onChange={setGoogleAppPassword}
                      placeholder="abcd efgh ijkl mnop"
                    />
                  </div>
                  <p className="text-[11px] text-[#64748b] font-mono">
                    SMTP Preset: smtp.gmail.com · Port 465 (SSL/TLS)
                  </p>
                </div>
              )}
            </div>
          )}

          {uiProvider === 'microsoft' && (
            <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0f172a] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#2563eb]" />
                  Microsoft 365 / Graph OAuth 2.0
                </span>
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">
                  Mail.Send
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    Outlook / 365 Email
                  </label>
                  <Input
                    type="email"
                    className="h-9 text-xs bg-white"
                    placeholder="founder@company.onmicrosoft.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    Entra Tenant ID
                  </label>
                  <Input
                    className="h-9 text-xs font-mono bg-white"
                    placeholder="common"
                    value={msTenantId}
                    onChange={(e) => setMsTenantId(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    Application (Client) ID
                  </label>
                  <Input
                    className="h-9 text-xs font-mono bg-white"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={msClientId}
                    onChange={(e) => setMsClientId(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    Client Secret
                  </label>
                  <SecretInput
                    value={msClientSecret}
                    onChange={setMsClientSecret}
                    placeholder="Microsoft Client Secret"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#334155]">
                  OAuth Refresh Token (offline_access)
                </label>
                <SecretInput
                  value={msRefreshToken}
                  onChange={setMsRefreshToken}
                  placeholder="0.AXoA..."
                />
              </div>
            </div>
          )}

          {uiProvider === 'smtp' && (
            <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0f172a] flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5 text-[#2563eb]" />
                  Custom SMTP Server
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smtpTls}
                    onChange={(e) => setSmtpTls(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  SSL / TLS
                </label>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#334155]">
                  From Email Address
                </label>
                <Input
                  type="email"
                  className="h-9 text-xs bg-white"
                  placeholder="outreach@yourdomain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="col-span-2 space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    SMTP Host
                  </label>
                  <Input
                    className="h-9 text-xs font-mono bg-white"
                    placeholder="smtp.zoho.in"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    Port
                  </label>
                  <Input
                    className="h-9 text-xs font-mono bg-white"
                    placeholder="465"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    SMTP Username
                  </label>
                  <Input
                    className="h-9 text-xs font-mono bg-white"
                    placeholder="outreach@yourdomain.com"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#334155]">
                    SMTP Password
                  </label>
                  <SecretInput
                    value={smtpPassword}
                    onChange={setSmtpPassword}
                    placeholder="••••••••••••"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Security / Vault Footer Note */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748b]">
              <Lock className="h-3 w-3 text-emerald-600 shrink-0" />
              Secrets will be stored in Supabase Vault when backend sync is enabled.
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                className="h-9 px-4 text-xs whitespace-nowrap"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 px-4 text-xs whitespace-nowrap"
                disabled={submitting}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                {submitting ? 'Adding...' : 'Add Account'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
