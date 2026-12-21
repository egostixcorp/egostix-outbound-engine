import crypto from 'crypto';
import { ensureUuid, resolveSupabaseForSync } from './supabase-sync';
import { readJsonFileAsync, writeJsonFileAsync } from './storage/file-db';
import { resend, isMockKey } from './resend';
import { AccountProvider, AccountStatus, BrandId, SendingAccount } from './types';

const ACCOUNTS_FILENAME = 'accounts.json';

const SEED_ACCOUNTS: Omit<SendingAccount, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    label: 'Titas — Egostix Outreach',
    email: 'titas@outreach.egostix.com',
    provider: 'resend',
    brandId: 'egostix_media',
    domain: 'outreach.egostix.com',
    status: 'active',
    warmupScore: 88,
    dailyLimit: 75,
    sentToday: 0,
    isVerified: true,
  },
  {
    label: 'Arun — Egostix Outreach',
    email: 'arun@outreach.egostix.com',
    provider: 'resend',
    brandId: 'egostix_media',
    domain: 'outreach.egostix.com',
    status: 'warming',
    warmupScore: 62,
    dailyLimit: 35,
    sentToday: 0,
    isVerified: true,
  },
];

async function readLocalAccounts(): Promise<SendingAccount[]> {
  const parsed = await readJsonFileAsync<SendingAccount[]>(ACCOUNTS_FILENAME, []);
  if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  const now = new Date().toISOString();
  const seeded: SendingAccount[] = SEED_ACCOUNTS.map((s) => ({
    ...s,
    id: ensureUuid(s.email),
    createdAt: now,
    updatedAt: now,
  }));
  await writeLocalAccounts(seeded);
  return seeded;
}

async function writeLocalAccounts(accounts: SendingAccount[]): Promise<void> {
  await writeJsonFileAsync(ACCOUNTS_FILENAME, accounts);
}

function toDbAccountRow(a: SendingAccount) {
  return {
    id: ensureUuid(a.id),
    label: a.label,
    email: a.email.toLowerCase(),
    provider: a.provider,
    brand_id: a.brandId,
    domain: a.domain,
    status: a.status,
    warmup_score: a.warmupScore,
    daily_limit: a.dailyLimit,
    sent_today: a.sentToday,
    is_verified: a.isVerified,
    created_at: a.createdAt,
    updated_at: a.updatedAt,
  };
}

function mapRowToAccount(row: Record<string, unknown>): SendingAccount {
  return {
    id: String(row.id),
    label: String(row.label || ''),
    email: String(row.email || ''),
    provider: (row.provider as AccountProvider) || 'resend',
    brandId: row.brand_id as BrandId,
    domain: String(row.domain || ''),
    status: (row.status as AccountStatus) || 'warming',
    warmupScore: Number(row.warmup_score ?? 35),
    dailyLimit: Number(row.daily_limit ?? 20),
    sentToday: Number(row.sent_today ?? 0),
    isVerified: Boolean(row.is_verified ?? false),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function listAccounts(brandId?: BrandId): Promise<SendingAccount[]> {
  const local = await readLocalAccounts();
  const { client } = await resolveSupabaseForSync();

  if (client) {
    try {
      const { data, error } = await client
        .from('sending_accounts')
        .select('*')
        .order('created_at', { ascending: true });

      if (!error && Array.isArray(data)) {
        if (data.length > 0) {
          const remote = data.map((r) => mapRowToAccount(r as Record<string, unknown>));
          await writeLocalAccounts(remote);
          return brandId ? remote.filter((a) => a.brandId === brandId) : remote;
        } else if (local.length > 0) {
          await client
            .from('sending_accounts')
            .upsert(local.map(toDbAccountRow), { onConflict: 'email' });
        }
      }
    } catch {
      // Fallback to local JSON
    }
  }

  return brandId ? local.filter((a) => a.brandId === brandId) : local;
}

export async function createAccount(input: {
  label: string;
  email: string;
  provider: AccountProvider;
  brandId: BrandId;
  dailyLimit?: number;
}): Promise<SendingAccount> {
  const now = new Date().toISOString();
  const cleanEmail = input.email.trim().toLowerCase();
  const domain = cleanEmail.split('@')[1] || 'outreach.egostix.com';

  const account: SendingAccount = {
    id: crypto.randomUUID(),
    label: input.label.trim(),
    email: cleanEmail,
    provider: input.provider,
    brandId: input.brandId,
    domain,
    status: 'warming',
    warmupScore: input.provider === 'resend' ? 40 : 25,
    dailyLimit: input.dailyLimit ?? 20,
    sentToday: 0,
    isVerified: input.provider === 'resend',
    createdAt: now,
    updatedAt: now,
  };

  const local = await readLocalAccounts();
  local.push(account);
  await writeLocalAccounts(local);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client
        .from('sending_accounts')
        .upsert(toDbAccountRow(account), { onConflict: 'email' });
    } catch {
      // Local JSON already saved
    }
  }

  return account;
}

