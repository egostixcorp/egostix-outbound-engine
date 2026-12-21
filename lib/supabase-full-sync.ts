import crypto from 'crypto';
import { ensureUuid, resolveSupabaseForSync } from './supabase-sync';
import { getSettings, toDbSettingsRow } from './settings-store';
import { inferLeadSource } from './lead-source';
import {
  readJsonFileAsync,
  stripVolatileTimestamps,
  writeJsonFileAsync,
} from './storage/file-db';

const SYNC_HISTORY_FILE = 'sync-history.json';

export type SyncTableKey =
  | 'campaign_folders'
  | 'sequence_templates'
  | 'leads'
  | 'campaigns'
  | 'campaign_enrollments'
  | 'sending_accounts'
  | 'sent_messages'
  | 'follow_up_jobs'
  | 'map_search_zones'
  | 'google_maps_usage'
  | 'kpi_events'
  | 'app_settings';

export interface SyncStepDefinition {
  key: SyncTableKey;
  label: string;
  file: string;
  table: string;
}

export const SYNC_STEPS: SyncStepDefinition[] = [
  { key: 'campaign_folders', label: 'Campaign Folders', file: 'folders.json', table: 'campaign_folders' },
  { key: 'sequence_templates', label: 'Sequence Templates', file: 'templates.json', table: 'sequence_templates' },
  { key: 'leads', label: 'Pipeline Leads', file: 'leads.json', table: 'leads' },
  { key: 'campaigns', label: 'Email Campaigns', file: 'campaigns.json', table: 'campaigns' },
  { key: 'campaign_enrollments', label: 'Campaign Enrollments', file: 'campaigns.json', table: 'campaign_enrollments' },
  { key: 'sending_accounts', label: 'Sending Accounts', file: 'accounts.json', table: 'sending_accounts' },
  { key: 'sent_messages', label: 'Sent History', file: 'sent-history.json', table: 'sent_messages' },
  { key: 'follow_up_jobs', label: 'Follow-Up Queue', file: 'followups.json', table: 'follow_up_jobs' },
  { key: 'map_search_zones', label: 'Leads Map History', file: 'map-zones.json', table: 'map_search_zones' },
  { key: 'google_maps_usage', label: 'Google Maps Quota', file: 'google-maps-usage.json', table: 'google_maps_usage' },
  { key: 'kpi_events', label: 'KPI Funnel Events', file: 'kpi-events.json', table: 'kpi_events' },
  { key: 'app_settings', label: 'Workspace Settings', file: 'settings.json', table: 'app_settings' },
];

async function readJsonArrayOrObject(filename: string): Promise<any> {
  return readJsonFileAsync<any>(filename, null);
}

export type SyncDiffStatus =
  | 'in_sync'
  | 'changed'
  | 'new_local'
  | 'remote_ahead'
  | 'never_synced';

export interface SyncComparisonItem {
  key: SyncTableKey;
  label: string;
  file: string;
  table: string;
  localCount: number;
  supabaseCount: number | null;
  lastSyncedAt: string | null;
  status: SyncDiffStatus;
  delta: number;
  needsSync: boolean;
}

export type SyncRowDiffStatus = 'in_sync' | 'local_only' | 'modified' | 'supabase_only';

export interface SyncRowDiffItem {
  rowKey: string;
  title: string;
  subtitle?: string;
  localPreview: string;
  supabasePreview: string;
  diffStatus: SyncRowDiffStatus;
}

export interface SyncTableInspection {
  key: SyncTableKey;
  label: string;
  file: string;
  table: string;
  connected: boolean;
  localCount: number;
  supabaseCount: number | null;
  lastSyncedAt: string | null;
  rows: SyncRowDiffItem[];
}

const LATEST_TS_COLUMN: Record<SyncTableKey, string> = {
  campaign_folders: 'updated_at',
  sequence_templates: 'updated_at',
  leads: 'updated_at',
  campaigns: 'updated_at',
  campaign_enrollments: 'updated_at',
  sending_accounts: 'updated_at',
  sent_messages: 'sent_at',
  follow_up_jobs: 'updated_at',
  map_search_zones: 'searched_at',
  google_maps_usage: 'updated_at',
  kpi_events: 'created_at',
  app_settings: 'updated_at',
};

interface SyncTableHistoryEntry {
  lastSyncedAt: string;
  localCount: number;
  supabaseCount: number | null;
  contentHash: string;
  uploaded: number;
}

interface SyncHistoryStore {
  lastSyncedAt: string | null;
  tables: Partial<Record<SyncTableKey, SyncTableHistoryEntry>>;
}

async function readSyncHistory(): Promise<SyncHistoryStore> {
  const data = await readJsonFileAsync<SyncHistoryStore>(SYNC_HISTORY_FILE, {
    lastSyncedAt: null,
    tables: {},
  });
  return {
    lastSyncedAt: data?.lastSyncedAt || null,
    tables: data?.tables && typeof data.tables === 'object' ? data.tables : {},
  };
}

