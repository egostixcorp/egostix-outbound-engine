'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserCircle2 } from 'lucide-react';
import { getBrandConfig } from '@/lib/brands';
import { useOutbound } from '@/components/OutboundProvider';
import Sidebar from '@/components/Sidebar';
import BrandIcon from '@/components/BrandIcon';
import AgentStatusBadge from '@/components/AgentStatusBadge';

const ROUTE_TITLES: Record<string, string> = {
  '/overview': 'Engine Overview & Guide',
  '/': 'Direct Mailbox',
  '/pipeline': 'Pipeline & Leads',
  '/pipeline/kanban': 'Pipeline Kanban Board',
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
  const pageTitle = ROUTE_TITLES[pathname] || 'Egostix Outbound';
  const isPipeline = pathname === '/pipeline' || pathname === '/pipeline/kanban';
  const isAuthRoute = pathname === '/login';

  if (isAuthRoute) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] flex items-center justify-center p-4 font-sans">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] flex font-sans">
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
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-[#e2e8f0] bg-white/95 backdrop-blur-xs sticky top-0 z-30 px-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <h1 className="text-xs font-bold text-[#0f172a] uppercase tracking-wider truncate">
              {pageTitle}
            </h1>
            <span className="font-mono text-[11px] text-[#64748b] bg-[#f1f5f9] px-2 py-0.5 rounded border border-[#e2e8f0] shrink-0">
              {leads.length} Leads
            </span>
          </div>

          {isPipeline && leads.length > 0 && (
            <div className="hidden md:flex items-center bg-[#f1f5f9] p-0.5 rounded-lg border border-[#e2e8f0] text-[11px]">
              <button
                type="button"
                onClick={() => setBrandFilter('ALL')}
                className={`px-2 py-0.5 rounded font-medium transition-all ${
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
                className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-all ${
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
                className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-all ${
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

        <main className="p-4 lg:p-5 flex-1">{children}</main>
      </div>
    </div>
  );
}
