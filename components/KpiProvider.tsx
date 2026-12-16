'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { KpiActionType, KpiSnapshot, FounderCollision } from '@/lib/kpi-engine';
import type { BrandId } from '@/lib/types';

interface TrackKpiInput {
  founderId: 'arun' | 'titas';
  actionType: KpiActionType;
  leadId?: string;
  leadEmail?: string;
  companyName?: string;
  brandId?: BrandId;
  metadata?: Record<string, unknown>;
}

interface KpiContextValue {
  kpi: KpiSnapshot | null;
  loading: boolean;
  refreshKpis: () => Promise<void>;
  trackKpiAction: (input: TrackKpiInput) => Promise<void>;
  checkFounderCollision: (
    emailOrCompany: string,
    currentFounder: 'arun' | 'titas'
  ) => FounderCollision | null;
}

const KpiContext = createContext<KpiContextValue | null>(null);

export function KpiProvider({ children }: { children: React.ReactNode }) {
  const [kpi, setKpi] = useState<KpiSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshKpis = useCallback(async () => {
    try {
      const res = await fetch('/api/agent/kpi');
      const data = await res.json();
      if (data.ok) {
        setKpi({
          northStar: data.northStar,
          features: data.features,
          founderSplit: data.founderSplit,
          collisions: data.collisions,
          contactedMap: data.contactedMap || {},
          chartSeries: data.chartSeries,
          recentEvents: data.recentEvents,
          storageBackend: data.storageBackend,
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshKpis();
  }, [refreshKpis]);

  const trackKpiAction = useCallback(async (input: TrackKpiInput) => {
    try {
      const res = await fetch('/api/agent/kpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          founder_id: input.founderId,
          action_type: input.actionType,
          lead_id: input.leadId,
          lead_email: input.leadEmail,
          company_name: input.companyName,
          brand_id: input.brandId,
          metadata: input.metadata,
        }),
      });
      const data = await res.json();
      if (data.ok && data.snapshot) {
        setKpi(data.snapshot);
      }
    } catch {
      // Non-blocking telemetry
    }
  }, []);

  const checkFounderCollision = useCallback(
    (emailOrCompany: string, currentFounder: 'arun' | 'titas'): FounderCollision | null => {
      if (!kpi || !emailOrCompany.trim()) return null;
      const needle = emailOrCompany.toLowerCase().trim();
      const hit = kpi.collisions.find(
        (c) =>
          c.key === needle ||
          c.leadEmail.toLowerCase() === needle ||
          c.companyName.toLowerCase() === needle
      );
      if (hit) return hit;

      // Also warn if the other founder already contacted this lead (via sentHistory, leads, or kpiEvents)
      const otherFounder: 'arun' | 'titas' = currentFounder === 'titas' ? 'arun' : 'titas';
      const contacted = kpi.contactedMap?.[needle];
      if (contacted && contacted.founder === otherFounder) {
        return {
          key: needle,
          companyName: contacted.companyName || needle,
          leadEmail: contacted.leadEmail || needle,
          founders: [otherFounder, currentFounder],
          lastTouchedAt: contacted.at,
          reason: `${otherFounder === 'arun' ? 'Arun Roy' : 'Titas'} already contacted this lead.`,
        };
      }

      const otherTouch = kpi.recentEvents.find(
        (ev) =>
          ev.founderId === otherFounder &&
          ((ev.leadEmail && ev.leadEmail.toLowerCase() === needle) ||
            (ev.companyName && ev.companyName.toLowerCase() === needle))
      );
      if (otherTouch) {
        return {
          key: needle,
          companyName: otherTouch.companyName || needle,
          leadEmail: otherTouch.leadEmail || needle,
          founders: [otherFounder, currentFounder],
          lastTouchedAt: otherTouch.createdAt,
          reason: `${otherFounder === 'arun' ? 'Arun Roy' : 'Titas'} already contacted this lead.`,
        };
      }
      return null;
    },
    [kpi]
  );

  return (
    <KpiContext.Provider
      value={{
        kpi,
        loading,
        refreshKpis,
        trackKpiAction,
        checkFounderCollision,
      }}
    >
      {children}
    </KpiContext.Provider>
  );
}

export function useKpi(): KpiContextValue {
  const ctx = useContext(KpiContext);
  if (!ctx) {
    throw new Error('useKpi must be used inside KpiProvider');
  }
  return ctx;
}
