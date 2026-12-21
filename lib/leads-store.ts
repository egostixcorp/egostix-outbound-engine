import { Lead, CrmStage, LeadActivity, LeadActivityType } from './types';
import { readJsonFile, writeJsonFile } from './storage/file-db';
import {
  syncLeadsToSupabase,
  deleteAllLeadsInSupabase,
  fetchLeadsFromSupabase,
} from './supabase-sync';
import { normalizeLegacyLeadOrigin } from './lead-source';

const LEADS_FILE = 'leads.json';

function appendActivity(
  existing: LeadActivity[] | undefined,
  type: LeadActivityType,
  note?: string
): LeadActivity[] {
  const entry: LeadActivity = {
    id: crypto.randomUUID(),
    type,
    timestamp: new Date().toISOString(),
    ...(note ? { note } : {}),
  };
  return [entry, ...(existing || [])].slice(0, 50);
}

export function getLeads(): Lead[] {
  const raw = readJsonFile<Lead[]>(LEADS_FILE, []);
  let changed = false;
  const normalized = raw.map((lead) => {
    const next = normalizeLegacyLeadOrigin(lead);
    if (
      next.leadSource !== lead.leadSource ||
      next.importFileName !== lead.importFileName ||
      next.mapLat !== lead.mapLat ||
      next.mapLng !== lead.mapLng
    ) {
      changed = true;
    }
    return next;
  });
  if (changed && normalized.length > 0) {
    writeJsonFile(LEADS_FILE, normalized);
  }
  return normalized;
}

/**
 * Supabase-first lead read for serverless cold starts (falls back to local JSON).
 */
export async function getLeadsSynced(): Promise<Lead[]> {
  try {
    const remote = await fetchLeadsFromSupabase();
    if (remote !== null) {
      const normalized = remote.map(normalizeLegacyLeadOrigin);
      if (normalized.length > 0) {
        writeJsonFile(LEADS_FILE, normalized);
      }
      return normalized;
    }
  } catch (err) {
    console.warn('[leads-store] Remote fetch failed, using local cache:', err);
  }
  return getLeads();
}

export function updateLeadStatus(id: string, status: Lead['status'], sentAt?: string, nextTouchStage?: 1 | 2 | 3): void {
  const current = getLeads();
  const updated = current.map((l) => {
    if (l.id === id) {
      const nextStage = nextTouchStage
        ? nextTouchStage
        : status === 'sent' && l.touchStage < 3
        ? ((l.touchStage + 1) as 1 | 2 | 3)
        : l.touchStage;
      const nextCrmStage: CrmStage =
        status === 'replied'
          ? 'replied'
          : status === 'opted_out'
          ? 'opted_out'
          : status === 'sent' && (!l.crmStage || l.crmStage === 'new')
          ? 'email_sent'
          : l.crmStage || 'new';
      const nextActivities =
        status === 'sent'
          ? appendActivity(l.activities, 'email_sent', `Touch ${l.touchStage} email sent`)
          : status === 'replied'
          ? appendActivity(l.activities, 'replied', 'Reply recorded')
          : status === 'opted_out'
          ? appendActivity(l.activities, 'stage_changed', 'Opted out')
          : l.activities;
      return {
        ...l,
        status,
        sentAt: sentAt || new Date().toISOString(),
        touchStage: nextStage,
        crmStage: nextCrmStage,
        activities: nextActivities,
      };
    }
    return l;
  });
  writeJsonFile(LEADS_FILE, updated);
  const changed = updated.filter((l) => l.id === id);
  void syncLeadsToSupabase(changed);
}