async function writeSyncHistory(history: SyncHistoryStore): Promise<void> {
  await writeJsonFileAsync(SYNC_HISTORY_FILE, history);
}

function hashPayload(payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(stripVolatileTimestamps(payload) ?? null))
    .digest('hex')
    .slice(0, 16);
}

async function computeLocalSnapshotForStep(
  step: SyncStepDefinition
): Promise<{ count: number; hash: string }> {
  if (step.key === 'app_settings') {
    const settings = getSettings();
    return { count: 1, hash: hashPayload(settings) };
  }

  if (step.key === 'campaign_enrollments') {
    const campaigns = (await readJsonArrayOrObject('campaigns.json')) || [];
    const leads = (await readJsonArrayOrObject('leads.json')) || [];
    let count = 0;
    if (Array.isArray(campaigns) && Array.isArray(leads)) {
      for (const c of campaigns) {
        const targetCat = c.leadFilter?.clientCategory;
        for (const l of leads) {
          if (l.brandId !== c.brandId) continue;
          if (!l.email || !String(l.email).includes('@')) continue;
          if (targetCat && targetCat !== 'all') {
            const cat = (l.rawCategory || l.sheetName)?.trim();
            if (cat !== targetCat) continue;
          }
          count++;
        }
      }
    }
    return { count, hash: hashPayload({ campaigns, leads }) };
  }

  const data = await readJsonArrayOrObject(step.file);
  let count = 0;
  if (Array.isArray(data)) count = data.length;
  else if (data && typeof data === 'object') count = Object.keys(data).length;
  return { count, hash: hashPayload(data) };
}

export async function getLocalCounts(): Promise<Record<SyncTableKey, number>> {
  const counts: Record<SyncTableKey, number> = {
    campaign_folders: 0,
    sequence_templates: 0,
    leads: 0,
    campaigns: 0,
    campaign_enrollments: 0,
    sending_accounts: 0,
    sent_messages: 0,
    follow_up_jobs: 0,
    map_search_zones: 0,
    google_maps_usage: 0,
    kpi_events: 0,
    app_settings: 0,
  };

  for (const step of SYNC_STEPS) {
    const snap = await computeLocalSnapshotForStep(step);
    counts[step.key] = snap.count;
  }
  return counts;
}

export async function auditSupabaseCounts(): Promise<{
  connected: boolean;
  lastSyncedAt: string | null;
  local: Record<SyncTableKey, number>;
  supabase: Record<SyncTableKey, number | null>;
  comparison: SyncComparisonItem[];
}> {
  const history = await readSyncHistory();
  const local: Record<SyncTableKey, number> = {
    campaign_folders: 0,
    sequence_templates: 0,
    leads: 0,
    campaigns: 0,
    campaign_enrollments: 0,
    sending_accounts: 0,
    sent_messages: 0,
    follow_up_jobs: 0,
    map_search_zones: 0,
    google_maps_usage: 0,
    kpi_events: 0,
    app_settings: 0,
  };
  const supabaseCounts: Record<SyncTableKey, number | null> = {
    campaign_folders: null,
    sequence_templates: null,
    leads: null,
    campaigns: null,
    campaign_enrollments: null,
    sending_accounts: null,
    sent_messages: null,
    follow_up_jobs: null,
    map_search_zones: null,
    google_maps_usage: null,
    kpi_events: null,
    app_settings: null,
  };
  const hashes: Partial<Record<SyncTableKey, string>> = {};

  for (const step of SYNC_STEPS) {
    const snap = await computeLocalSnapshotForStep(step);
    local[step.key] = snap.count;
    hashes[step.key] = snap.hash;
  }

  const { client } = await resolveSupabaseForSync();
  const connected = Boolean(client);
  const remoteLatestTs: Partial<Record<SyncTableKey, string | null>> = {};

  if (client) {
    await Promise.all(
      SYNC_STEPS.map(async (step) => {
        try {
          const tsCol = LATEST_TS_COLUMN[step.key];
          const [countRes, latestRes] = await Promise.all([
            client.from(step.table).select('*', { count: 'exact', head: true }),
            client
              .from(step.table)
              .select(tsCol)
              .order(tsCol, { ascending: false })
              .limit(1)
              .maybeSingle(),
          ]);
          supabaseCounts[step.key] = countRes.error ? null : (countRes.count ?? 0);
          const latestVal = latestRes.data ? (latestRes.data as Record<string, any>)[tsCol] : null;
          remoteLatestTs[step.key] = latestVal ? String(latestVal) : null;
        } catch {
          supabaseCounts[step.key] = null;
          remoteLatestTs[step.key] = null;
        }
      })
    );
  }

  // Auto-reconcile baseline sync history if Supabase already matches local counts
  let historyUpdated = false;
  for (const step of SYNC_STEPS) {
    const localCount = local[step.key];
    const supabaseCount = supabaseCounts[step.key];
    const existing = history.tables[step.key];
    if (!existing && supabaseCount !== null && localCount === supabaseCount) {
      const ts = remoteLatestTs[step.key] || new Date().toISOString();
      history.tables[step.key] = {
        lastSyncedAt: ts,
        localCount,
        supabaseCount,
        contentHash: hashes[step.key] || '',
        uploaded: localCount,
      };
      if (!history.lastSyncedAt || ts > history.lastSyncedAt) {
        history.lastSyncedAt = ts;
      }
      historyUpdated = true;
    }
  }
  if (historyUpdated) {
    await writeSyncHistory(history);
  }

  const comparison: SyncComparisonItem[] = SYNC_STEPS.map((step) => {
    const localCount = local[step.key];
    const supabaseCount = supabaseCounts[step.key];
    const entry = history.tables[step.key];
    const currentHash = hashes[step.key] || '';
    const delta = supabaseCount !== null ? localCount - supabaseCount : localCount;

    let status: SyncDiffStatus = 'in_sync';
    let needsSync = false;

    if (localCount === 0 && (supabaseCount === 0 || supabaseCount === null)) {
      status = 'in_sync';
      needsSync = false;
    } else if (!entry) {
      status = 'never_synced';
      needsSync = localCount > 0;
    } else {
      const hashChanged = entry.contentHash !== currentHash;
      const countMismatch = supabaseCount !== null && localCount !== supabaseCount;
      if (!hashChanged && !countMismatch) {
        status = 'in_sync';
        needsSync = false;
      } else if (supabaseCount !== null && localCount > supabaseCount) {
        status = 'new_local';
        needsSync = true;
      } else if (supabaseCount !== null && localCount < supabaseCount && !hashChanged) {
        status = 'remote_ahead';
        needsSync = false;
      } else {
        status = 'changed';
        needsSync = true;
      }
    }

    return {
      key: step.key,
      label: step.label,
      file: step.file,
      table: step.table,
      localCount,
      supabaseCount,
      lastSyncedAt: entry?.lastSyncedAt || null,
      status,
      delta,
      needsSync,
    };
  });

  return {
    connected,
    lastSyncedAt: history.lastSyncedAt,
    local,
    supabase: supabaseCounts,
    comparison,
  };
}

