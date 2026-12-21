'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, UserCircle2 } from 'lucide-react';
import { getBrandConfig } from '@/lib/brands';
import { useOutbound } from '@/components/OutboundProvider';
import Sidebar from '@/components/Sidebar';
import BrandIcon from '@/components/BrandIcon';
import AgentStatusBadge from '@/components/AgentStatusBadge';
import { KpiProvider } from '@/components/KpiProvider';
import { ToastProvider } from '@/components/ui/toast';

const ROUTE_TITLES: Record<string, string> = {
  '/overview': 'Overview Analytics',
  '/kpi': 'KPI & Founder Guard',
  '/': 'Direct Mailbox',
  '/mailbox/inbox': 'Direct Mailbox · Inbox',
  '/mailbox/sent': 'Direct Mailbox · Sent',
  '/mailbox/followups': 'Direct Mailbox · Auto Follow-ups',
  '/pipeline': 'Pipeline & Leads',
  '/pipeline/kanban': 'Pipeline Kanban Board',
  '/leads-map': 'Leads Map',
  '/campaigns': 'Email Campaigns',
  '/accounts': 'Sending Accounts & Warm-Up',
  '/normalizer': 'Data Normalizer',
  '/templates': 'Sequence Templates',
  '/analytics': 'Analytics & Quota',
  '/settings': 'Settings & Sync',
  '/login': 'Team Sync Login',
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const {
    activeBrand,
    setActiveBrand,
    selectedSender,
    setSelectedSenderId,
    customPrefix,
    setCustomPrefix,
    sidebarCollapsed,
    toggleSidebarCollapse,
    leads,
    brandFilter,
    setBrandFilter,
    domainInfo,
    sentCount,
    inboxCount,
    userEmail,
    settings,
  } = useOutbound();

  const activeBrandConfig = getBrandConfig(activeBrand);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageTitle = ROUTE_TITLES[pathname] || 'Egostix Outbound';
  const isPipeline = pathname === '/pipeline' || pathname === '/pipeline/kanban';
  const isAuthRoute = pathname === '/login';

  if (isAuthRoute) {
    return (
      <div className="min-h-dvh bg-[#f8fafc] text-[#1e293b] flex items-center justify-center p-4 font-sans">
        {children}
      </div>
    );
  }

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#f8fafc] text-[#1e293b] flex font-sans">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        activeBrand={activeBrand}
        setActiveBrand={setActiveBrand}
        selectedSender={selectedSender}
        setSelectedSenderId={setSelectedSenderId}
        customPrefix={customPrefix}
        setCustomPrefix={setCustomPrefix}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        leadCount={leads.length}
        sentCount={sentCount}
        inboxCount={inboxCount}
        isMockMode={domainInfo ? domainInfo.isMock : true}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-14 border-b border-[#e2e8f0] bg-white/95 backdrop-blur-xs z-30 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center space-x-2 sm:space-x-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-slate-50 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-xs font-bold text-[#0f172a] uppercase tracking-wider truncate">
              {pageTitle}
            </h1>
            <span className="hidden sm:inline-flex font-mono tabular-nums text-[11px] text-[#64748b] bg-[#f1f5f9] px-2 py-0.5 rounded border border-[#e2e8f0] shrink-0">
              {leads.length} Leads
            </span>
          </div>

          {isPipeline && leads.length > 0 && (
            <div className="hidden md:flex items-center bg-[#f1f5f9] p-0.5 rounded-lg border border-[#e2e8f0] text-[11px]">
              <button
                type="button"
                onClick={() => setBrandFilter('ALL')}
                className={`px-2 py-0.5 rounded font-medium transition-colors duration-150 ${
                  brandFilter === 'ALL'
                    ? 'bg-white text-[#0f172a] font-bold shadow-xs'
                    : 'text-[#64748b]'
                }`}
              >
                All ({leads.length})
              </button>
              <button
                type="button"
                onClick={() => setBrandFilter('exelth')}
                className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-colors duration-150 ${
                  brandFilter === 'exelth'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-teal-800 hover:bg-teal-100/60'
                }`}
              >
                <BrandIcon brandId="exelth" size={14} />
                <span>Exelth ({leads.filter((l) => l.brandId === 'exelth').length})</span>
              </button>
              <button
                type="button"
                onClick={() => setBrandFilter('egostix_media')}
                className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-colors duration-150 ${
                  brandFilter === 'egostix_media'
                    ? 'bg-[#0f172a] text-white shadow-xs'
                    : 'text-blue-800 hover:bg-blue-100/60'
                }`}
              >
                <BrandIcon brandId="egostix_media" size={14} />
                <span>Media ({leads.filter((l) => l.brandId === 'egostix_media').length})</span>
              </button>
            </div>
          )}

          <div className="flex items-center space-x-2 text-[11px] shrink-0">
            <div
              className={`hidden sm:flex items-center space-x-1.5 px-2 py-0.5 rounded-full font-mono border ${
                domainInfo?.connected
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  domainInfo?.connected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span>{domainInfo?.connected ? activeBrandConfig.subdomain : 'Mock Mode'}</span>
            </div>

            <div className="bg-[#f8fafc] border border-[#e2e8f0] px-2 py-0.5 rounded font-mono text-[#334155]">
              Quota:{' '}
              <strong className="text-[#0f172a]">
                {sentCount}/{settings.monthlyQuotaLimit >= 1000 ? `${(settings.monthlyQuotaLimit / 1000).toFixed(settings.monthlyQuotaLimit % 1000 === 0 ? 0 : 1)}k` : settings.monthlyQuotaLimit}
              </strong>
            </div>

            {userEmail ? (
              <Link
                href="/settings"
                title={`Signed in as ${userEmail} — Open Settings`}
                aria-label={`Signed in as ${userEmail} — Open Settings`}
                className="relative p-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <UserCircle2 className="w-4 h-4" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
              </Link>
            ) : (
              <Link
                href="/login"
                title="Login for data uploading"
                aria-label="Login for data uploading"
                className="p-1.5 rounded-full border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
              >
                <UserCircle2 className="w-4 h-4" />
              </Link>
            )}

            <AgentStatusBadge />
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 lg:p-5">
          <ToastProvider>
            <KpiProvider>{children}</KpiProvider>
          </ToastProvider>
        </main>
      </div>
    </div>
  );
}
