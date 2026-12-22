import crypto from 'crypto';
import { cookies } from 'next/headers';
import { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/utils/supabase/server';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { Lead, DirectEmailMessage } from './types';
import { CampaignFolder, SequenceTemplateItem, getFolderTemplateKey } from './template-store';
import { inferLeadSource } from './lead-source';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ensureUuid(id?: string): string {
  if (id && UUID_REGEX.test(id)) return id;
  if (id && id.trim()) {
    const hash = crypto.createHash('sha256').update(id.trim()).digest('hex');
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
  }
  return crypto.randomUUID();
}

/**
 * Resolves a Supabase client that carries the current user's auth session (if in a Next.js request)
 * or falls back to the server-side Supabase client.
 */
export async function resolveSupabaseForSync(): Promise<{
  client: SupabaseClient | null;
  authenticatedUserEmail: string | null;
}> {
  if (!isSupabaseConfigured()) {
    return { client: null, authenticatedUserEmail: null };
  }

  try {
    const cookieStore = await cookies();
    const ssrClient = createServerSupabase(cookieStore);
    const { data } = await ssrClient.auth.getUser();
    if (data?.user) {
      return { client: ssrClient, authenticatedUserEmail: data.user.email || null };
    }
  } catch {
    // Outside request context or no cookies available
  }

  return { client: getSupabaseClient(), authenticatedUserEmail: null };
}

export async function syncLeadsToSupabase(leads: Lead[]): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client || leads.length === 0) return;

  const toDbRow = (l: Lead) => ({
    id: ensureUuid(l.id),
    cin: l.cin || null,
    company_name: l.companyName,
    founder_name: l.founderName,
    email: l.email ? l.email.toLowerCase() : null,
    domain: l.domain || null,
    phone: l.phone || null,
    website: l.website || null,
    social_handle: l.socialHandle || null,
    locality: l.locality || null,
    raw_category: l.rawCategory || null,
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
    industry: l.industry,
    brand_id: l.brandId,
    nic_code: l.nicCode || null,
    state_code: l.stateCode || null,
    roc_name: l.rocName || null,
    authorized_capital: l.authorizedCapital || 0,
    capital_tier: l.capitalTier || '<10L',
    score: l.score || 50,
    status: l.status,
    touch_stage: l.touchStage || 1,
    sender_id: l.senderId || 'titas',
    sent_at: l.sentAt || null,
    replied_at: l.repliedAt || null,
  });

  const emailMap = new Map<string, ReturnType<typeof toDbRow>>();
  for (const l of leads) {
    if (l.email?.trim()) {
      const row = toDbRow(l);
      emailMap.set(row.email as string, row);
    }
  }
  const emailRows = Array.from(emailMap.values());

  const socialMap = new Map<string, ReturnType<typeof toDbRow>>();
  for (const l of leads) {
    if (!l.email?.trim()) {
      const row = toDbRow(l);
      socialMap.set(row.id, row);
    }
  }
  const socialRows = Array.from(socialMap.values());

  if (emailRows.length > 0) {
    const emails = emailRows.map((r) => r.email as string);
    const { data: existing } = await client
      .from('leads')
      .select('id, email')
      .in('email', emails);

    if (existing && existing.length > 0) {
      const existingIdByEmail = new Map<string, string>(
        existing.map((e: { id: string; email: string }) => [e.email.toLowerCase(), e.id])
      );
      for (const row of emailRows) {
        const existingId = existingIdByEmail.get(row.email as string);
        if (existingId) {
          row.id = existingId;
        }
      }
    }

    const { error } = await client.from('leads').upsert(emailRows, { onConflict: 'id' });
    if (error) {
      console.error('[supabase-sync] syncLeadsToSupabase (emailRows) error:', error.message);
      throw new Error(`Supabase leads sync failed: ${error.message}`);
    }
  }
  if (socialRows.length > 0) {
    const { error } = await client.from('leads').upsert(socialRows, { onConflict: 'id' });
    if (error) {
      console.error('[supabase-sync] syncLeadsToSupabase (socialRows) error:', error.message);
      throw new Error(`Supabase leads sync failed: ${error.message}`);
    }
  }
}

export async function fetchLeadsFromSupabase(): Promise<Lead[] | null> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return null;

  const { data, error } = await client
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) return null;

  return data.map((row: any) => ({
    id: row.id,
    cin: row.cin || '',
    companyName: row.company_name,
    founderName: row.founder_name,
    email: row.email || '',
    domain: row.domain || undefined,
    phone: row.phone || undefined,
    website: row.website || undefined,
    socialHandle: row.social_handle || undefined,
    locality: row.locality || undefined,
    rawCategory: row.raw_category || undefined,
    sourceNotes: row.source_notes || undefined,
    signalGap: row.signal_gap || undefined,
    recommendedOffer: row.recommended_offer || undefined,
    pitchAngle: row.pitch_angle || undefined,
    contactChannel: row.contact_channel || (row.email ? 'email_ready' : 'social_dm_only'),
    leadSource: inferLeadSource({
      leadSource: row.lead_source,
      sourceNotes: row.source_notes,
      importFileName: row.import_file_name,
      sheetName: row.raw_category,
    }),
    googleRating:
      row.google_rating !== null && row.google_rating !== undefined
        ? Number(row.google_rating)
        : undefined,
    googleReviewsCount:
      row.google_reviews_count !== null && row.google_reviews_count !== undefined
        ? Number(row.google_reviews_count)
        : undefined,
    googleMapsUri: row.google_maps_uri || undefined,
    mapLat:
      row.map_lat !== null && row.map_lat !== undefined ? Number(row.map_lat) : undefined,
    mapLng:
      row.map_lng !== null && row.map_lng !== undefined ? Number(row.map_lng) : undefined,
    importBatchId: row.import_batch_id || undefined,
    importFileName: row.import_file_name || undefined,
    importedAt: row.imported_at || undefined,
    crmStage: row.crm_stage || 'new',
    activities: Array.isArray(row.activities) ? row.activities : [],
    industry: row.industry,
    brandId: row.brand_id,
    nicCode: row.nic_code || '',
    stateCode: row.state_code || '',
    rocName: row.roc_name || '',
    authorizedCapital: Number(row.authorized_capital || 0),
    capitalTier: row.capital_tier || '<10L',
    score: Number(row.score || 50),
    status: row.status,
    touchStage: row.touch_stage || 1,
    senderId: row.sender_id || 'titas',
    sentAt: row.sent_at || undefined,
    repliedAt: row.replied_at || undefined,
  }));
}

