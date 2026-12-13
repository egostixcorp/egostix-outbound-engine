'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { Activity, RefreshCw } from 'lucide-react';
import type { AgentSessionStatus } from '@/lib/agent-tracker';

export default function AgentStatusBadge() {
  const [status, setStatus] = useState<AgentSessionStatus>({
    id: 'antigravity',
    label: 'Antigravity',
    iconPath: '/images/agents/antigravity.png',
    source: 'none',
    detectionMethod: 'fallback',
    lastEndpoint: 'Idle',
    lastSeenAt: '',
    isActive: false,
    recentTraces: [],
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLocalhost, setIsLocalhost] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = window.location.hostname;
    setIsLocalhost(host === 'localhost' || host === '127.0.0.1');
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const webdriverParam =
        typeof navigator !== 'undefined' && navigator.webdriver ? '?webdriver=1' : '';
      const res = await fetch(`/api/system/agent-status${webdriverParam}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.id) {
        setStatus(data);
      }
    } catch {}
  }, []);

  useEffect(() => {
    void fetchStatus();
    const interval = setInterval(() => void fetchStatus(), 10000);
    const onFocus = () => void fetchStatus();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchStatus]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  if (!isLocalhost && !status.isActive) {
    return null;
  }

  const tooltipText = status.isActive
    ? `Active Agent: ${status.label} (${status.lastEndpoint})`
    : `Coding Agent: ${status.label} (Idle)`;

  return (
    <div ref={containerRef} className="relative flex items-center">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        title={tooltipText}
        aria-label={tooltipText}
        className={`relative p-1 rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${
          status.isActive
            ? 'border-emerald-300 bg-emerald-50/70 shadow-xs'
            : 'border-[#e2e8f0] bg-white hover:bg-[#f8fafc]'
        }`}
      >
        <Image
          src={status.iconPath}
          alt={status.label}
          width={20}
          height={20}
          className={`w-5 h-5 rounded-full object-cover ${
            status.isActive ? 'animate-agent-wiggle motion-reduce:animate-none' : ''
          }`}
        />
        {status.isActive && (
          <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-1 ring-white" />
          </span>
        )}
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-[#e2e8f0] rounded-xl shadow-lg z-40 p-3 space-y-2.5">
          <div className="pb-2 border-b border-[#f1f5f9] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] flex items-center gap-1">
                <Activity className="w-3 h-3" />
                <span>Agent Telemetry</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void fetchStatus()}
                  title="Refresh trace status"
                  className="p-0.5 text-[#64748b] hover:text-[#0f172a]"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
                <span
                  className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                    status.isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-[#64748b]'
                  }`}
                >
                  {status.isActive ? 'ACTIVE' : 'IDLE'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Image
                src={status.iconPath}
                alt={status.label}
                width={24}
                height={24}
                className="w-6 h-6 rounded-full object-cover border border-[#e2e8f0]"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0f172a]">{status.label}</div>
                <div className="text-[10px] font-mono text-[#64748b] truncate">
                  {status.lastEndpoint} • via {status.detectionMethod}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
              Recent Detected Traces
            </div>
            {status.recentTraces.length === 0 ? (
              <div className="text-[11px] text-[#94a3b8] py-1">
                No recent /api/agent/* calls recorded yet.
              </div>
            ) : (
              <div className="space-y-1 max-h-44 overflow-y-auto">
                {status.recentTraces.slice(0, 5).map((trace) => (
                  <div
                    key={trace.id}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#f8fafc] border border-[#f1f5f9] text-[10px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Image
                        src={trace.iconPath}
                        alt={trace.label}
                        width={16}
                        height={16}
                        className="w-4 h-4 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0f172a] truncate">
                          {trace.endpoint}
                        </div>
                        <div className="font-mono text-[#64748b] truncate">
                          {trace.detectionMethod}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[#94a3b8] shrink-0">
                      {new Date(trace.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
