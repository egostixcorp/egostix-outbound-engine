import { cookies } from 'next/headers';
import { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/utils/supabase/server';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { Lead, DirectEmailMessage } from './types';
import { CampaignFolder, SequenceTemplateItem } from './template-store';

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
    id: l.id,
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
    updated_at: new Date().toISOString(),
  }));

  await client.from('leads').upsert(rows, { onConflict: 'email' });
}

export async function syncSentMessageToSupabase(msg: DirectEmailMessage): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;

  await client.from('sent_messages').upsert({
    id: msg.id,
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

export async function syncFolderToSupabase(folder: CampaignFolder): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;

  await client.from('campaign_folders').upsert({
    id: folder.id,
    brand_id: folder.brandId,
    name: folder.name,
    description: folder.description || '',
    industry: folder.industry || 'Tech/AI',
    updated_at: new Date().toISOString(),
  });
}

export async function deleteFolderFromSupabase(folderId: string): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;
  await client.from('campaign_folders').delete().eq('id', folderId);
}

export async function syncTemplateToSupabase(template: SequenceTemplateItem): Promise<void> {
  const { client } = await resolveSupabaseForSync();
  if (!client) return;

  await client.from('sequence_templates').upsert({
    id: template.id,
    brand_id: template.brandId,
    folder_id: template.folderId || null,
    folder_name: template.folderName || null,
    industry: template.industry,
    capital_tier: template.capitalTier,
    touch_stage: template.touchStage,
    name: template.name,
    subject: template.subject,
    body: template.body,
    is_customized: true,
    updated_at: new Date().toISOString(),
  });
}