export async function deleteAllLeadsInSupabase(): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;
  await client.from('leads').delete().not('id', 'is', null);
}

export async function syncSentMessageToSupabase(msg: DirectEmailMessage): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;

  await client.from('sent_messages').upsert({
    id: ensureUuid(msg.id),
    resend_id: msg.resendId || null,
    from_email: msg.from,
    to_emails: msg.to,
    reply_to: msg.replyTo,
    subject: msg.subject,
    body: msg.body,
    format: msg.format,
    status: msg.status,
    brand_id: msg.brandId,
    sender_founder: msg.senderFounder,
    sent_at: msg.sentAt,
  });
}

export async function fetchSentMessagesFromSupabase(): Promise<DirectEmailMessage[] | null> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return null;

  const { data, error } = await client
    .from('sent_messages')
    .select('*')
    .order('sent_at', { ascending: false });

  if (error || !data) return null;

  return data.map((row: any) => ({
    id: row.id,
    resendId: row.resend_id || undefined,
    from: row.from_email,
    to: row.to_emails || [],
    replyTo: row.reply_to || '',
    subject: row.subject,
    body: row.body,
    format: row.format || 'plain',
    status: row.status || 'sent',
    sentAt: row.sent_at,
    brandId: row.brand_id || 'egostix_media',
    senderFounder: row.sender_founder || 'titas',
  }));
}

export async function syncFolderToSupabase(folder: CampaignFolder): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;

  const { error } = await client.from('campaign_folders').upsert({
    id: ensureUuid(folder.id),
    brand_id: folder.brandId,
    name: folder.name,
    description: folder.description || '',
    industry: folder.industry || 'Tech/AI',
  });
  if (error) {
    console.error('[supabase-sync] syncFolderToSupabase error:', error.message);
    throw new Error(`Supabase folder sync failed: ${error.message}`);
  }
}

export async function deleteFolderFromSupabase(folderId: string): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client || !folderId) return;
  const { error } = await client.from('campaign_folders').delete().eq('id', ensureUuid(folderId));
  if (error) {
    console.error('[supabase-sync] deleteFolderFromSupabase error:', error.message);
    throw new Error(`Supabase folder delete failed: ${error.message}`);
  }
}

export async function syncTemplateToSupabase(template: SequenceTemplateItem): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client || !template.folderId) return;

  const { error } = await client.from('sequence_templates').upsert(
    {
      id: ensureUuid(template.id),
      brand_id: template.brandId,
      folder_id: ensureUuid(template.folderId),
      folder_name: template.folderName || null,
      industry: template.industry || 'Tech/AI',
      capital_tier: template.capitalTier || '>=10L',
      touch_stage: template.touchStage,
      name: template.name || template.subject || `Touch ${template.touchStage}`,
      subject: template.subject || '',
      body: template.body || '',
      is_customized: true,
    },
    { onConflict: 'brand_id,folder_id,touch_stage' }
  );
  if (error) {
    console.error('[supabase-sync] syncTemplateToSupabase error:', error.message);
    throw new Error(`Supabase template sync failed: ${error.message}`);
  }
}

export async function fetchTemplatesAndFoldersFromSupabase(): Promise<{
  folders: CampaignFolder[];
  templates: Record<string, SequenceTemplateItem>;
} | null> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return null;

  const [foldersRes, templatesRes] = await Promise.all([
    client.from('campaign_folders').select('*').order('created_at', { ascending: true }),
    client.from('sequence_templates').select('*').order('touch_stage', { ascending: true }),
  ]);

  if (foldersRes.error || templatesRes.error) return null;

  const folders: CampaignFolder[] = (foldersRes.data || []).map((row: any) => ({
    id: row.id,
    brandId: row.brand_id,
    name: row.name,
    description: row.description || '',
    industry: row.industry || 'Tech/AI',
    createdAt: row.created_at,
  }));

  const templates: Record<string, SequenceTemplateItem> = {};
  for (const row of templatesRes.data || []) {
    const key = getFolderTemplateKey(row.brand_id, row.folder_id, row.touch_stage);
    templates[key] = {
      id: key,
      brandId: row.brand_id,
      folderId: row.folder_id,
      folderName: row.folder_name || undefined,
      industry: row.industry,
      capitalTier: row.capital_tier || '>=10L',
      touchStage: row.touch_stage,
      name: row.name,
      subject: row.subject,
      body: row.body,
      isCustomized: row.is_customized,
    };
  }

  return { folders, templates };
}
