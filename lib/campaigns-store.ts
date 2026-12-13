import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { ensureUuid, resolveSupabaseForSync } from './supabase-sync';
import {
  BrandId,
  Campaign,
  CampaignLeadFilter,
  CampaignMetrics,
  CampaignStatus,
} from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const CAMPAIGNS_FILE = path.join(DATA_DIR, 'campaigns.json');

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readLocalCampaigns(): Promise<Campaign[]> {
  try {
    const raw = await fs.readFile(CAMPAIGNS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalCampaigns(campaigns: Campaign[]): Promise<void> {
  await ensureDataDir();
  const tmpFile = `${CAMPAIGNS_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(campaigns, null, 2), 'utf-8');
  await fs.rename(tmpFile, CAMPAIGNS_FILE);
}

function toDbCampaignRow(c: Campaign) {
  return {
    id: ensureUuid(c.id),
    brand_id: c.brandId,
    name: c.name,
    description: c.description || '',
    status: c.status,
    folder_id: c.folderId ? ensureUuid(c.folderId) : null,
    folder_name: c.folderName || null,
    sender_id: c.senderId,
    custom_prefix: c.customPrefix || null,
    lead_filter: c.leadFilter || {},
    auto_follow_up: c.autoFollowUp,
    follow_up_delays: c.followUpDelays,
    stats: c.stats,
    launched_at: c.launchedAt || null,
    created_at: c.createdAt,
    updated_at: c.updatedAt,
  };
}

function mapRowToCampaign(row: Record<string, unknown>): Campaign {
  return {
    id: String(row.id),
    brandId: row.brand_id as BrandId,
    name: String(row.name || ''),
    description: row.description ? String(row.description) : undefined,
    status: (row.status as CampaignStatus) || 'draft',
    folderId: String(row.folder_id || ''),
    folderName: row.folder_name ? String(row.folder_name) : undefined,
    senderId: (row.sender_id as 'arun' | 'titas') || 'titas',
    customPrefix: row.custom_prefix ? String(row.custom_prefix) : undefined,
    leadFilter: (row.lead_filter as CampaignLeadFilter) || {},
    autoFollowUp: Boolean(row.auto_follow_up ?? true),
    followUpDelays:
      Array.isArray(row.follow_up_delays) && row.follow_up_delays.length === 2
        ? [Number(row.follow_up_delays[0]), Number(row.follow_up_delays[1])]
        : [3, 7],
    stats: (row.stats as CampaignMetrics) || {
      totalLeads: 0,
      emailReadyLeads: 0,
      sentCount: 0,
      repliedCount: 0,
      followUpPendingCount: 0,
    },
    launchedAt: row.launched_at ? String(row.launched_at) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function listCampaigns(
  brandId?: BrandId,
  status?: CampaignStatus
): Promise<Campaign[]> {
  const local = await readLocalCampaigns();
  const { client } = await resolveSupabaseForSync();

  if (client) {
    try {
      const { data, error } = await client
        .from('campaigns')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        if (data.length > 0) {
          const remote = data.map((row) => mapRowToCampaign(row as Record<string, unknown>));
          // Keep original non-UUID folderId if local has it for exact template matching
          const merged = remote.map((rc) => {
            const lc = local.find((x) => ensureUuid(x.id) === rc.id || x.id === rc.id);
            return lc ? { ...rc, folderId: lc.folderId || rc.folderId } : rc;
          });
          await writeLocalCampaigns(merged);
          let filtered = merged;
          if (brandId) filtered = filtered.filter((c) => c.brandId === brandId);
          if (status) filtered = filtered.filter((c) => c.status === status);
          return filtered;
        } else if (local.length > 0) {
          // Push local campaigns up to Supabase if cloud is empty
          await client.from('campaigns').upsert(local.map(toDbCampaignRow), { onConflict: 'id' });
        }
      }
    } catch {
      // Fallback to local JSON if Supabase table is not yet migrated
    }
  }

  let campaigns = local;
  if (brandId) campaigns = campaigns.filter((c) => c.brandId === brandId);
  if (status) campaigns = campaigns.filter((c) => c.status === status);
  return campaigns.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getCampaignById(id: string): Promise<Campaign | null> {
  const campaigns = await listCampaigns();
  return campaigns.find((c) => c.id === id || ensureUuid(c.id) === id) || null;
}

export async function createCampaign(input: {
  brandId: BrandId;
  name: string;
  description?: string;
  folderId: string;
  folderName?: string;
  senderId: 'arun' | 'titas';
  customPrefix?: string;
  leadFilter: CampaignLeadFilter;
  autoFollowUp?: boolean;
  followUpDelays?: [number, number];
  totalLeads?: number;
  emailReadyLeads?: number;
  launchNow?: boolean;
}): Promise<Campaign> {
  const now = new Date().toISOString();
  const status: CampaignStatus = input.launchNow ? 'active' : 'draft';
  const campaign: Campaign = {
    id: crypto.randomUUID(),
    brandId: input.brandId,
    name: input.name.trim(),
    description: input.description?.trim() || '',
    status,
    folderId: input.folderId,
    folderName: input.folderName,
    senderId: input.senderId,
    customPrefix: input.customPrefix?.trim() || undefined,
    leadFilter: input.leadFilter || {},
    autoFollowUp: input.autoFollowUp ?? true,
    followUpDelays: input.followUpDelays || [3, 7],
    stats: {
      totalLeads: input.totalLeads ?? 0,
      emailReadyLeads: input.emailReadyLeads ?? input.totalLeads ?? 0,
      sentCount: 0,
      repliedCount: 0,
      followUpPendingCount: 0,
    },
    launchedAt: input.launchNow ? now : undefined,
    createdAt: now,
    updatedAt: now,
  };

  const local = await readLocalCampaigns();
  local.unshift(campaign);
  await writeLocalCampaigns(local);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('campaigns').upsert(toDbCampaignRow(campaign), { onConflict: 'id' });
    } catch {
      // Local JSON already saved
    }
  }

  return campaign;
}

export async function updateCampaignStatus(
  id: string,
  status: CampaignStatus
): Promise<Campaign | null> {
  const now = new Date().toISOString();
  const local = await readLocalCampaigns();
  const idx = local.findIndex((c) => c.id === id || ensureUuid(c.id) === id);
  let updated: Campaign | null = null;

  if (idx !== -1) {
    updated = {
      ...local[idx],
      status,
      launchedAt: status === 'active' && !local[idx].launchedAt ? now : local[idx].launchedAt,
      updatedAt: now,
    };
    local[idx] = updated;
    await writeLocalCampaigns(local);
  }

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      const { data } = await client
        .from('campaigns')
        .update({
          status,
          ...(status === 'active' ? { launched_at: updated?.launchedAt || now } : {}),
          updated_at: now,
        })
        .eq('id', ensureUuid(id))
        .select('*')
        .single();
      if (data) {
        const mapped = mapRowToCampaign(data as Record<string, unknown>);
        return updated ? { ...mapped, folderId: updated.folderId } : mapped;
      }
    } catch {
      // Fallback to local result
    }
  }

  return updated;
}

export async function recordCampaignDispatch(
  campaignId: string,
  dispatchedLeadIds: string[],
  touchStage: 1 | 2 | 3 = 1
): Promise<Campaign | null> {
  const now = new Date().toISOString();
  const local = await readLocalCampaigns();
  const idx = local.findIndex((c) => c.id === campaignId || ensureUuid(c.id) === campaignId);
  let updated: Campaign | null = null;

  if (idx !== -1) {
    const prev = local[idx];
    const nextSent = (prev.stats?.sentCount || 0) + dispatchedLeadIds.length;
    updated = {
      ...prev,
      status: 'active',
      launchedAt: prev.launchedAt || now,
      updatedAt: now,
      stats: {
        ...prev.stats,
        sentCount: nextSent,
        followUpPendingCount: prev.autoFollowUp
          ? (prev.stats?.followUpPendingCount || 0) + dispatchedLeadIds.length
          : prev.stats?.followUpPendingCount || 0,
      },
    };
    local[idx] = updated;
    await writeLocalCampaigns(local);
  }

  const { client } = await resolveSupabaseForSync();
  if (client && updated) {
    try {
      const dbCampaignId = ensureUuid(campaignId);
      await client
        .from('campaigns')
        .update({
          status: 'active',
          launched_at: updated.launchedAt || now,
          stats: updated.stats,
          updated_at: now,
        })
        .eq('id', dbCampaignId);

      if (dispatchedLeadIds.length > 0) {
        const enrollmentRows = dispatchedLeadIds.map((leadId) => ({
          campaign_id: dbCampaignId,
          lead_id: ensureUuid(leadId),
          current_touch: touchStage,
          status: 'sent',
          last_sent_at: now,
        }));
        await client
          .from('campaign_enrollments')
          .upsert(enrollmentRows, { onConflict: 'campaign_id,lead_id' });
      }
    } catch {
      // Local JSON already updated
    }
  }

  return updated;
}

export async function deleteCampaign(id: string): Promise<boolean> {
  const local = await readLocalCampaigns();
  const filtered = local.filter((c) => c.id !== id && ensureUuid(c.id) !== id);
  await writeLocalCampaigns(filtered);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('campaigns').delete().eq('id', ensureUuid(id));
    } catch {
      // Local JSON already updated
    }
  }

  return filtered.length < local.length;
}
