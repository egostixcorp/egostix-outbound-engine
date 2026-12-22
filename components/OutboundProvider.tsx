'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Lead, BrandId, LeadActivityType, AppSettings, DEFAULT_SETTINGS } from '@/lib/types';
import { getSenderProfile, SenderProfile } from '@/lib/senders';
import {
  CampaignFolder,
  SequenceTemplateItem,
  setCustomFolders,
  setCustomTemplates,
} from '@/lib/template-store';
import { createClient as createBrowserSupabase } from '@/utils/supabase/client';

interface OutboundContextValue {
  activeBrand: BrandId;
  setActiveBrand: (brand: BrandId) => void;
  selectedSenderId: 'arun' | 'titas';
  setSelectedSenderId: (id: 'arun' | 'titas') => void;
  selectedSender: SenderProfile;
  customPrefix: string;
  setCustomPrefix: (prefix: string) => void;
  sidebarCollapsed: boolean;
  toggleSidebarCollapse: () => void;

  leads: Lead[];
  setLeads: React.Dispatch<React.SetStateAction<Lead[]>>;
  loadingLeads: boolean;
  loadingTemplates: boolean;
  brandFilter: string;
  setBrandFilter: (brand: string) => void;

  folders: CampaignFolder[];
  templates: Record<string, SequenceTemplateItem>;
  refreshTemplates: () => Promise<void>;

  domainInfo: { connected: boolean; isMock: boolean } | null;
  sentCount: number;
  inboxCount: number;
  userEmail: string | null;
  settings: AppSettings;

  refreshLeads: () => Promise<void>;
  refreshQuotaStats: () => Promise<void>;
  refreshAll: () => Promise<void>;
  updateSettings: (updates: Partial<AppSettings>) => Promise<AppSettings | null>;
  signOut: () => Promise<void>;
  commitImportedLeads: (newLeads: Lead[]) => Promise<void>;
  updateLead: (
    id: string,
    updates: Partial<Lead>,
    activity?: { type: LeadActivityType; note?: string }
  ) => Promise<Lead | null>;
  clearLeads: () => Promise<void>;
  markLeadReplied: (lead: Lead) => Promise<void>;
}

const OutboundContext = createContext<OutboundContextValue | null>(null);

