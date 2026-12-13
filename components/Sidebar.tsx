'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Users,
  Mail,
  BarChart3,
  UserCheck,
  SendHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  AtSign,
  Settings,
  Compass,
  LayoutGrid,
  Megaphone,
} from 'lucide-react';
import { BrandId } from '@/lib/types';
import { SenderProfile } from '@/lib/senders';
import { getBrandConfig, sanitizeEmailPrefix } from '@/lib/brands';
import BrandIcon from '@/components/BrandIcon';

interface SidebarProps {
  activeBrand: BrandId;
  setActiveBrand: (brand: BrandId) => void;
  selectedSender: SenderProfile;
  setSelectedSenderId: (id: 'arun' | 'titas') => void;
  customPrefix: string;
  setCustomPrefix: (prefix: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  leadCount: number;
  sentCount: number;
  inboxCount?: number;
  isMockMode?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const PRESET_PREFIXES = ['titas', 'arun', 'hello', 'growth'];

export default function Sidebar({
  activeBrand,
  setActiveBrand,
  selectedSender,
  setSelectedSenderId,
  customPrefix,
  setCustomPrefix,
  isCollapsed,
  onToggleCollapse,
  leadCount,
  sentCount,
  inboxCount = 0,
  isMockMode = true,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname() || '/';
  const brandConfig = getBrandConfig(activeBrand);
  const effectivePrefix = sanitizeEmailPrefix(customPrefix, selectedSender.id);

  // Ordered per user workflow: Overview -> Direct Mailbox -> Pipeline (+ Kanban) -> Templates -> Analytics -> Settings
  const navItems: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    isSubItem?: boolean;
  }[] = [
      {
        href: '/overview',
        label: 'Overview & Guide',
        icon: Compass,
      },
      {
        href: '/',
        label: 'Direct Mailbox',
        icon: SendHorizontal,
        badge: 'LIVE',
      },
      {
        href: '/mailbox/inbox',
        label: 'Inbox',
        icon: Mail,
        badge: String(inboxCount),
        isSubItem: true,
      },
      {
        href: '/mailbox/sent',
        label: 'Sent',
        icon: SendHorizontal,
        badge: String(sentCount),
        isSubItem: true,
      },
      {
        href: '/mailbox/followups',
        label: 'Auto Follow-ups',
        icon: AtSign,
        isSubItem: true,
      },
      {
        href: '/pipeline',
        label: 'Pipeline & Leads',
        icon: Users,
        badge: String(leadCount),
      },
      {
        href: '/pipeline/kanban',
        label: 'Kanban Board',
        icon: LayoutGrid,
        isSubItem: true,
      },
      {
        href: '/campaigns',
        label: 'Campaigns',
        icon: Megaphone,
      },
      {
        href: '/templates',
        label: 'Sequence Templates',
        icon: Mail,
      },
      {
        href: '/analytics',
        label: 'Analytics & Quota',
        icon: BarChart3,
        badge: `${sentCount}/3k`,
      },
      {
        href: '/settings',
        label: 'Settings',
        icon: Settings,
      },
    ];

  return (
    <aside
      className={`${isCollapsed ? 'w-60 md:w-16' : 'w-60'
        } ${mobileOpen ? 'fixed inset-y-0 left-0 z-50 flex h-dvh' : 'hidden md:flex md:h-full'} bg-white border-r border-[#e2e8f0] flex-col shrink-0 select-none`}
    >
      {/* Top Brand Header + Collapse Toggle */}
      <div
        className={`h-14 border-b overflow-hidden border-[#e2e8f0] flex items-center shrink-0 ${isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
          }`}
      >
        {!isCollapsed && (
          <Link
            href="/overview"
            onClick={() => onCloseMobile?.()}
            className="flex overflow-hidden items-center space-x-2.5 min-w-0"
          >
            <Image
              src="/images/egostix-gtm-logo.png"
              alt="Egostix Outbound Engine"
              width={150}
              height={120}
              className="h-16  w-auto object-contain shrink-0"
              priority
            />
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#475569] leading-tight border-l border-[#e2e8f0] pl-2">
              Outbound
              <br />
              Engineer{'>'}
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar with labels' : 'Collapse sidebar to icons only'}
          title={isCollapsed ? 'Expand sidebar (Icon + Label)' : 'Collapse sidebar (Icon only)'}
          className="p-1.5 rounded-md text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation Workspace Links */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <nav className={`${isCollapsed ? 'p-2' : 'p-2.5'} space-y-1`} aria-label="Main workspaces">
          {!isCollapsed && (
            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
              Workspaces
            </div>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onCloseMobile?.()}
                title={isCollapsed ? item.label : undefined}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center ${isCollapsed
                  ? 'justify-center px-0 py-2.5'
                  : item.isSubItem
                    ? 'justify-between pl-7 pr-2.5 py-1.5'
                    : 'justify-between px-2.5 py-2'
                  } rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${isActive
                    ? 'bg-[#0f172a] text-white shadow-xs font-semibold'
                    : 'text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]'
                  }`}
              >
                <div className={`flex items-center ${isCollapsed ? '' : 'space-x-2.5 min-w-0'}`}>
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#64748b]'}`} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!isCollapsed && item.badge && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold shrink-0 ${isActive
                      ? 'bg-slate-800 text-slate-200'
                      : 'bg-[#f1f5f9] text-[#64748b]'
                      }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Docked Bottom Section: Compact Brand Switcher, Sender Profile & Custom @ Prefix */}
      <div className="mt-auto border-t border-[#e2e8f0] bg-[#fafafa] shrink-0">
        {isCollapsed ? (
          /* Icon-only compact bottom controls */
          <div className="p-2 space-y-2 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setActiveBrand(activeBrand === 'exelth' ? 'egostix_media' : 'exelth')}
              title={`Active Brand: ${brandConfig.name} (${brandConfig.subdomain}) — Click to switch`}
              aria-label={`Switch active brand (currently ${brandConfig.name})`}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${activeBrand === 'exelth'
                ? 'bg-teal-50 border-teal-300 text-teal-700'
                : 'bg-blue-50 border-blue-300 text-blue-700'
                }`}
            >
              <BrandIcon brandId={activeBrand} size={20} />
            </button>

            <button
              type="button"
              onClick={() => setSelectedSenderId(selectedSender.id === 'arun' ? 'titas' : 'arun')}
              title={`Sender: ${selectedSender.name} (${effectivePrefix}@${brandConfig.subdomain}) — Click to switch`}
              aria-label={`Switch sender profile (currently ${selectedSender.name})`}
              className="w-9 h-9 rounded-lg bg-[#0f172a] text-white font-mono font-bold text-[11px] flex items-center justify-center hover:bg-[#1e293b] transition-colors"
            >
              {selectedSender.avatarInitials}
            </button>
          </div>
        ) : (
          /* Expanded compact switchers */
          <>
            {/* Active Routing: Company Switcher */}
            <div className="p-2.5 border-b border-[#e2e8f0] space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">
                  Active Routing
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold ${isMockMode
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                    }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${isMockMode ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                  />
                  {isMockMode ? 'Mock' : 'Live'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-0.5 rounded-lg border border-[#e2e8f0]">
                <button
                  type="button"
                  onClick={() => setActiveBrand('exelth')}
                  className={`py-1 px-2 rounded text-[11px] font-medium flex items-center justify-center gap-1 transition-colors duration-150 ${activeBrand === 'exelth'
                    ? 'bg-teal-700 text-white font-semibold shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                    }`}
                >
                  <BrandIcon brandId="exelth" size={14} />
                  <span>Exelth</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBrand('egostix_media')}
                  className={`py-1 px-2 rounded text-[11px] font-medium flex items-center justify-center gap-1 transition-colors duration-150 ${activeBrand === 'egostix_media'
                    ? 'bg-[#0f172a] text-white font-semibold shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                    }`}
                >
                  <BrandIcon brandId="egostix_media" size={14} />
                  <span>Egostix</span>
                </button>
              </div>
            </div>

            {/* Sender Profile + Editable @ Prefix */}
            <div className="p-2.5 bg-white space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-[#2563eb]" /> Sender Profile
                </span>
                <span className="text-[10px] font-mono text-[#2563eb] font-semibold">
                  {selectedSender.name}
                </span>
              </div>

              {/* Arun Roy / Titas Toggle */}
              <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-0.5 rounded-lg border border-[#e2e8f0]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSenderId('arun');
                    if (customPrefix === 'titas') setCustomPrefix('arun');
                  }}
                  className={`py-1 px-2 rounded text-[11px] font-medium transition-colors duration-150 ${selectedSender.id === 'arun'
                    ? 'bg-white text-[#0f172a] font-bold shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                    }`}
                >
                  Arun Roy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSenderId('titas');
                    if (customPrefix === 'arun') setCustomPrefix('titas');
                  }}
                  className={`py-1 px-2 rounded text-[11px] font-medium transition-colors duration-150 ${selectedSender.id === 'titas'
                    ? 'bg-white text-[#0f172a] font-bold shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                    }`}
                >
                  Titas
                </button>
              </div>

              {/* Editable @ Prefix + Fixed Outreach Domain */}
              <div className="space-y-1">
                <div className="flex items-center border border-[#cbd5e1] rounded-md bg-[#f8fafc] focus-within:border-[#2563eb] focus-within:bg-white transition-colors overflow-hidden">
                  <input
                    type="text"
                    value={customPrefix}
                    onChange={(e) => setCustomPrefix(e.target.value.replace(/[@\s]/g, '').toLowerCase())}
                    placeholder={selectedSender.id}
                    aria-label="Custom email prefix"
                    className="w-[78px] min-w-0 px-2 py-1 text-[11px] font-mono font-semibold text-[#0f172a] bg-transparent focus:outline-none"
                  />
                  <span className="text-[10px] font-mono text-[#64748b] pr-2 truncate flex items-center gap-0.5 select-all">
                    <AtSign className="w-2.5 h-2.5 shrink-0 text-[#94a3b8]" />
                    {brandConfig.subdomain}
                  </span>
                </div>

                {/* Quick Prefix Chips */}
                <div className="flex items-center gap-1 flex-wrap">
                  {PRESET_PREFIXES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCustomPrefix(p)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono transition-colors ${effectivePrefix === p
                        ? 'bg-[#0f172a] text-white font-semibold'
                        : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a]'
                        }`}
                    >
                      {p}@
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