export async function recordSyncHistoryEntry(
  key: SyncTableKey,
  uploaded: number
): Promise<void> {
  const step = SYNC_STEPS.find((s) => s.key === key);
  if (!step) return;

  const snap = await computeLocalSnapshotForStep(step);
  let supabaseCount: number | null = null;
  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      const { count, error } = await client
        .from(step.table)
        .select('*', { count: 'exact', head: true });
      supabaseCount = error ? null : (count ?? null);
    } catch {}
  }

  const now = new Date().toISOString();
  const history = await readSyncHistory();
  history.lastSyncedAt = now;
  history.tables[key] = {
    lastSyncedAt: now,
    localCount: snap.count,
    supabaseCount,
    contentHash: snap.hash,
    uploaded,
  };
  await writeSyncHistory(history);
}

interface ComparableRow {
  rowKey: string;
  title: string;
  subtitle?: string;
  preview: string;
  signature: string;
}

function buildComparableLocalRows(key: SyncTableKey, raw: any, extraLeads?: any[]): ComparableRow[] {
  if (key === 'app_settings') {
    const s = getSettings();
    const preview = `${s.storageMode} · ${s.defaultPipelineView} · Quota ${s.monthlyQuotaLimit}`;
    return [{ rowKey: 'default', title: 'Workspace Settings', preview, signature: preview }];
  }

  if (key === 'campaign_enrollments') {
    const campaigns = Array.isArray(raw) ? raw : [];
    const leads = Array.isArray(extraLeads) ? extraLeads : [];
    const out: ComparableRow[] = [];
    for (const c of campaigns) {
      const targetCat = c.leadFilter?.clientCategory;
      for (const l of leads) {
        if (l.brandId !== c.brandId) continue;
        if (!l.email || !String(l.email).includes('@')) continue;
        if (targetCat && targetCat !== 'all') {
          const cat = (l.rawCategory || l.sheetName)?.trim();
          if (cat !== targetCat) continue;
        }
        const st =
          l.status === 'replied'
            ? 'replied'
            : l.status === 'sent'
            ? 'sent'
            : l.status === 'opted_out'
            ? 'opted_out'
            : 'queued';
        const preview = `Touch ${l.touchStage || 1} · ${st}`;
        out.push({
          rowKey: `${ensureUuid(c.id)}|${ensureUuid(l.id)}`,
          title: l.companyName || l.email,
          subtitle: `${c.name || 'Campaign'} · ${l.email}`,
          preview,
          signature: preview,
        });
      }
    }
    return out;
  }

  if (key === 'sequence_templates' && raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return Object.values(raw).map((t: any) => {
      const rowKey = `${t.brandId || 'egostix_media'}|${ensureUuid(t.folderId)}|${Number(t.touchStage || 1)}`;
      const preview = `Touch ${t.touchStage || 1} · ${String(t.subject || '').slice(0, 48)}`;
      return {
        rowKey,
        title: t.name || t.subject || `Touch ${t.touchStage || 1}`,
        subtitle: t.folderName || t.industry,
        preview,
        signature: `${t.subject || ''}|${String(t.body || '').slice(0, 120)}`,
      };
    });
  }

  if (key === 'google_maps_usage' && raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return Object.values(raw).map((u: any) => {
      const mk = String(u.monthKey || '');
      const preview = `Pro ${u.placesProCalls || 0} · Ent ${u.placesEnterpriseCalls || 0} · Loads ${u.mapLoads || 0}`;
      return { rowKey: mk, title: `Month ${mk}`, preview, signature: preview };
    });
  }

  if (!Array.isArray(raw)) return [];

  return raw.map((item: any) => {
    switch (key) {
      case 'campaign_folders': {
        const preview = `${item.brandId || 'egostix_media'} · ${item.industry || 'Tech/AI'}`;
        return {
          rowKey: ensureUuid(item.id),
          title: item.name || 'Untitled Folder',
          subtitle: item.description || undefined,
          preview,
          signature: `${item.name}|${preview}`,
        };
      }
      case 'leads': {
        const email = item.email ? String(item.email).trim().toLowerCase() : '';
        const rowKey = email || ensureUuid(item.id);
        const source = inferLeadSource(item);
        const preview = `${email || item.phone || 'Social/DM'} · ${source} · ${item.status || 'pending'} (${item.score ?? 50})`;
        return {
          rowKey,
          title: item.companyName || 'Unknown Company',
          subtitle: item.locality || item.rawCategory || undefined,
          preview,
          signature: `${item.companyName}|${email}|${source}|${item.status}|${item.score ?? 50}`,
        };
      }
      case 'campaigns': {
        const preview = `${item.brandId} · ${item.status || 'draft'} · ${item.folderName || 'No folder'}`;
        return {
          rowKey: ensureUuid(item.id),
          title: item.name || 'Untitled Campaign',
          subtitle: item.senderId ? `Sender: ${item.senderId}` : undefined,
          preview,
          signature: `${item.name}|${preview}`,
        };
      }
      case 'sending_accounts': {
        const email = String(item.email || '').toLowerCase();
        const preview = `${item.provider || 'resend'} · ${item.status || 'warming'} · ${item.warmupScore ?? 35}%`;
        return {
          rowKey: email,
          title: item.label || email,
          subtitle: email,
          preview,
          signature: `${item.label}|${preview}`,
        };
      }
      case 'sent_messages': {
        const to = Array.isArray(item.to) ? item.to[0] : String(item.to || '');
        const preview = `To: ${to} · ${item.status || 'sent'}`;
        return {
          rowKey: ensureUuid(item.id || item.resendId),
          title: item.subject || '(No Subject)',
          subtitle: item.from || undefined,
          preview,
          signature: `${item.subject}|${preview}`,
        };
      }
      case 'follow_up_jobs': {
        const preview = `Touch ${item.touchStage || 2} · ${item.status || 'scheduled'}`;
        return {
          rowKey: ensureUuid(item.id),
          title: item.companyName || item.recipientEmail || 'Follow-up',
          subtitle: item.recipientEmail || undefined,
          preview,
          signature: `${item.subject}|${preview}`,
        };
      }
      case 'map_search_zones': {
        const preview = `${item.source || 'osm'} · ${item.shapeType} · ${item.foundCount || 0} leads`;
        return {
          rowKey: ensureUuid(item.id),
          title: `${item.areaName || 'Map Zone'} · ${item.category}`,
          subtitle: item.searchedAt ? new Date(item.searchedAt).toLocaleDateString() : undefined,
          preview,
          signature: `${item.areaName}|${preview}`,
        };
      }
      case 'kpi_events': {
        const preview = `${item.founderId || 'titas'} · ${item.actionType}`;
        return {
          rowKey: ensureUuid(item.id),
          title: item.companyName || item.leadEmail || item.actionType,
          subtitle: item.brandId,
          preview,
          signature: preview,
        };
      }
      default:
        return {
          rowKey: String(item.id || ''),
          title: String(item.name || item.id || 'Record'),
          preview: '',
          signature: '',
        };
    }
  });
}

