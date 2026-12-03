import { cookies } from 'next/headers';
import { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/utils/supabase/server';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { Lead, DirectEmailMessage } from './types';
import { CampaignFolder, SequenceTemplateItem, getFolderTemplateKey } from './template-store';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function ensureUuid(id?: string): string {
  return id && UUID_REGEX.test(id) ? id : crypto.randomUUID();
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

  const rows = leads.map((l) => ({
    id: ensureUuid(l.id),
    cin: l.cin || null,
    company_name: l.companyName,
    founder_name: l.founderName,
    email: l.email.toLowerCase(),
    domain: l.domain || null,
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
  }));

  await client.from('leads').upsert(rows, { onConflict: 'email' });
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
    email: row.email,
    domain: row.domain || undefined,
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
  await client.from('leads').delete().neq('email', '');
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

  await client.from('campaign_folders').upsert({
    id: ensureUuid(folder.id),
    brand_id: folder.brandId,
    name: folder.name,
    description: folder.description || '',
    industry: folder.industry || 'Tech/AI',
  });
}

export async function deleteFolderFromSupabase(folderId: string): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client || !UUID_REGEX.test(folderId)) return;
  await client.from('campaign_folders').delete().eq('id', folderId);
}

export async function syncTemplateToSupabase(template: SequenceTemplateItem): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client || !template.folderId || !UUID_REGEX.test(template.folderId)) return;

  await client.from('sequence_templates').upsert(
    {
      id: ensureUuid(template.id),
      brand_id: template.brandId,
      folder_id: template.folderId,
      folder_name: template.folderName || null,
      industry: template.industry,
      capital_tier: template.capitalTier,
      touch_stage: template.touchStage,
      name: template.name,
      subject: template.subject,
      body: template.body,
      is_customized: true,
    },
    { onConflict: 'brand_id,folder_id,touch_stage' }
  );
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
