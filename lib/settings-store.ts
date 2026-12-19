import { readJsonFile, writeJsonFile } from './storage/file-db';
import { resolveSupabaseForSync } from './supabase-sync';
import { AppSettings, DEFAULT_SETTINGS } from './types';

export type { AppSettings };
export { DEFAULT_SETTINGS };

const SETTINGS_FILE = 'settings.json';

export function getSettings(): AppSettings {
  const stored = readJsonFile<Partial<AppSettings>>(SETTINGS_FILE, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    followUpDelayDays:
      Array.isArray(stored.followUpDelayDays) && stored.followUpDelayDays.length === 2
        ? [
            Math.max(1, Number(stored.followUpDelayDays[0]) || 3),
            Math.max(2, Number(stored.followUpDelayDays[1]) || 7),
          ]
        : DEFAULT_SETTINGS.followUpDelayDays,
  };
}

export function updateSettings(updates: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const next: AppSettings = {
    ...current,
    ...updates,
    monthlyQuotaLimit: Math.max(
      100,
      Number(updates.monthlyQuotaLimit ?? current.monthlyQuotaLimit) || 3000
    ),
    dailyBatchTarget: Math.max(
      1,
      Number(updates.dailyBatchTarget ?? current.dailyBatchTarget) || 40
    ),
    updatedAt: new Date().toISOString(),
  };
  writeJsonFile(SETTINGS_FILE, next);
  return next;
}

export function toDbSettingsRow(s: AppSettings) {
  return {
    id: 'default',
    storage_mode: s.storageMode,
    auto_follow_up_enabled: s.autoFollowUpEnabled,
    auto_process_local_follow_ups: s.autoProcessLocalFollowUps,
    follow_up_delay_days: s.followUpDelayDays,
    default_sandbox_mode: s.defaultSandboxMode,
    default_dry_run: s.defaultDryRun,
    monthly_quota_limit: s.monthlyQuotaLimit,
    daily_batch_target: s.dailyBatchTarget,
    default_pipeline_view: s.defaultPipelineView,
    default_mailbox_preview: s.defaultMailboxPreview,
    default_template_preview: s.defaultTemplatePreview,
    enforce_warmup_limits: s.enforceWarmupLimits ?? true,
    auto_sync_resend_domains: s.autoSyncResendDomains ?? true,
    default_overview_range: s.defaultOverviewRange ?? '30d',
    default_campaign_auto_follow_up: s.defaultCampaignAutoFollowUp ?? true,
    updated_at: s.updatedAt || new Date().toISOString(),
  };
}

function mapRowToSettings(row: Record<string, unknown>): AppSettings {
  return {
    storageMode: row.storage_mode === 'local_only' ? 'local_only' : 'auto',
    autoFollowUpEnabled: Boolean(row.auto_follow_up_enabled ?? true),
    autoProcessLocalFollowUps: Boolean(row.auto_process_local_follow_ups ?? true),
    followUpDelayDays:
      Array.isArray(row.follow_up_delay_days) && row.follow_up_delay_days.length === 2
        ? [
            Math.max(1, Number(row.follow_up_delay_days[0]) || 3),
            Math.max(2, Number(row.follow_up_delay_days[1]) || 7),
          ]
        : [3, 7],
    defaultSandboxMode: Boolean(row.default_sandbox_mode ?? false),
    defaultDryRun: Boolean(row.default_dry_run ?? false),
    monthlyQuotaLimit: Number(row.monthly_quota_limit ?? 3000),
    dailyBatchTarget: Number(row.daily_batch_target ?? 40),
    defaultPipelineView:
      (row.default_pipeline_view as AppSettings['defaultPipelineView']) || 'excel',
    defaultMailboxPreview: Boolean(row.default_mailbox_preview ?? true),
    defaultTemplatePreview:
      (row.default_template_preview as AppSettings['defaultTemplatePreview']) || 'text',
    enforceWarmupLimits: Boolean(row.enforce_warmup_limits ?? true),
    autoSyncResendDomains: Boolean(row.auto_sync_resend_domains ?? true),
    defaultOverviewRange:
      (row.default_overview_range as AppSettings['defaultOverviewRange']) || '30d',
    defaultCampaignAutoFollowUp: Boolean(row.default_campaign_auto_follow_up ?? true),
    updatedAt: row.updated_at ? String(row.updated_at) : new Date().toISOString(),
  };
}

export async function getSettingsWithSupabaseSync(): Promise<AppSettings> {
  const local = getSettings();
  if (local.storageMode === 'local_only') return local;

  const { client } = await resolveSupabaseForSync();
  if (!client) return local;

  try {
    const { data, error } = await client
      .from('app_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (!error && data) {
      const mapped = mapRowToSettings(data as Record<string, unknown>);
      writeJsonFile(SETTINGS_FILE, mapped);
      return mapped;
    } else if (!error && !data) {
      await client
        .from('app_settings')
        .upsert(toDbSettingsRow(local), { onConflict: 'id' });
    }
  } catch {
    // Fallback to local JSON if app_settings migration is not yet applied
  }

  return local;
}

export async function updateSettingsWithSupabaseSync(
  updates: Partial<AppSettings>
): Promise<AppSettings> {
  const next = updateSettings(updates);
  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client
        .from('app_settings')
        .upsert(toDbSettingsRow(next), { onConflict: 'id' });
    } catch {
      // Local JSON already updated
    }
  }
  return next;
}
