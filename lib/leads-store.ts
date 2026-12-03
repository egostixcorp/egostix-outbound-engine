import { Lead } from './types';
import { readJsonFile, writeJsonFile } from './storage/file-db';
import { syncLeadsToSupabase, deleteAllLeadsInSupabase } from './supabase-sync';

const LEADS_FILE = 'leads.json';

export function getLeads(): Lead[] {
  return readJsonFile<Lead[]>(LEADS_FILE, []);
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
      return { ...l, status, sentAt: sentAt || new Date().toISOString(), touchStage: nextStage };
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
      updatedLead = { ...l, status, sentAt: sentAt || new Date().toISOString(), touchStage: nextStage };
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

export function addLeads(newLeads: Lead[]): void {
  const current = getLeads();
  // Filter out any duplicates by email or id
  const existingEmails = new Set(current.map((l) => l.email.toLowerCase().trim()));
  const filteredNew = newLeads.filter((l) => !existingEmails.has(l.email.toLowerCase().trim()));
  const updated = [...filteredNew, ...current];
  writeJsonFile(LEADS_FILE, updated);
  void syncLeadsToSupabase(filteredNew);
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
