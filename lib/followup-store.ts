import { FollowUpJob, BrandId } from './types';
import { readJsonFile, writeJsonFile } from './storage/file-db';
import { resolveSupabaseForSync } from './supabase-sync';
import { getSettings } from './settings-store';
import { getBrandConfig } from './brands';

const FOLLOWUPS_FILE = 'followups.json';

async function getActiveFollowUpSupabase() {
  const settings = getSettings();
  if (settings.storageMode === 'local_only') {
    return null;
  }
  const { client } = await resolveSupabaseForSync();
  return client;
}

function toDbRow(job: FollowUpJob) {
  return {
    id: job.id,
    lead_id: job.leadId || null,
    recipient_email: job.recipientEmail.toLowerCase(),
    recipient_name: job.recipientName || null,
    company_name: job.companyName || null,
    brand_id: job.brandId,
    sender_id: job.senderId,
    from_email: job.fromEmail,
    reply_to: job.replyTo,
    touch_stage: job.touchStage,
    parent_message_id: job.parentMessageId || null,
    parent_subject: job.parentSubject,
    subject: job.subject,
    body: job.body,
    delay_days: job.delayDays,
    next_send_at: job.nextSendAt,
    status: job.status,
    cancel_reason: job.cancelReason || null,
    resend_id: job.resendId || null,
    sent_at: job.sentAt || null,
    created_at: job.createdAt,
    updated_at: job.updatedAt,
  };
}