export function OutboundProvider({ children }: { children: React.ReactNode }) {
  const [activeBrand, setActiveBrandState] = useState<BrandId>('egostix_media');
  const [selectedSenderId, setSelectedSenderIdState] = useState<'arun' | 'titas'>('titas');
  const [customPrefix, setCustomPrefixState] = useState<string>('titas');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [folders, setFolders] = useState<CampaignFolder[]>([]);
  const [templates, setTemplates] = useState<Record<string, SequenceTemplateItem>>({});
  const [domainInfo, setDomainInfo] = useState<{ connected: boolean; isMock: boolean } | null>(null);
  const [persistentSentCount, setPersistentSentCount] = useState<number>(0);
  const [inboxCount, setInboxCount] = useState<number>(0);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const selectedSender = getSenderProfile(selectedSenderId);

  useEffect(() => {
    try {
      const savedCollapsed = localStorage.getItem('egostix_sidebar_collapsed');
      if (savedCollapsed === 'true') setSidebarCollapsed(true);
      const savedPrefix = localStorage.getItem('egostix_custom_prefix');
      if (savedPrefix) setCustomPrefixState(savedPrefix);
      const savedBrand = localStorage.getItem('egostix_active_brand');
      if (savedBrand === 'exelth' || savedBrand === 'egostix_media') {
        setActiveBrandState(savedBrand);
      }
    } catch {}
  }, []);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('egostix_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const setActiveBrand = (brand: BrandId) => {
    setActiveBrandState(brand);
    try {
      localStorage.setItem('egostix_active_brand', brand);
    } catch {}
  };

  const setCustomPrefix = (prefix: string) => {
    setCustomPrefixState(prefix);
    try {
      localStorage.setItem('egostix_custom_prefix', prefix);
    } catch {}
  };

  const setSelectedSenderId = (id: 'arun' | 'titas') => {
    setSelectedSenderIdState(id);
    setCustomPrefixState((prev) => {
      const cleaned = prev.trim().toLowerCase();
      if (!cleaned || cleaned === 'arun' || cleaned === 'titas') {
        try {
          localStorage.setItem('egostix_custom_prefix', id);
        } catch {}
        return id;
      }
      return prev;
    });
  };

  const refreshQuotaStats = useCallback(async () => {
    try {
      const res = await fetch('/api/system/stats');
      const data = await res.json();
      if (typeof data.totalSentCount === 'number') {
        setPersistentSentCount(data.totalSentCount);
      }
    } catch (err) {
      console.error('Failed to fetch quota stats', err);
    }
  }, []);

  const refreshLeads = useCallback(async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch('/api/leads');
      const data = await res.json();
      if (data.leads) {
        setLeads(data.leads);
      }
    } catch (err) {
      console.error('Failed to fetch leads', err);
    } finally {
      setLoadingLeads(false);
    }
  }, []);

  const refreshTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const res = await fetch('/api/templates');
      const data = await res.json();
      if (Array.isArray(data.folders)) {
        setFolders(data.folders);
        setCustomFolders(data.folders);
      }
      if (data.templates && typeof data.templates === 'object') {
        setTemplates(data.templates);
        setCustomTemplates(data.templates);
      }
    } catch (err) {
      console.error('Failed to fetch templates/folders', err);
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  const refreshAuthUser = useCallback(async () => {
    try {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getUser();
      setUserEmail(data?.user?.email || null);
    } catch {
      setUserEmail(null);
    }
  }, []);

  const refreshInboxCount = useCallback(async () => {
    try {
      const res = await fetch('/api/mail/inbox');
      const data = await res.json();
      if (Array.isArray(data.messages)) {
        setInboxCount(data.messages.length);
      }
    } catch (err) {
      console.error('Failed to fetch inbox count', err);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshAuthUser(), refreshQuotaStats(), refreshLeads(), refreshTemplates(), refreshInboxCount()]);
  }, [refreshAuthUser, refreshQuotaStats, refreshLeads, refreshTemplates, refreshInboxCount]);

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      const supabase = createBrowserSupabase();
      await supabase.auth.signOut();
    } catch {}
    setUserEmail(null);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshInboxCount();
    }, 30000);
    return () => clearInterval(interval);
  }, [refreshInboxCount]);

  useEffect(() => {
    fetch('/api/system/domains')
      .then((r) => r.json())
      .then((data) => setDomainInfo(data))
      .catch((err) => console.error('Failed to fetch domain status', err));

    fetch('/api/system/settings')
      .then((r) => r.json())
      .then((data) => {
        if (data?.settings) {
          setSettings(data.settings);
          if (data.settings.autoFollowUpEnabled && data.settings.autoProcessLocalFollowUps) {
            fetch('/api/followups/process', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ forceAll: false }),
            }).catch(() => {});
          }
        }
      })
      .catch((err) => console.error('Failed to fetch settings', err));

    refreshAll();
  }, [refreshAll]);

  const updateSettings = async (updates: Partial<AppSettings>): Promise<AppSettings | null> => {
    try {
      const res = await fetch('/api/system/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (data?.settings) {
        setSettings(data.settings);
        return data.settings;
      }
    } catch (err) {
      console.error('Failed to update settings', err);
    }
    return null;
  };

  const commitImportedLeads = async (newLeads: Lead[]) => {
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leads: newLeads }),
      });
      const data = await res.json();
      if (data.leads) {
        setLeads(data.leads);
        return;
      }
    } catch (err) {
      console.error('Failed to persist imported leads', err);
    }
    setLeads((prev) => [...newLeads, ...prev]);
  };

  const updateLead = async (
    id: string,
    updates: Partial<Lead>,
    activity?: { type: LeadActivityType; note?: string }
  ): Promise<Lead | null> => {
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, updates, activity }),
      });
      const data = await res.json();
      if (data.lead) {
        setLeads((prev) => prev.map((l) => (l.id === id ? data.lead : l)));
        return data.lead;
      }
    } catch (err) {
      console.error('Failed to update lead', err);
    }
    return null;
  };

  const clearLeads = async () => {
    setLoadingLeads(true);
    try {
      await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear' }),
      });
      setLeads([]);
    } finally {
      setLoadingLeads(false);
    }
  };

  const markLeadReplied = async (lead: Lead) => {
    try {
      await fetch('/api/leads/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: lead.id, email: lead.email, status: 'replied' }),
      });
      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id ? { ...l, status: 'replied', repliedAt: new Date().toISOString() } : l
        )
      );
    } catch (err) {
      console.error('Failed to mark lead replied', err);
    }
  };

  const bulkSentCount = leads.filter((l) => l.status === 'sent').length;
  const sentCount = persistentSentCount > 0 ? persistentSentCount : bulkSentCount;

  return (
    <OutboundContext.Provider
      value={{
        activeBrand,
        setActiveBrand,
        selectedSenderId,
        setSelectedSenderId,
        selectedSender,
        customPrefix,
        setCustomPrefix,
        sidebarCollapsed,
        toggleSidebarCollapse,
        leads,
        setLeads,
        loadingLeads,
        loadingTemplates,
        brandFilter,
        setBrandFilter,
        folders,
        templates,
        refreshTemplates,
        domainInfo,
        sentCount,
        inboxCount,
        userEmail,
        settings,
        refreshLeads,
        refreshQuotaStats,
        refreshAll,
        updateSettings,
        signOut,
        commitImportedLeads,
        updateLead,
        clearLeads,
        markLeadReplied,
      }}
    >
      {children}
    </OutboundContext.Provider>
  );
}

export function useOutbound() {
  const ctx = useContext(OutboundContext);
  if (!ctx) {
    throw new Error('useOutbound must be used inside OutboundProvider');
  }
  return ctx;
}
