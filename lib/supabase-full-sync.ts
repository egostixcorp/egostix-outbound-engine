import { ensureUuid, resolveSupabaseForSync } from './supabase-sync';
import { getSettings, toDbSettingsRow } from './settings-store';
import { inferLeadSource } from './lead-source';
import { readJsonFileAsync } from './storage/file-db';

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
    if (step.key === 'app_settings') {
      counts.app_settings = 1;
      continue;
    }
    const data = await readJsonArrayOrObject(step.file);
    if (Array.isArray(data)) counts[step.key] = data.length;
    else if (data && typeof data === 'object') counts[step.key] = Object.keys(data).length;
  }
  return counts;
}

export async function auditSupabaseCounts(): Promise<{
  connected: boolean;
  local: Record<SyncTableKey, number>;
  supabase: Record<SyncTableKey, number | null>;
}> {
  const local = await getLocalCounts();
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

  const { client } = await resolveSupabaseForSync();
  if (!client) {
    return { connected: false, local, supabase: supabaseCounts };
  }

  for (const step of SYNC_STEPS) {
    try {
      const { count, error } = await client
        .from(step.table)
        .select('*', { count: 'exact', head: true });
      supabaseCounts[step.key] = error ? null : (count ?? 0);
    } catch {
      supabaseCounts[step.key] = null;
    }
  }

  return { connected: true, local, supabase: supabaseCounts };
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
  if (!raw) {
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