export async function updateAccount(
  id: string,
  patch: Partial<Pick<SendingAccount, 'status' | 'dailyLimit' | 'warmupScore' | 'isVerified'>>
): Promise<SendingAccount | null> {
  const now = new Date().toISOString();
  const local = await readLocalAccounts();
  const idx = local.findIndex((a) => a.id === id || ensureUuid(a.id) === id);
  let updated: SendingAccount | null = null;

  if (idx !== -1) {
    updated = { ...local[idx], ...patch, updatedAt: now };
    local[idx] = updated;
    await writeLocalAccounts(local);
  }

  const { client } = await resolveSupabaseForSync();
  if (client && updated) {
    try {
      await client
        .from('sending_accounts')
        .update({
          status: updated.status,
          daily_limit: updated.dailyLimit,
          warmup_score: updated.warmupScore,
          is_verified: updated.isVerified,
          updated_at: now,
        })
        .eq('id', ensureUuid(id));
    } catch {
      // Local JSON already updated
    }
  }

  return updated;
}

export async function deleteAccount(id: string): Promise<boolean> {
  const local = await readLocalAccounts();
  const filtered = local.filter((a) => a.id !== id && ensureUuid(a.id) !== id);
  await writeLocalAccounts(filtered);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('sending_accounts').delete().eq('id', ensureUuid(id));
    } catch {
      // Local JSON already updated
    }
  }

  return filtered.length < local.length;
}

export async function syncAccountsWithResendDomains(): Promise<{
  accounts: SendingAccount[];
  verifiedDomains: string[];
}> {
  const verifiedSet = new Set<string>();

  if (!isMockKey) {
    try {
      const response = await resend.domains.list();
      if ((response.error?.name as string) === 'restricted_api_key') {
        verifiedSet.add('outreach.egostix.com');
      } else if (response.data && Array.isArray((response.data as any).data)) {
        for (const d of (response.data as any).data) {
          if (d?.name && d?.status === 'verified') {
            verifiedSet.add(String(d.name).toLowerCase());
          }
        }
      }
    } catch {
      // Keep existing state if Resend API fails
    }
  }

  const local = await listAccounts();
  const now = new Date().toISOString();
  let anyChanged = false;
  const changedAccounts: SendingAccount[] = [];

  const updatedList = local.map((acc) => {
    if (acc.provider !== 'resend') return acc;
    const isVerified = verifiedSet.has(acc.domain.toLowerCase());
    const nextStatus: AccountStatus = isVerified
      ? acc.status === 'paused'
        ? 'active'
        : acc.status
      : 'paused';
    if (acc.isVerified === isVerified && acc.status === nextStatus) {
      return acc;
    }
    anyChanged = true;
    const updatedAcc: SendingAccount = {
      ...acc,
      isVerified,
      status: nextStatus,
      updatedAt: now,
    };
    changedAccounts.push(updatedAcc);
    return updatedAcc;
  });

  if (anyChanged) {
    await writeLocalAccounts(updatedList);

    const { client } = await resolveSupabaseForSync();
    if (client && changedAccounts.length > 0) {
      try {
        await client
          .from('sending_accounts')
          .upsert(changedAccounts.map(toDbAccountRow), { onConflict: 'email' });
      } catch {
        // Local JSON already updated
      }
    }
  }

  return {
    accounts: updatedList,
    verifiedDomains: Array.from(verifiedSet),
  };
}