function fromDbRow(row: any): FollowUpJob {
  return {
    id: row.id,
    leadId: row.lead_id || undefined,
    recipientEmail: row.recipient_email,
    recipientName: row.recipient_name || undefined,
    companyName: row.company_name || undefined,
    brandId: row.brand_id,
    senderId: row.sender_id,
    fromEmail: row.from_email,
    replyTo: row.reply_to,
    touchStage: row.touch_stage,
    parentMessageId: row.parent_message_id || undefined,
    parentSubject: row.parent_subject,
    subject: row.subject,
    body: row.body,
    delayDays: row.delay_days,
    nextSendAt: row.next_send_at,
    status: row.status,
    cancelReason: row.cancel_reason || undefined,
    resendId: row.resend_id || undefined,
    sentAt: row.sent_at || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readLocalJobs(): FollowUpJob[] {
  return readJsonFile<FollowUpJob[]>(FOLLOWUPS_FILE, []);
}

function writeLocalJobs(jobs: FollowUpJob[]): void {
  writeJsonFile<FollowUpJob[]>(FOLLOWUPS_FILE, jobs);
}

/**
 * List all follow-up jobs (Supabase primary, local JSON fallback).
 */
export async function getFollowUpJobs(): Promise<{ jobs: FollowUpJob[]; storage: 'supabase' | 'local' }> {
  const supabase = await getActiveFollowUpSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('follow_up_jobs')
      .select('*')
      .order('next_send_at', { ascending: true });
    if (!error && data && data.length > 0) {
      const mapped = data.map(fromDbRow);
      writeLocalJobs(mapped);
      return { jobs: mapped, storage: 'supabase' };
    }
    if (error) {
      console.error('[followup-store] Supabase select error, falling back to local:', error.message);
    }
  }
  const local = readLocalJobs().sort(
    (a, b) => new Date(a.nextSendAt).getTime() - new Date(b.nextSendAt).getTime()
  );
  return { jobs: local, storage: 'local' };
}

export interface ScheduleFollowUpInput {
  leadId?: string;
  recipientEmail: string;
  recipientName?: string;
  companyName?: string;
  brandId: BrandId | 'sandbox';
  senderId: 'arun' | 'titas';
  fromEmail: string;
  replyTo: string;
  parentMessageId?: string;
  parentSubject: string;
  parentBody: string;
  delayDays?: [number, number]; // default [3, 7]
}

/**
 * Builds contextual Touch 2 & Touch 3 follow-up bodies based on the initial Touch 1 email.
 */
function buildFollowUpContent(
  input: ScheduleFollowUpInput,
  touchStage: 2 | 3
): { subject: string; body: string } {
  const cleanSubject = input.parentSubject.replace(/^Re:\s*/i, '').trim();
  const subject = `Re: ${cleanSubject}`;
  const firstName = input.recipientName ? input.recipientName.split(' ')[0] : 'there';
  const company = input.companyName || 'your team';
  const brandCfg = getBrandConfig(input.brandId === 'sandbox' ? 'egostix_media' : input.brandId);
  const senderName = input.senderId === 'arun' ? 'Arun Roy' : 'Titas';

  if (touchStage === 2) {
    const body =
      input.brandId === 'exelth'
        ? `Hi ${firstName},\n\nFollowing up on my note below regarding ${company}'s clinic queue and patient flow.\n\nHappy to share a 90-second walkthrough of how clinics run their first 20 visits on Exelth Foundation for free.\n\nWorth a quick look this week?\n\nBest,\n${senderName}\n${brandCfg.name} • ${brandCfg.website}`
        : `Hi ${firstName},\n\nBumping my previous note in case it got buried.\n\nIf ${company} is looking to modernize its digital surface or automate internal ops, I can send over a 2-minute architecture breakdown tailored to your stack.\n\nOpen to a quick look?\n\nBest,\n${senderName}\n${brandCfg.name} • ${brandCfg.website}`;
    return { subject, body };
  }

  // Touch 3: 9-word / clean breakup follow-up
  const body = `Hi ${firstName},\n\nHaven't heard back—should I close the loop on ${company} for now?\n\nBest,\n${senderName}\n${brandCfg.name}`;
  return { subject, body };
}

/**
 * Schedules Touch 2 (+3d) and Touch 3 (+7d) automatic follow-ups after a Touch 1 email is sent.
 */
export async function scheduleFollowUpsForEmail(input: ScheduleFollowUpInput): Promise<FollowUpJob[]> {
  const settings = getSettings();
  const delays = input.delayDays || settings.followUpDelayDays || [3, 7];
  const now = new Date();
  const nowIso = now.toISOString();

  const jobs: FollowUpJob[] = ([2, 3] as const).map((stage, idx) => {
    const days = delays[idx] ?? (stage === 2 ? 3 : 7);
    const sendDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const { subject, body } = buildFollowUpContent(input, stage);

    return {
      id: crypto.randomUUID(),
      leadId: input.leadId,
      recipientEmail: input.recipientEmail.toLowerCase(),
      recipientName: input.recipientName,
      companyName: input.companyName,
      brandId: input.brandId,
      senderId: input.senderId,
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
      touchStage: stage,
      parentMessageId: input.parentMessageId,
      parentSubject: input.parentSubject,
      subject,
      body,
      delayDays: days,
      nextSendAt: sendDate.toISOString(),
      status: 'scheduled',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // Always persist locally so local auto-follow-ups never get lost
  const local = readLocalJobs();
  writeLocalJobs([...jobs, ...local]);

  const supabase = await getActiveFollowUpSupabase();
  if (supabase) {
    const { error } = await supabase.from('follow_up_jobs').insert(jobs.map(toDbRow));
    if (error) {
      console.error('[followup-store] Supabase insert error (saved locally):', error.message);
    }
  }

  return jobs;
}

/**
 * Cancels all pending/scheduled follow-ups for a recipient when they reply, bounce, or opt out.
 */
export async function cancelFollowUpsForRecipient(
  recipientEmail: string,
  reason: 'replied' | 'opted_out' | 'bounced' | 'manual' = 'replied'
): Promise<number> {
  const emailLower = recipientEmail.toLowerCase().trim();
  const nowIso = new Date().toISOString();
  const nextStatus = reason === 'replied' ? 'replied' : 'cancelled';

  const supabase = await getActiveFollowUpSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('follow_up_jobs')
      .update({
        status: nextStatus,
        cancel_reason: reason,
        updated_at: nowIso,
      })
      .eq('recipient_email', emailLower)
      .eq('status', 'scheduled')
      .select('id');

    if (error) {
      console.error('[followup-store] Supabase cancel error:', error.message);
    } else if (data && data.length > 0) {
      // Also update local cache
      const local = readLocalJobs().map((job) =>
        job.recipientEmail.toLowerCase() === emailLower && job.status === 'scheduled'
          ? { ...job, status: nextStatus as FollowUpJob['status'], cancelReason: reason, updatedAt: nowIso }
          : job
      );
      writeLocalJobs(local);
      return data.length;
    }
  }

  const local = readLocalJobs();
  let updatedCount = 0;
  const next = local.map((job) => {
    if (job.recipientEmail.toLowerCase() === emailLower && job.status === 'scheduled') {
      updatedCount++;
      return {
        ...job,
        status: nextStatus as FollowUpJob['status'],
        cancelReason: reason,
        updatedAt: nowIso,
      };
    }
    return job;
  });
  if (updatedCount > 0) writeLocalJobs(next);
  return updatedCount;
}

/**
 * Cancels a single follow-up job by ID.
 */
export async function cancelFollowUpById(jobId: string): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const supabase = await getActiveFollowUpSupabase();
  if (supabase) {
    const { error } = await supabase
      .from('follow_up_jobs')
      .update({ status: 'cancelled', cancel_reason: 'manual', updated_at: nowIso })
      .eq('id', jobId);
    if (error) {
      console.error('[followup-store] Supabase cancelById error:', error.message);
    }
  }

  const local = readLocalJobs();
  let found = false;
  const next = local.map((j) => {
    if (j.id === jobId) {
      found = true;
      return { ...j, status: 'cancelled' as const, cancelReason: 'manual', updatedAt: nowIso };
    }
    return j;
  });
  if (found) writeLocalJobs(next);
  return found || Boolean(supabase);
}

/**
 * Returns all scheduled follow-up jobs whose nextSendAt <= now (or all scheduled if forceAll=true).
 */
export async function getDueFollowUps(forceAll = false): Promise<FollowUpJob[]> {
  const nowIso = new Date().toISOString();
  const supabase = await getActiveFollowUpSupabase();
  if (supabase) {
    let query = supabase
      .from('follow_up_jobs')
      .select('*')
      .eq('status', 'scheduled')
      .order('next_send_at', { ascending: true });

    if (!forceAll) {
      query = query.lte('next_send_at', nowIso);
    }

    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      return data.map(fromDbRow);
    }
  }

  const nowMs = Date.now();
  return readLocalJobs().filter(
    (j) => j.status === 'scheduled' && (forceAll || new Date(j.nextSendAt).getTime() <= nowMs)
  );
}

/**
 * Marks a follow-up job as sent (or failed).
 */
export async function updateFollowUpJobStatus(
  jobId: string,
  status: 'sent' | 'failed',
  resendId?: string,
  errorReason?: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const supabase = await getActiveFollowUpSupabase();
  if (supabase) {
    const { error } = await supabase
      .from('follow_up_jobs')
      .update({
        status,
        resend_id: resendId || null,
        sent_at: status === 'sent' ? nowIso : null,
        cancel_reason: errorReason || null,
        updated_at: nowIso,
      })
      .eq('id', jobId);
    if (error) {
      console.error('[followup-store] Supabase updateStatus error:', error.message);
    }
  }

  const local = readLocalJobs();
  const next = local.map((j) =>
    j.id === jobId
      ? {
          ...j,
          status,
          resendId: resendId || j.resendId,
          sentAt: status === 'sent' ? nowIso : j.sentAt,
          cancelReason: errorReason || j.cancelReason,
          updatedAt: nowIso,
        }
      : j
  );
  writeLocalJobs(next);
}