export function updateLeadByEmail(email: string, status: Lead['status'], sentAt?: string, nextTouchStage?: 1 | 2 | 3): Lead | null {
  const current = getLeads();
  const targetEmail = email.toLowerCase().trim();
  let updatedLead: Lead | null = null;
  const updated = current.map((l) => {
    if (l.email.toLowerCase().trim() === targetEmail) {
      const nextStage = nextTouchStage
        ? nextTouchStage
        : status === 'sent' && l.touchStage < 3
        ? ((l.touchStage + 1) as 1 | 2 | 3)
        : l.touchStage;
      const nextCrmStage: CrmStage =
        status === 'replied'
          ? 'replied'
          : status === 'opted_out'
          ? 'opted_out'
          : status === 'sent' && (!l.crmStage || l.crmStage === 'new')
          ? 'email_sent'
          : l.crmStage || 'new';
      const nextActivities =
        status === 'sent'
          ? appendActivity(l.activities, 'email_sent', `Touch ${l.touchStage} email sent`)
          : status === 'replied'
          ? appendActivity(l.activities, 'replied', 'Reply recorded')
          : status === 'opted_out'
          ? appendActivity(l.activities, 'stage_changed', 'Opted out')
          : l.activities;
      updatedLead = {
        ...l,
        status,
        sentAt: sentAt || new Date().toISOString(),
        touchStage: nextStage,
        crmStage: nextCrmStage,
        activities: nextActivities,
      };
      return updatedLead;
    }
    return l;
  });
  if (updatedLead) {
    writeJsonFile(LEADS_FILE, updated);
    void syncLeadsToSupabase([updatedLead]);
  }
  return updatedLead;
}

function filterDeduplicatedNewLeads(current: Lead[], newLeads: Lead[]): Lead[] {
  const existingEmails = new Set(
    current.map((l) => l.email?.toLowerCase().trim()).filter(Boolean)
  );
  const existingKeys = new Set(
    current.map(
      (l) => `${l.companyName.toLowerCase().trim()}|${(l.website || l.phone || '').toLowerCase().trim()}`
    )
  );

  return newLeads.map(normalizeLegacyLeadOrigin).filter((l) => {
    const email = l.email?.toLowerCase().trim();
    if (email) return !existingEmails.has(email);
    const key = `${l.companyName.toLowerCase().trim()}|${(l.website || l.phone || '').toLowerCase().trim()}`;
    return !existingKeys.has(key);
  });
}

export function addLeads(newLeads: Lead[]): void {
  const current = getLeads();
  const filteredNew = filterDeduplicatedNewLeads(current, newLeads);
  writeJsonFile(LEADS_FILE, [...filteredNew, ...current]);
  void syncLeadsToSupabase(filteredNew);
}

/**
 * Inserts deduplicated leads locally and awaits Supabase persistence for serverless safety.
 */
export async function addLeadsSynced(newLeads: Lead[]): Promise<void> {
  const current = await getLeadsSynced();
  const filteredNew = filterDeduplicatedNewLeads(current, newLeads);
  if (filteredNew.length === 0) return;
  writeJsonFile(LEADS_FILE, [...filteredNew, ...current]);
  try {
    await syncLeadsToSupabase(filteredNew);
  } catch (err) {
    console.warn('[leads-store] Supabase sync failed in addLeadsSynced:', err);
  }
}

export function clearLeads(): Lead[] {
  writeJsonFile(LEADS_FILE, []);
  void deleteAllLeadsInSupabase();
  return [];
}

export function resetLeads(): void {
  writeJsonFile(LEADS_FILE, []);
  void deleteAllLeadsInSupabase();
}

