import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { ensureUuid, resolveSupabaseForSync } from './supabase-sync';
import { listCampaigns } from './campaigns-store';
import { listAccounts } from './accounts-store';
import { BrandId, Lead } from './types';

export type KpiActionType =
  | 'email_sent'
  | 'dm_sent'
  | 'campaign_launch'
  | 'reply_logged'
  | 'stage_won'
  | 'lead_imported';

export interface KpiEvent {
  id: string;
  founderId: 'arun' | 'titas';
  actionType: KpiActionType;
  leadId?: string;
  leadEmail?: string;
  companyName?: string;
  brandId: BrandId;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface FounderCollision {
  key: string;
  companyName: string;
  leadEmail: string;
  founders: Array<'arun' | 'titas'>;
  lastTouchedAt: string;
  reason: string;
}

export interface FounderScorecard {
  founderId: 'titas' | 'arun';
  name: string;
  leadsOwned: number;
  emailsSent: number;
  replies: number;
  won: number;
  replyRate: number;
}

export interface KpiChartSeries {
  normalizerSplit: Array<{ name: string; value: number }>;
  pipelineIcpBuckets: Array<{ bucket: string; count: number }>;
  accountWarmup: Array<{ account: string; warmupScore: number }>;
  accountQuota: Array<{ account: string; sentToday: number; remaining: number }>;
  templateTouchStats: Array<{ touch: string; sent: number; replies: number }>;
  campaignPerformance: Array<{ name: string; emailReady: number; sent: number; replied: number }>;
  mailboxVelocity: Array<{ date: string; directSent: number; inboxReplies: number; followups: number }>;
}

export interface KpiSnapshot {
  northStar: {
    positiveReplyRate: number;
    conversionRate: number;
    closedWonCount: number;
    sentLeadsCount: number;
    repliedCount: number;
  };
  features: {
    emailReadyRatio: number;
    emailReadyCount: number;
    dmOnlyCount: number;
    totalLeads: number;
    avgIcpScore: number;
    avgWarmupScore: number;
    verifiedAccounts: number;
    dailyQuotaUtilization: number;
    totalSentToday: number;
    totalDailyLimit: number;
    folderCount: number;
    activeCampaigns: number;
    totalCampaigns: number;
    bestCategory: string;
    touch2And3Lift: number;
    scheduledFollowUps: number;
    sentFollowUps: number;
  };
  founderSplit: FounderScorecard[];
  collisions: FounderCollision[];
  contactedMap: Record<string, { founder: 'arun' | 'titas'; companyName: string; leadEmail: string; at: string }>;
  chartSeries: KpiChartSeries;
  recentEvents: KpiEvent[];
  storageBackend: 'supabase' | 'local';
}

const DATA_DIR = path.join(process.cwd(), 'data');
const KPI_EVENTS_FILE = path.join(DATA_DIR, 'kpi-events.json');

async function readJsonSafe<T>(filename: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(path.join(DATA_DIR, filename), 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeLocalEvents(events: KpiEvent[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${KPI_EVENTS_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(events, null, 2), 'utf-8');
  await fs.rename(tmp, KPI_EVENTS_FILE);
}

export async function listKpiEvents(): Promise<{
  events: KpiEvent[];
  storageBackend: 'supabase' | 'local';
}> {
  const local = await readJsonSafe<KpiEvent[]>('kpi-events.json', []);
  const { client } = await resolveSupabaseForSync();

  if (client) {
    try {
      const { data, error } = await client
        .from('kpi_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (!error && Array.isArray(data)) {
        if (data.length > 0) {
          const mapped: KpiEvent[] = data.map((r: any) => ({
            id: String(r.id),
            founderId: r.founder_id === 'arun' ? 'arun' : 'titas',
            actionType: r.action_type as KpiActionType,
            leadId: r.lead_id || undefined,
            leadEmail: r.lead_email || undefined,
            companyName: r.company_name || undefined,
            brandId: (r.brand_id as BrandId) || 'egostix_media',
            metadata: r.metadata || {},
            createdAt: r.created_at,
          }));
          await writeLocalEvents(mapped);
          return { events: mapped, storageBackend: 'supabase' };
        } else if (local.length > 0) {
          await client.from('kpi_events').upsert(
            local.map((e) => ({
              id: ensureUuid(e.id),
              founder_id: e.founderId,
              action_type: e.actionType,
              lead_id: e.leadId ? ensureUuid(e.leadId) : null,
              lead_email: e.leadEmail?.toLowerCase() || null,
              company_name: e.companyName || null,
              brand_id: e.brandId,
              metadata: e.metadata || {},
              created_at: e.createdAt,
            })),
            { onConflict: 'id' }
          );
          return { events: local, storageBackend: 'supabase' };
        }
        return { events: local, storageBackend: 'supabase' };
      }
    } catch {
      // Fallback to local
    }
  }

  return { events: local, storageBackend: 'local' };
}

export async function recordKpiEvent(input: {
  founderId: 'arun' | 'titas';
  actionType: KpiActionType;
  leadId?: string;
  leadEmail?: string;
  companyName?: string;
  brandId?: BrandId;
  metadata?: Record<string, unknown>;
}): Promise<KpiEvent> {
  const event: KpiEvent = {
    id: crypto.randomUUID(),
    founderId: input.founderId,
    actionType: input.actionType,
    leadId: input.leadId,
    leadEmail: input.leadEmail?.toLowerCase().trim(),
    companyName: input.companyName?.trim(),
    brandId: input.brandId || 'egostix_media',
    metadata: input.metadata || {},
    createdAt: new Date().toISOString(),
  };

  const local = await readJsonSafe<KpiEvent[]>('kpi-events.json', []);
  local.unshift(event);
  await writeLocalEvents(local.slice(0, 500));

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('kpi_events').insert({
        id: event.id,
        founder_id: event.founderId,
        action_type: event.actionType,
        lead_id: event.leadId ? ensureUuid(event.leadId) : null,
        lead_email: event.leadEmail || null,
        company_name: event.companyName || null,
        brand_id: event.brandId,
        metadata: event.metadata || {},
        created_at: event.createdAt,
      });
    } catch {
      // Local JSON already saved
    }
  }

  return event;
}

export async function computeKpiSnapshot(): Promise<KpiSnapshot> {
  const [leads, sentHistory, followups, folders, campaigns, accounts, inboxMessages, eventsResult] =
    await Promise.all([
      readJsonSafe<Lead[]>('leads.json', []),
      readJsonSafe<any[]>('sent-history.json', []),
      readJsonSafe<any[]>('followups.json', []),
      readJsonSafe<any[]>('folders.json', []),
      listCampaigns(),
      listAccounts(),
      readJsonSafe<any[]>('inbound-emails.json', []),
      listKpiEvents(),
    ]);

  const events = eventsResult.events;

  // Lead & Funnel math
  const totalLeads = leads.length;
  const emailReadyLeads = leads.filter((l) => Boolean(l.email && l.email.includes('@')));
  const emailReadyCount = emailReadyLeads.length;
  const dmOnlyCount = totalLeads - emailReadyCount;
  const emailReadyRatio =
    totalLeads > 0 ? Math.round((emailReadyCount / totalLeads) * 100) : 0;

  const avgIcpScore =
    totalLeads > 0
      ? Math.round(leads.reduce((sum, l) => sum + (l.score || 0), 0) / totalLeads)
      : 0;

  const sentLeadsCount = emailReadyLeads.filter(
    (l) => l.status === 'sent' || l.status === 'replied'
  ).length;
  const repliedCount = leads.filter((l) => l.status === 'replied').length;
  const closedWonCount = leads.filter((l) => l.crmStage === 'won').length;

  const positiveReplyRate =
    sentLeadsCount > 0 ? Number(((repliedCount / sentLeadsCount) * 100).toFixed(1)) : 0;
  const conversionRate =
    repliedCount > 0 ? Number(((closedWonCount / repliedCount) * 100).toFixed(1)) : 0;

  // Accounts & Warm-Up math
  const verifiedAccs = accounts.filter((a) => a.isVerified && a.status !== 'paused');
  const avgWarmupScore =
    verifiedAccs.length > 0
      ? Math.round(
          verifiedAccs.reduce((sum, a) => sum + a.warmupScore, 0) / verifiedAccs.length
        )
      : 0;
  const totalDailyLimit = verifiedAccs.reduce((sum, a) => sum + a.dailyLimit, 0);
  const totalSentToday = verifiedAccs.reduce((sum, a) => sum + a.sentToday, 0);
  const dailyQuotaUtilization =
    totalDailyLimit > 0 ? Math.round((totalSentToday / totalDailyLimit) * 100) : 0;

  // Best Category by Reply Rate
  const catMap: Record<string, { sent: number; replied: number }> = {};
  for (const l of leads) {
    const cat = (l.rawCategory || l.sheetName || l.industry || 'General').trim();
    if (!catMap[cat]) catMap[cat] = { sent: 0, replied: 0 };
    if (l.status === 'sent' || l.status === 'replied') catMap[cat].sent += 1;
    if (l.status === 'replied') catMap[cat].replied += 1;
  }
  let bestCategory = 'N/A';
  let bestCatScore = -1;
  for (const [cat, stats] of Object.entries(catMap)) {
    const score = stats.replied * 100 + stats.sent;
    if (score > bestCatScore && stats.sent > 0) {
      bestCatScore = score;
      bestCategory = cat;
    }
  }

  // Follow-up lift
  const scheduledFollowUps = followups.filter((f) => f.status === 'scheduled').length;
  const sentFollowUps = followups.filter((f) => f.status === 'sent').length;
  const followUpReplies = followups.filter((f) => f.status === 'replied').length;
  const touch2And3Lift =
    repliedCount > 0
      ? Math.min(100, Math.round((followUpReplies / repliedCount) * 100))
      : 0;

  // Founder Split (Titas vs Arun)
  const buildFounder = (founderId: 'titas' | 'arun', name: string): FounderScorecard => {
    const owned = leads.filter((l) => (l.senderId || 'titas') === founderId);
    const emailsSent = sentHistory.filter((m) => m.senderFounder === founderId).length;
    const replies = owned.filter((l) => l.status === 'replied').length;
    const won = owned.filter((l) => l.crmStage === 'won').length;
    const denom = Math.max(emailsSent, owned.filter((l) => l.status === 'sent' || l.status === 'replied').length);
    const replyRate = denom > 0 ? Number(((replies / denom) * 100).toFixed(1)) : 0;
    return {
      founderId,
      name,
      leadsOwned: owned.length,
      emailsSent,
      replies,
      won,
      replyRate,
    };
  };

  const founderSplit = [
    buildFounder('titas', 'Titas'),
    buildFounder('arun', 'Arun Roy'),
  ];

  // Founder Collision Guard: detect if both Titas & Arun touched the same email/company
  const touchTracker = new Map<
    string,
    {
      companyName: string;
      leadEmail: string;
      founders: Set<'arun' | 'titas'>;
      lastTouchedAt: string;
    }
  >();

  const isInternalOrTestEmail = (email: string) => {
    const e = email.toLowerCase().trim();
    return (
      e.endsWith('@egostix.com') ||
      e.endsWith('@exelth.com') ||
      e.startsWith('egostix.') ||
      e === 'onboarding@resend.dev'
    );
  };

  const contactedMap: Record<
    string,
    { founder: 'arun' | 'titas'; companyName: string; leadEmail: string; at: string }
  > = {};

  const registerTouch = (
    keyRaw: string,
    founder: 'arun' | 'titas',
    companyName: string,
    leadEmail: string,
    at: string
  ) => {
    const key = keyRaw.toLowerCase().trim();
    if (!key || (leadEmail && isInternalOrTestEmail(leadEmail))) return;
    const existing = touchTracker.get(key) || {
      companyName: companyName || leadEmail,
      leadEmail,
      founders: new Set<'arun' | 'titas'>(),
      lastTouchedAt: at,
    };
    existing.founders.add(founder);
    if (new Date(at).getTime() > new Date(existing.lastTouchedAt).getTime()) {
      existing.lastTouchedAt = at;
    }
    touchTracker.set(key, existing);
    contactedMap[key] = { founder, companyName: existing.companyName, leadEmail, at: existing.lastTouchedAt };
  };

  for (const l of leads) {
    if (l.status === 'sent' || l.status === 'replied') {
      const founder = l.senderId === 'arun' ? 'arun' : 'titas';
      if (l.email) {
        registerTouch(l.email, founder, l.companyName, l.email, l.sentAt || l.repliedAt || new Date().toISOString());
      }
      if (l.companyName) {
        registerTouch(l.companyName, founder, l.companyName, l.email || '', l.sentAt || l.repliedAt || new Date().toISOString());
      }
    }
  }

  for (const m of sentHistory) {
    const founder = m.senderFounder === 'arun' ? 'arun' : 'titas';
    const toList = Array.isArray(m.to) ? m.to : [String(m.to || '')];
    for (const email of toList) {
      if (email.includes('@')) {
        registerTouch(email, founder, email, email, m.sentAt || new Date().toISOString());
      }
    }
  }

  for (const ev of events) {
    if (ev.actionType === 'email_sent' || ev.actionType === 'dm_sent') {
      const k = ev.leadEmail || ev.companyName;
      if (k) {
        registerTouch(
          k,
          ev.founderId,
          ev.companyName || ev.leadEmail || 'Unknown',
          ev.leadEmail || '',
          ev.createdAt
        );
      }
    }
  }

  const collisions: FounderCollision[] = [];
  for (const [key, item] of touchTracker.entries()) {
    if (item.founders.size > 1) {
      collisions.push({
        key,
        companyName: item.companyName,
        leadEmail: item.leadEmail,
        founders: Array.from(item.founders),
        lastTouchedAt: item.lastTouchedAt,
        reason: 'Both Titas and Arun Roy have outbound activity on this contact.',
      });
    }
  }

  // Build 7 individual feature chart datasets
  const normalizerSplit = [
    { name: 'Email-Ready', value: emailReadyCount },
    { name: 'DM-Only (No Email)', value: dmOnlyCount },
  ].filter((d) => d.value > 0);

  const pipelineIcpBuckets = [
    { bucket: '80–100 (High)', count: leads.filter((l) => (l.score || 0) >= 80).length },
    { bucket: '60–79 (Mid)', count: leads.filter((l) => (l.score || 0) >= 60 && (l.score || 0) < 80).length },
    { bucket: '<60 (Low)', count: leads.filter((l) => (l.score || 0) < 60).length },
  ];

  const accountWarmup = accounts.map((a) => ({
    account: a.email.split('@')[0],
    warmupScore: a.warmupScore,
  }));

  const accountQuota = accounts.map((a) => ({
    account: a.email.split('@')[0],
    sentToday: a.sentToday,
    remaining: Math.max(0, a.dailyLimit - a.sentToday),
  }));

  const touch1Sent = sentHistory.filter((m) => (m.touchStage || 1) === 1).length;
  const touch2Sent = followups.filter((f) => f.touchStage === 2 && f.status === 'sent').length + sentHistory.filter((m) => m.touchStage === 2).length;
  const touch3Sent = followups.filter((f) => f.touchStage === 3 && f.status === 'sent').length + sentHistory.filter((m) => m.touchStage === 3).length;
  const touch1Replies = leads.filter((l) => l.status === 'replied' && (l.touchStage || 1) === 1).length;
  const touch2Replies = followups.filter((f) => f.touchStage === 2 && f.status === 'replied').length;
  const touch3Replies = followups.filter((f) => f.touchStage === 3 && f.status === 'replied').length;

  const templateTouchStats = [
    { touch: 'Touch 1', sent: touch1Sent, replies: touch1Replies },
    { touch: 'Touch 2', sent: touch2Sent, replies: touch2Replies },
    { touch: 'Touch 3', sent: touch3Sent, replies: touch3Replies },
  ];

  const campaignPerformance = campaigns.slice(0, 8).map((c) => ({
    name: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
    emailReady: c.stats?.emailReadyLeads ?? c.stats?.totalLeads ?? 0,
    sent: c.stats?.sentCount ?? 0,
    replied: c.stats?.repliedCount ?? 0,
  }));

  const velocityBuckets: Record<string, { date: string; directSent: number; inboxReplies: number; followups: number }> = {};
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400 * 1000);
    const key = d.toISOString().slice(0, 10);
    velocityBuckets[key] = {
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      directSent: 0,
      inboxReplies: 0,
      followups: 0,
    };
  }
  for (const m of sentHistory) {
    const k = m.sentAt ? String(m.sentAt).slice(0, 10) : '';
    if (velocityBuckets[k]) velocityBuckets[k].directSent += 1;
  }
  for (const im of inboxMessages) {
    const k = im.receivedAt || im.createdAt ? String(im.receivedAt || im.createdAt).slice(0, 10) : '';
    if (velocityBuckets[k]) velocityBuckets[k].inboxReplies += 1;
  }
  for (const f of followups) {
    const k = f.nextSendAt || f.scheduledAt ? String(f.nextSendAt || f.scheduledAt).slice(0, 10) : '';
    if (velocityBuckets[k]) velocityBuckets[k].followups += 1;
  }
  const mailboxVelocity = Object.values(velocityBuckets);

  return {
    northStar: {
      positiveReplyRate,
      conversionRate,
      closedWonCount,
      sentLeadsCount,
      repliedCount,
    },
    features: {
      emailReadyRatio,
      emailReadyCount,
      dmOnlyCount,
      totalLeads,
      avgIcpScore,
      avgWarmupScore,
      verifiedAccounts: verifiedAccs.length,
      dailyQuotaUtilization,
      totalSentToday,
      totalDailyLimit,
      folderCount: folders.length,
      activeCampaigns: campaigns.filter((c) => c.status === 'active').length,
      totalCampaigns: campaigns.length,
      bestCategory,
      touch2And3Lift,
      scheduledFollowUps,
      sentFollowUps,
    },
    founderSplit,
    collisions,
    contactedMap,
    chartSeries: {
      normalizerSplit,
      pipelineIcpBuckets,
      accountWarmup,
      accountQuota,
      templateTouchStats,
      campaignPerformance,
      mailboxVelocity,
    },
    recentEvents: events.slice(0, 20),
    storageBackend: eventsResult.storageBackend,
  };
}