function buildComparableRemoteRows(key: SyncTableKey, rows: any[]): ComparableRow[] {
  return rows.map((r: any) => {
    switch (key) {
      case 'campaign_folders': {
        const preview = `${r.brand_id || 'egostix_media'} · ${r.industry || 'Tech/AI'}`;
        return {
          rowKey: String(r.id),
          title: r.name || 'Untitled Folder',
          subtitle: r.description || undefined,
          preview,
          signature: `${r.name}|${preview}`,
        };
      }
      case 'sequence_templates': {
        const rowKey = `${r.brand_id}|${r.folder_id}|${Number(r.touch_stage || 1)}`;
        const preview = `Touch ${r.touch_stage || 1} · ${String(r.subject || '').slice(0, 48)}`;
        return {
          rowKey,
          title: r.name || r.subject || `Touch ${r.touch_stage || 1}`,
          subtitle: r.folder_name || r.industry,
          preview,
          signature: `${r.subject || ''}|${String(r.body || '').slice(0, 120)}`,
        };
      }
      case 'leads': {
        const email = r.email ? String(r.email).trim().toLowerCase() : '';
        const rowKey = email || String(r.id);
        const source = r.lead_source || 'manual';
        const preview = `${email || r.phone || 'Social/DM'} · ${source} · ${r.status || 'pending'} (${r.score ?? 50})`;
        return {
          rowKey,
          title: r.company_name || 'Unknown Company',
          subtitle: r.locality || r.raw_category || undefined,
          preview,
          signature: `${r.company_name}|${email}|${source}|${r.status}|${r.score ?? 50}`,
        };
      }
      case 'campaigns': {
        const preview = `${r.brand_id} · ${r.status || 'draft'} · ${r.folder_name || 'No folder'}`;
        return {
          rowKey: String(r.id),
          title: r.name || 'Untitled Campaign',
          subtitle: r.sender_id ? `Sender: ${r.sender_id}` : undefined,
          preview,
          signature: `${r.name}|${preview}`,
        };
      }
      case 'campaign_enrollments': {
        const preview = `Touch ${r.current_touch || 1} · ${r.status || 'queued'}`;
        return {
          rowKey: `${r.campaign_id}|${r.lead_id}`,
          title: `Lead ${String(r.lead_id).slice(0, 8)}`,
          subtitle: `Campaign ${String(r.campaign_id).slice(0, 8)}`,
          preview,
          signature: preview,
        };
      }
      case 'sending_accounts': {
        const email = String(r.email || '').toLowerCase();
        const preview = `${r.provider || 'resend'} · ${r.status || 'warming'} · ${r.warmup_score ?? 35}%`;
        return {
          rowKey: email,
          title: r.label || email,
          subtitle: email,
          preview,
          signature: `${r.label}|${preview}`,
        };
      }
      case 'sent_messages': {
        const to = Array.isArray(r.to_emails) ? r.to_emails[0] : '';
        const preview = `To: ${to || ''} · ${r.status || 'sent'}`;
        return {
          rowKey: String(r.id),
          title: r.subject || '(No Subject)',
          subtitle: r.from_email || undefined,
          preview,
          signature: `${r.subject}|${preview}`,
        };
      }
      case 'follow_up_jobs': {
        const preview = `Touch ${r.touch_stage || 2} · ${r.status || 'scheduled'}`;
        return {
          rowKey: String(r.id),
          title: r.company_name || r.recipient_email || 'Follow-up',
          subtitle: r.recipient_email || undefined,
          preview,
          signature: `${r.subject}|${preview}`,
        };
      }
      case 'map_search_zones': {
        const preview = `${r.source || 'osm'} · ${r.shape_type} · ${r.found_count || 0} leads`;
        return {
          rowKey: String(r.id),
          title: `${r.area_name || 'Map Zone'} · ${r.category}`,
          subtitle: r.searched_at ? new Date(r.searched_at).toLocaleDateString() : undefined,
          preview,
          signature: `${r.area_name}|${preview}`,
        };
      }
      case 'google_maps_usage': {
        const mk = String(r.month_key || '');
        const preview = `Pro ${r.places_pro_calls || 0} · Ent ${r.places_enterprise_calls || 0} · Loads ${r.map_loads || 0}`;
        return { rowKey: mk, title: `Month ${mk}`, preview, signature: preview };
      }
      case 'kpi_events': {
        const preview = `${r.founder_id || 'titas'} · ${r.action_type}`;
        return {
          rowKey: String(r.id),
          title: r.company_name || r.lead_email || r.action_type,
          subtitle: r.brand_id,
          preview,
          signature: preview,
        };
      }
      case 'app_settings': {
        const preview = `${r.storage_mode} · ${r.default_pipeline_view} · Quota ${r.monthly_quota_limit}`;
        return { rowKey: 'default', title: 'Workspace Settings', preview, signature: preview };
      }
      default:
        return { rowKey: String(r.id || ''), title: 'Record', preview: '', signature: '' };
    }
  });
}