export function updateLeadFields(
  id: string,
  updates: Partial<Lead>,
  activity?: { type: LeadActivityType; note?: string }
): Lead | null {
  const current = getLeads();
  let updatedLead: Lead | null = null;
  const nowIso = new Date().toISOString();

  const nextLeads = current.map((l) => {
    if (l.id !== id) return l;

    const nextEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : l.email;
    const isValidEmail = Boolean(nextEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail));
    const nextChannel = isValidEmail ? 'email_ready' : 'social_dm_only';

    const mergedRawRow = l.rawRow ? { ...l.rawRow } : undefined;
    if (mergedRawRow) {
      if (updates.companyName !== undefined && 'Business Name' in mergedRawRow) mergedRawRow['Business Name'] = updates.companyName;
      if (updates.founderName !== undefined && 'Owner / Contact' in mergedRawRow) mergedRawRow['Owner / Contact'] = updates.founderName;
      if (updates.email !== undefined && 'Email' in mergedRawRow) mergedRawRow['Email'] = nextEmail;
      if (updates.phone !== undefined && 'Phone' in mergedRawRow) mergedRawRow['Phone'] = updates.phone;
      if (updates.website !== undefined && 'Website / Landing Page' in mergedRawRow) mergedRawRow['Website / Landing Page'] = updates.website;
      if (updates.socialHandle !== undefined && 'Social Handle / Page' in mergedRawRow) mergedRawRow['Social Handle / Page'] = updates.socialHandle;
      if (updates.locality !== undefined && 'Locality' in mergedRawRow) mergedRawRow['Locality'] = updates.locality;
      if (updates.signalGap !== undefined && 'Egostix Signal / Gap' in mergedRawRow) mergedRawRow['Egostix Signal / Gap'] = updates.signalGap;
      if (updates.recommendedOffer !== undefined && 'Recommended Offer (INR)' in mergedRawRow) mergedRawRow['Recommended Offer (INR)'] = updates.recommendedOffer;
      if (updates.pitchAngle !== undefined && 'Draft Pitch Angle' in mergedRawRow) mergedRawRow['Draft Pitch Angle'] = updates.pitchAngle;
      if (updates.sourceNotes !== undefined && 'Verification & Source Notes' in mergedRawRow) mergedRawRow['Verification & Source Notes'] = updates.sourceNotes;
    }

    const nextCrmStage: CrmStage =
      updates.crmStage ??
      (updates.status === 'replied'
        ? 'replied'
        : updates.status === 'opted_out'
        ? 'opted_out'
        : l.crmStage || 'new');

    const activityType: LeadActivityType =
      activity?.type ??
      (updates.crmStage && updates.crmStage !== (l.crmStage || 'new') ? 'stage_changed' : 'edited');
    const activityNote =
      activity?.note ??
      (updates.crmStage && updates.crmStage !== (l.crmStage || 'new')
        ? `Stage moved to ${updates.crmStage.replace('_', ' ')}`
        : 'Updated lead profile');

    updatedLead = {
      ...l,
      ...updates,
      email: nextEmail,
      contactChannel: nextChannel,
      rocName: updates.locality || l.rocName,
      rawRow: mergedRawRow,
      crmStage: nextCrmStage,
      activities: appendActivity(l.activities, activityType, activityNote),
      updatedAt: nowIso,
    };
    return updatedLead;
  });

  if (updatedLead) {
    writeJsonFile(LEADS_FILE, nextLeads);
    void syncLeadsToSupabase([updatedLead]);
  }
  return updatedLead;
}

export function logLeadActivity(
  id: string,
  type: LeadActivityType,
  note?: string,
  nextStage?: CrmStage
): Lead | null {
  const current = getLeads();
  let updatedLead: Lead | null = null;
  const nowIso = new Date().toISOString();

  const nextLeads = current.map((l) => {
    if (l.id !== id) return l;
    const currentStage = l.crmStage || 'new';
    let resolvedStage: CrmStage = nextStage || currentStage;
    if (!nextStage) {
      if ((type === 'linkedin_dm' || type === 'social_dm') && (currentStage === 'new' || currentStage === 'email_sent')) {
        resolvedStage = 'dm_sent';
      } else if (type === 'email_sent' && currentStage === 'new') {
        resolvedStage = 'email_sent';
      } else if (type === 'replied') {
        resolvedStage = 'replied';
      }
    }

    updatedLead = {
      ...l,
      crmStage: resolvedStage,
      status: type === 'replied' ? 'replied' : l.status,
      repliedAt: type === 'replied' ? nowIso : l.repliedAt,
      activities: appendActivity(l.activities, type, note),
      updatedAt: nowIso,
    };
    return updatedLead;
  });

  if (updatedLead) {
    writeJsonFile(LEADS_FILE, nextLeads);
    void syncLeadsToSupabase([updatedLead]);
  }
  return updatedLead;
}
