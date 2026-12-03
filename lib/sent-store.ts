import { DirectEmailMessage } from './types';
import { readJsonFile, writeJsonFile } from './storage/file-db';
import { syncSentMessageToSupabase } from './supabase-sync';

const SENT_HISTORY_FILE = 'sent-history.json';

export function getSentMessages(): DirectEmailMessage[] {
  return readJsonFile<DirectEmailMessage[]>(SENT_HISTORY_FILE, []);
}

export function addSentMessage(msg: DirectEmailMessage): void {
  const current = getSentMessages();
  const updated = [msg, ...current];
  writeJsonFile(SENT_HISTORY_FILE, updated);
  void syncSentMessageToSupabase(msg);
}

export function clearSentMessages(): void {
  writeJsonFile(SENT_HISTORY_FILE, []);
}
