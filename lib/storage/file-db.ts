import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const DATA_DIR =
  process.env.VERCEL === '1'
    ? path.join('/tmp', 'egostix-data')
    : BUNDLED_DATA_DIR;

/**
 * Recursively removes volatile timestamp keys so read-time caches don't rewrite identical data.
 */
export function stripVolatileTimestamps(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripVolatileTimestamps);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      if (k === 'updatedAt' || k === 'updated_at') continue;
      out[k] = stripVolatileTimestamps((value as Record<string, unknown>)[k]);
    }
    return out;
  }
  return value;
}

function isContentEqualIgnoringTimestamps(filePath: string, nextData: unknown): boolean {
  try {
    if (!fs.existsSync(filePath)) return false;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return false;
    const existing = JSON.parse(raw);
    return (
      JSON.stringify(stripVolatileTimestamps(existing)) ===
      JSON.stringify(stripVolatileTimestamps(nextData))
    );
  } catch {
    return false;
  }
}

async function isContentEqualIgnoringTimestampsAsync(
  filePath: string,
  nextData: unknown
): Promise<boolean> {
  try {
    const raw = await fsPromises.readFile(filePath, 'utf-8');
    if (!raw.trim()) return false;
    const existing = JSON.parse(raw);
    return (
      JSON.stringify(stripVolatileTimestamps(existing)) ===
      JSON.stringify(stripVolatileTimestamps(nextData))
    );
  } catch {
    return false;
  }
}

/**
 * Ensures the writable data directory exists synchronously
 */
export function ensureDataDir(): string {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return DATA_DIR;
}

function resolveReadablePathSync(filename: string): string | null {
  const primary = path.join(DATA_DIR, filename);
  if (fs.existsSync(primary)) return primary;

  if (DATA_DIR !== BUNDLED_DATA_DIR) {
    const bundled = path.join(BUNDLED_DATA_DIR, filename);
    if (fs.existsSync(bundled)) return bundled;
  }
  return null;
}

/**
 * Reads a JSON data file synchronously from writable data dir (with bundled data/ fallback on Vercel)
 */
export function readJsonFile<T>(filename: string, defaultValue: T): T {
  try {
    const readable = resolveReadablePathSync(filename);
    if (!readable) {
      writeJsonFile(filename, defaultValue);
      return defaultValue;
    }
    const raw = fs.readFileSync(readable, 'utf8');
    if (!raw.trim()) {
      return defaultValue;
    }
    return JSON.parse(raw) as T;
  } catch (error) {
    console.error(`[file-db] Error reading ${filename}:`, error);
    return defaultValue;
  }
}

/**
 * Writes a JSON data file atomically (skips write if content excluding updatedAt is identical)
 */
export function writeJsonFile<T>(filename: string, data: T): void {
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, filename);
    if (isContentEqualIgnoringTimestamps(filePath, data)) {
      return;
    }
    const tempPath = `${filePath}.tmp.${Date.now()}`;
    const serialized = JSON.stringify(data, null, 2);

    fs.writeFileSync(tempPath, serialized, 'utf8');
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    console.warn(`[file-db] Non-fatal write error for ${filename}:`, error);
  }
}

/**
 * Async JSON read checking writable DATA_DIR first, then bundled data/ on Vercel
 */
export async function readJsonFileAsync<T>(filename: string, defaultValue: T): Promise<T> {
  const candidates =
    DATA_DIR !== BUNDLED_DATA_DIR
      ? [path.join(DATA_DIR, filename), path.join(BUNDLED_DATA_DIR, filename)]
      : [path.join(DATA_DIR, filename)];

  for (const filePath of candidates) {
    try {
      const raw = await fsPromises.readFile(filePath, 'utf-8');
      if (raw.trim()) {
        return JSON.parse(raw) as T;
      }
    } catch {
      // Try next candidate
    }
  }
  return defaultValue;
}

/**
 * Async atomic JSON write (skips write if content excluding updatedAt is identical; non-fatal on EROFS)
 */
export async function writeJsonFileAsync<T>(filename: string, data: T): Promise<void> {
  try {
    await fsPromises.mkdir(DATA_DIR, { recursive: true });
    const filePath = path.join(DATA_DIR, filename);
    if (await isContentEqualIgnoringTimestampsAsync(filePath, data)) {
      return;
    }
    const tempPath = `${filePath}.tmp.${Date.now()}`;
    await fsPromises.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    await fsPromises.rename(tempPath, filePath);
  } catch (error) {
    console.warn(`[file-db] Non-fatal async write error for ${filename}:`, error);
  }
}
