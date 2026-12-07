import fs from 'fs';
import path from 'path';

const DATA_DIR =
  process.env.VERCEL === '1'
    ? path.join('/tmp', 'egostix-data')
    : path.join(process.cwd(), 'data');

/**
 * Ensures the data/ directory exists synchronously
 */
export function ensureDataDir(): string {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return DATA_DIR;
}

/**
 * Reads a JSON data file from data/<filename>, or returns defaultValue if not found / corrupted
 */
export function readJsonFile<T>(filename: string, defaultValue: T): T {
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) {
      writeJsonFile(filename, defaultValue);
      return defaultValue;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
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
 * Writes a JSON data file atomically to data/<filename>
 */
export function writeJsonFile<T>(filename: string, data: T): void {
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, filename);
    const tempPath = `${filePath}.tmp.${Date.now()}`;
    const serialized = JSON.stringify(data, null, 2);
    
    // Write to temp file then rename for atomic write
    fs.writeFileSync(tempPath, serialized, 'utf8');
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    console.error(`[file-db] Error writing ${filename}:`, error);
  }
}
