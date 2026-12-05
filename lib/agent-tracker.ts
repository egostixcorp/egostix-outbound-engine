import { readJsonFile, writeJsonFile } from './storage/file-db';

export type CodingAgentId = 'antigravity' | 'opencode' | 'chatgpt' | 'claude';
export type AgentDetectionMethod = 'x-agent-client' | 'query_param' | 'user-agent' | 'env' | 'fallback';

export interface CodingAgentMeta {
  id: CodingAgentId;
  label: string;
  iconPath: string;
}

export const CODING_AGENTS: Record<CodingAgentId, CodingAgentMeta> = {
  antigravity: {
    id: 'antigravity',
    label: 'Antigravity',
    iconPath: '/images/agents/antigravity.png',
  },
  opencode: {
    id: 'opencode',
    label: 'OpenCode',
    iconPath: '/images/agents/opencode.png',
  },
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT / Codex',
    iconPath: '/images/agents/chatgpt.png',
  },
  claude: {
    id: 'claude',
    label: 'Claude Code',
    iconPath: '/images/agents/claude.png',
  },
};

export interface AgentTraceEntry {
  id: string;
  agent: CodingAgentId;
  label: string;
  iconPath: string;
  endpoint: string;
  detectionMethod: AgentDetectionMethod;
  timestamp: string;
}

export interface AgentSessionRecord {
  agent: CodingAgentId;
  source: 'api' | 'env';
  detectionMethod: AgentDetectionMethod;
  lastEndpoint: string;
  lastSeenAt: string;
  userAgent?: string;
  recentTraces?: AgentTraceEntry[];
}

export interface AgentSessionStatus extends CodingAgentMeta {
  source: 'api' | 'env' | 'none';
  detectionMethod: AgentDetectionMethod;
  lastEndpoint: string;
  lastSeenAt: string;
  isActive: boolean;
  recentTraces: AgentTraceEntry[];
}

const AGENT_SESSION_FILE = 'agent-session.json';
const ACTIVE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function normalizeAgentId(raw?: string | null): CodingAgentId | null {
  if (!raw) return null;
  const lower = raw.toLowerCase().trim();
  if (lower.includes('antigravity') || lower.includes('gemini')) return 'antigravity';
  if (lower.includes('opencode') || lower.includes('open-code')) return 'opencode';
  if (lower.includes('chatgpt') || lower.includes('openai') || lower.includes('codex')) return 'chatgpt';
  if (lower.includes('claude') || lower.includes('anthropic')) return 'claude';
  return null;
}

export function detectAgentFromRequest(request: Request): {
  agent: CodingAgentId | null;
  method: AgentDetectionMethod | null;
} {
  const explicitHeader = request.headers.get('x-agent-client');
  const fromHeader = normalizeAgentId(explicitHeader);
  if (fromHeader) return { agent: fromHeader, method: 'x-agent-client' };

  try {
    const url = new URL(request.url);
    const fromQuery = normalizeAgentId(url.searchParams.get('agent_client'));
    if (fromQuery) return { agent: fromQuery, method: 'query_param' };
  } catch {}

  const ua = request.headers.get('user-agent');
  const fromUa = normalizeAgentId(ua);
  if (fromUa) return { agent: fromUa, method: 'user-agent' };

  return { agent: null, method: null };
}

export function detectAgentFromEnv(): CodingAgentId | null {
  if (process.env.CLAUDECODE || process.env.CLAUDE_CODE_ENTRYPOINT) return 'claude';
  if (process.env.OPENCODE || process.env.OPENCODE_SESSION) return 'opencode';
  if (process.env.CODEX_CLI || process.env.OPENAI_CODEX) return 'chatgpt';
  if (
    process.env.ANTIGRAVITY_AGENT ||
    process.env.ANTIGRAVITY_CONVERSATION_ID ||
    Object.keys(process.env).some((k) => k.startsWith('ANTIGRAVITY_'))
  ) {
    return 'antigravity';
  }
  return null;
}

export function recordAgentActivity(
  request: Request,
  endpoint: string,
  explicitAgent?: string | null
): AgentSessionRecord {
  const fromExplicit = normalizeAgentId(explicitAgent);
  const fromReq = detectAgentFromRequest(request);
  const fromEnv = detectAgentFromEnv();

  const detected: CodingAgentId =
    fromExplicit || fromReq.agent || fromEnv || 'antigravity';

  const detectionMethod: AgentDetectionMethod = fromExplicit
    ? 'x-agent-client'
    : fromReq.method
    ? fromReq.method
    : fromEnv
    ? 'env'
    : 'fallback';

  const nowIso = new Date().toISOString();
  const meta = CODING_AGENTS[detected];
  const prev = readJsonFile<AgentSessionRecord | null>(AGENT_SESSION_FILE, null);

  const traceEntry: AgentTraceEntry = {
    id: crypto.randomUUID(),
    agent: detected,
    label: meta.label,
    iconPath: meta.iconPath,
    endpoint,
    detectionMethod,
    timestamp: nowIso,
  };

  const recentTraces = [traceEntry, ...(prev?.recentTraces || [])].slice(0, 8);

  const record: AgentSessionRecord = {
    agent: detected,
    source: 'api',
    detectionMethod,
    lastEndpoint: endpoint,
    lastSeenAt: nowIso,
    userAgent: request.headers.get('user-agent') || undefined,
    recentTraces,
  };

  writeJsonFile(AGENT_SESSION_FILE, record);
  return record;
}

export function getAgentSessionStatus(): AgentSessionStatus {
  const stored = readJsonFile<AgentSessionRecord | null>(AGENT_SESSION_FILE, null);
  const envAgent = detectAgentFromEnv();

  if (stored && CODING_AGENTS[stored.agent]) {
    const meta = CODING_AGENTS[stored.agent];
    const ageMs = Date.now() - new Date(stored.lastSeenAt).getTime();
    return {
      ...meta,
      source: stored.source === 'env' ? 'env' : 'api',
      detectionMethod: stored.detectionMethod || 'fallback',
      lastEndpoint: stored.lastEndpoint,
      lastSeenAt: stored.lastSeenAt,
      isActive: !Number.isNaN(ageMs) && ageMs <= ACTIVE_WINDOW_MS,
      recentTraces: Array.isArray(stored.recentTraces) ? stored.recentTraces : [],
    };
  }

  const fallbackId: CodingAgentId = envAgent || 'antigravity';
  const meta = CODING_AGENTS[fallbackId];
  return {
    ...meta,
    source: envAgent ? 'env' : 'none',
    detectionMethod: envAgent ? 'env' : 'fallback',
    lastEndpoint: envAgent ? 'IDE Terminal' : 'Idle',
    lastSeenAt: '',
    isActive: Boolean(envAgent),
    recentTraces: [],
  };
}