export async function inspectTableComparison(key: SyncTableKey): Promise<SyncTableInspection | null> {
  const step = SYNC_STEPS.find((s) => s.key === key);
  if (!step) return null;

  const history = await readSyncHistory();
  const raw = await readJsonArrayOrObject(step.file);
  const extraLeads =
    key === 'campaign_enrollments' ? await readJsonArrayOrObject('leads.json') : undefined;

  const localRows = buildComparableLocalRows(key, raw, extraLeads);
  const localMap = new Map(localRows.map((r) => [r.rowKey, r]));

  const { client } = await resolveSupabaseForSync();
  let remoteRows: ComparableRow[] = [];
  if (client) {
    try {
      const { data, error } = await client.from(step.table).select('*').limit(500);
      if (!error && Array.isArray(data)) {
        remoteRows = buildComparableRemoteRows(key, data);
      }
    } catch {}
  }
  const remoteMap = new Map(remoteRows.map((r) => [r.rowKey, r]));

  const allKeys = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
  const diffRows: SyncRowDiffItem[] = [];

  for (const rowKey of allKeys) {
    const l = localMap.get(rowKey);
    const r = remoteMap.get(rowKey);
    let diffStatus: SyncRowDiffStatus = 'in_sync';
    if (l && !r) diffStatus = 'local_only';
    else if (!l && r) diffStatus = 'supabase_only';
    else if (l && r && l.signature !== r.signature) diffStatus = 'modified';

    diffRows.push({
      rowKey,
      title: l?.title || r?.title || rowKey,
      subtitle: l?.subtitle || r?.subtitle,
      localPreview: l?.preview || '— (Not in local JSON)',
      supabasePreview: r?.preview || '— (Not in Supabase)',
      diffStatus,
    });
  }

  // Sort changed / new rows first
  const order: Record<SyncRowDiffStatus, number> = {
    local_only: 0,
    modified: 1,
    supabase_only: 2,
    in_sync: 3,
  };
  diffRows.sort((a, b) => order[a.diffStatus] - order[b.diffStatus]);

  return {
    key: step.key,
    label: step.label,
    file: step.file,
    table: step.table,
    connected: Boolean(client),
    localCount: localRows.length,
    supabaseCount: client ? remoteRows.length : null,
    lastSyncedAt: history.tables[key]?.lastSyncedAt || history.lastSyncedAt || null,
    rows: diffRows,
  };
}

