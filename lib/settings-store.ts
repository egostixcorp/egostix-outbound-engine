import { readJsonFile, writeJsonFile } from './storage/file-db';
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
    monthlyQuotaLimit: Math.max(100, Number(updates.monthlyQuotaLimit ?? current.monthlyQuotaLimit) || 3000),
    dailyBatchTarget: Math.max(1, Number(updates.dailyBatchTarget ?? current.dailyBatchTarget) || 40),
    updatedAt: new Date().toISOString(),
  };
  writeJsonFile(SETTINGS_FILE, next);
  return next;
}