export async function syncSingleTableToSupabase(key: SyncTableKey): Promise<{
  ok: boolean;
  key: SyncTableKey;
  uploaded: number;
  error?: string;
}> {
  const { client } = await resolveSupabaseForSync();
  if (!client) {
    return { ok: false, key, uploaded: 0, error: 'Supabase not configured or not authenticated' };
  }

  const step = SYNC_STEPS.find((s) => s.key === key);
  if (!step) {
    return { ok: false, key, uploaded: 0, error: `Unknown table: ${key}` };
  }

  const raw = await readJsonArrayOrObject(step.file);
  if (!raw && key !== 'app_settings') {
    await recordSyncHistoryEntry(key, 0);
    return { ok: true, key, uploaded: 0 };
  }

  try {
    if (key === 'campaign_folders' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((f: any) => ({
        id: ensureUuid(f.id),
        brand_id: f.brandId || 'egostix_media',
        name: f.name || 'Untitled Folder',
        description: f.description || '',
        industry: f.industry || 'Tech/AI',
        created_at: f.createdAt || new Date().toISOString(),
      }));
      const { error } = await client.from('campaign_folders').upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'sequence_templates' && typeof raw === 'object') {
      const foldersRaw = (await readJsonArrayOrObject('folders.json')) || [];
      const folderNameMap = new Map<string, string>();
      if (Array.isArray(foldersRaw)) {
        for (const f of foldersRaw) {
          if (f?.id && f?.name) folderNameMap.set(f.id, f.name);
        }
      }
      const items = (Object.values(raw) as any[]).filter((t) => Boolean(t?.folderId));
      if (items.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = items.map((t: any) => ({
        id: ensureUuid(t.id || `${t.brandId}-${t.folderId}-${t.touchStage}`),
        brand_id: t.brandId || 'egostix_media',
        folder_id: ensureUuid(t.folderId),
        folder_name: t.folderName || folderNameMap.get(t.folderId) || null,
        industry: t.industry || 'Tech/AI',
        capital_tier: t.capitalTier || '>=10L',
        touch_stage: Number(t.touchStage || 1),
        name: t.name || t.subject || `Touch ${t.touchStage || 1}`,
        subject: t.subject || '',
        body: t.body || '',
        is_customized: Boolean(t.isCustomized ?? true),
      }));
      const { error } = await client
        .from('sequence_templates')
        .upsert(rows, { onConflict: 'brand_id,folder_id,touch_stage' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'leads' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rawRows = raw.map((l: any) => ({
        id: ensureUuid(l.id),
        cin: l.cin || null,
        company_name: l.companyName || 'Unknown Company',
        founder_name: l.founderName || 'Founder',
        email: l.email ? String(l.email).trim().toLowerCase() : null,
        domain: l.domain || null,
        phone: l.phone || null,
        website: l.website || null,
        social_handle: l.socialHandle || null,
        locality: l.locality || null,
        raw_category: l.rawCategory || l.sheetName || null,
        source_notes: l.sourceNotes || null,
        signal_gap: l.signalGap || null,
        recommended_offer: l.recommendedOffer || null,
        pitch_angle: l.pitchAngle || null,
        contact_channel: l.contactChannel || (l.email ? 'email_ready' : 'social_dm_only'),
        lead_source: inferLeadSource(l),
        google_rating: typeof l.googleRating === 'number' ? l.googleRating : null,
        google_reviews_count:
          typeof l.googleReviewsCount === 'number' ? l.googleReviewsCount : null,
        google_maps_uri: l.googleMapsUri || null,
        map_lat: typeof l.mapLat === 'number' ? l.mapLat : null,
        map_lng: typeof l.mapLng === 'number' ? l.mapLng : null,
        import_batch_id: l.importBatchId || null,
        import_file_name: l.importFileName || null,
        imported_at: l.importedAt || null,
        crm_stage: l.crmStage || 'new',
        activities: l.activities || [],
        industry: l.industry || 'Tech/AI',
        brand_id: l.brandId || 'egostix_media',
        nic_code: l.nicCode || null,
        state_code: l.stateCode || null,
        roc_name: l.rocName || null,
        authorized_capital: Number(l.authorizedCapital || 0),
        capital_tier: l.capitalTier || '<10L',
        score: Number(l.score ?? 50),
        status: l.status || 'pending',
        touch_stage: Number(l.touchStage || 1),
        sender_id: l.senderId || 'titas',
        sent_at: l.sentAt || null,
        replied_at: l.repliedAt || null,
      }));

      // Deduplicate email rows & reconcile existing Supabase IDs to avoid leads_email_key unique conflicts
      const dedupByEmail = new Map<string, any>();
      const nonEmailRows: any[] = [];
      for (const r of rawRows) {
        if (r.email) dedupByEmail.set(r.email, r);
        else nonEmailRows.push(r);
      }
      const emailRows = Array.from(dedupByEmail.values());
      if (emailRows.length > 0) {
        const emails = emailRows.map((r) => r.email as string);
        const { data: existing } = await client
          .from('leads')
          .select('id, email')
          .in('email', emails);
        if (existing && existing.length > 0) {
          const existingByEmail = new Map<string, string>(
            existing.map((e: { id: string; email: string }) => [e.email.toLowerCase(), e.id])
          );
          for (const row of emailRows) {
            const matchId = existingByEmail.get(row.email as string);
            if (matchId) row.id = matchId;
          }
        }
      }

      const rows = [...emailRows, ...nonEmailRows];
      const { error } = await client.from('leads').upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'campaigns' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((c: any) => ({
        id: ensureUuid(c.id),
        brand_id: c.brandId || 'egostix_media',
        name: c.name || 'Untitled Campaign',
        description: c.description || '',
        status: c.status || 'draft',
        folder_id: c.folderId ? ensureUuid(c.folderId) : null,
        folder_name: c.folderName || null,
        sender_id: c.senderId || 'titas',
        custom_prefix: c.customPrefix || null,
        lead_filter: c.leadFilter || {},
        auto_follow_up: Boolean(c.autoFollowUp ?? true),
        follow_up_delays: Array.isArray(c.followUpDelays) ? c.followUpDelays : [3, 7],
        stats: c.stats || {},
        launched_at: c.launchedAt || null,
        created_at: c.createdAt || new Date().toISOString(),
        updated_at: c.updatedAt || new Date().toISOString(),
      }));
      const { error } = await client.from('campaigns').upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'campaign_enrollments' && Array.isArray(raw)) {
      const leadsRaw = (await readJsonArrayOrObject('leads.json')) || [];
      if (raw.length === 0 || !Array.isArray(leadsRaw) || leadsRaw.length === 0) {
        return { ok: true, key, uploaded: 0 };
      }
      const rows: any[] = [];
      for (const c of raw) {
        const targetCat = c.leadFilter?.clientCategory;
        const matchingLeads = leadsRaw.filter((l: any) => {
          if (l.brandId !== c.brandId) return false;
          if (!l.email || !String(l.email).includes('@')) return false;
          if (targetCat && targetCat !== 'all') {
            const cat = (l.rawCategory || l.sheetName)?.trim();
            if (cat !== targetCat) return false;
          }
          return true;
        });
        for (const l of matchingLeads) {
          rows.push({
            campaign_id: ensureUuid(c.id),
            lead_id: ensureUuid(l.id),
            current_touch: Number(l.touchStage || 1),
            status:
              l.status === 'replied'
                ? 'replied'
                : l.status === 'sent'
                ? 'sent'
                : l.status === 'opted_out'
                ? 'opted_out'
                : 'queued',
            last_sent_at: l.sentAt || null,
          });
        }
      }
      if (rows.length === 0) return { ok: true, key, uploaded: 0 };
      const { error } = await client
        .from('campaign_enrollments')
        .upsert(rows, { onConflict: 'campaign_id,lead_id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'sending_accounts' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((a: any) => ({
        id: ensureUuid(a.id || a.email),
        label: a.label || a.email,
        email: String(a.email).toLowerCase(),
        provider: a.provider || 'resend',
        brand_id: a.brandId || 'egostix_media',
        domain: a.domain || 'outreach.egostix.com',
        status: a.status || 'warming',
        warmup_score: Number(a.warmupScore ?? 35),
        daily_limit: Number(a.dailyLimit ?? 20),
        sent_today: Number(a.sentToday ?? 0),
        is_verified: Boolean(a.isVerified ?? false),
      }));
      const { error } = await client
        .from('sending_accounts')
        .upsert(rows, { onConflict: 'email' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'sent_messages' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((m: any) => ({
        id: ensureUuid(m.id || m.resendId),
        resend_id: m.resendId || null,
        from_email: m.from || 'titas@outreach.egostix.com',
        to_emails: Array.isArray(m.to) ? m.to : [String(m.to || '')],
        reply_to: m.replyTo || null,
        subject: m.subject || '(No Subject)',
        body: m.body || '',
        format: m.format === 'html' ? 'html' : 'plain',
        status: m.status || 'sent',
        brand_id: m.brandId || 'egostix_media',
        sender_founder: m.senderFounder === 'arun' ? 'arun' : 'titas',
        touch_stage: Number(m.touchStage || 1),
        sent_at: m.sentAt || new Date().toISOString(),
      }));
      const { error } = await client.from('sent_messages').upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'app_settings') {
      const row = toDbSettingsRow(getSettings());
      const { error } = await client
        .from('app_settings')
        .upsert(row, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: 1 };
    }

    if (key === 'follow_up_jobs' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((j: any) => ({
        id: ensureUuid(j.id),
        lead_id: j.leadId ? ensureUuid(j.leadId) : null,
        recipient_email: j.recipientEmail || '',
        recipient_name: j.recipientName || null,
        company_name: j.companyName || null,
        brand_id: j.brandId || 'egostix_media',
        sender_id: j.senderId === 'arun' ? 'arun' : 'titas',
        from_email: j.fromEmail || 'titas@outreach.egostix.com',
        reply_to: j.replyTo || 'titas@egostix.com',
        touch_stage: Number(j.touchStage === 3 ? 3 : 2),
        parent_subject: j.parentSubject || '',
        subject: j.subject || '',
        body: j.body || '',
        delay_days: Number(j.delayDays || 3),
        next_send_at: j.nextSendAt || new Date().toISOString(),
        status: j.status || 'scheduled',
      }));
      const { error } = await client.from('follow_up_jobs').upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'map_search_zones' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((z: any) => ({
        id: ensureUuid(z.id),
        brand_id: z.brandId || 'egostix_media',
        area_name: z.areaName || null,
        source: z.source === 'google_maps' ? 'google_maps' : 'osm',
        sku_tier: z.skuTier || null,
        keyword: z.keyword || null,
        category: z.category || 'All Egostix ICPs',
        shape_type: z.shapeType === 'circle' ? 'circle' : 'rectangle',
        center_lat: Number(z.centerLat),
        center_lng: Number(z.centerLng),
        radius_meters: z.radiusMeters ?? null,
        bounds: z.bounds ?? null,
        found_count: Number(z.foundCount || 0),
        imported_count: Number(z.importedCount || 0),
        cached_leads: Array.isArray(z.cachedLeads) ? z.cachedLeads : [],
        searched_at: z.searchedAt || new Date().toISOString(),
      }));
      const { error } = await client
        .from('map_search_zones')
        .upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'google_maps_usage' && raw && typeof raw === 'object') {
      const entries = Object.values(raw) as any[];
      if (entries.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = entries.map((u: any) => ({
        month_key: String(u.monthKey || new Date().toISOString().slice(0, 7)),
        places_pro_calls: Number(u.placesProCalls || 0),
        places_enterprise_calls: Number(u.placesEnterpriseCalls || 0),
        map_loads: Number(u.mapLoads || 0),
        ext_pro_offset: Number(u.extProOffset || 0),
        ext_enterprise_offset: Number(u.extEnterpriseOffset || 0),
        ext_map_loads_offset: Number(u.extMapLoadsOffset || 0),
        pro_cap: Number(u.proCap || 5000),
        enterprise_cap: Number(u.enterpriseCap || 1000),
        map_loads_cap: Number(u.mapLoadsCap || 10000),
        updated_at: u.updatedAt || new Date().toISOString(),
      }));
      const { error } = await client
        .from('google_maps_usage')
        .upsert(rows, { onConflict: 'month_key' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    if (key === 'kpi_events' && Array.isArray(raw)) {
      if (raw.length === 0) return { ok: true, key, uploaded: 0 };
      const rows = raw.map((e: any) => ({
        id: ensureUuid(e.id),
        founder_id: e.founderId === 'arun' ? 'arun' : 'titas',
        action_type: e.actionType || 'email_sent',
        lead_id: e.leadId ? ensureUuid(e.leadId) : null,
        lead_email: e.leadEmail || null,
        company_name: e.companyName || null,
        brand_id: e.brandId || 'egostix_media',
        metadata: e.metadata || {},
        created_at: e.createdAt || new Date().toISOString(),
      }));
      const { error } = await client.from('kpi_events').upsert(rows, { onConflict: 'id' });
      if (error) return { ok: false, key, uploaded: 0, error: error.message };
      return { ok: true, key, uploaded: rows.length };
    }

    return { ok: true, key, uploaded: 0 };
  } catch (err) {
    return {
      ok: false,
      key,
      uploaded: 0,
      error: err instanceof Error ? err.message : 'Sync failed',
    };
  }
}
