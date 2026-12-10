import { NextResponse } from 'next/server';
import { getAgentSessionStatus } from '@/lib/agent-tracker';

function detectSurveyingAgent(request: Request) {
  const ua = (request.headers.get('user-agent') || '').toLowerCase();
  const url = new URL(request.url);
  const isWebdriver = url.searchParams.get('webdriver') === '1';

  if (ua.includes('claude')) {
    return { id: 'claude' as const, label: 'Claude Desktop' };
  }
  if (ua.includes('chatgpt') || ua.includes('openai')) {
    return { id: 'chatgpt' as const, label: 'ChatGPT' };
  }
  if (ua.includes('antigravity')) {
    return { id: 'antigravity' as const, label: 'Antigravity' };
  }
  if (ua.includes('openpipe')) {
    return { id: 'openpipe' as const, label: 'OpenPipe' };
  }
  if (
    isWebdriver ||
    ua.includes('playwright') ||
    ua.includes('puppeteer') ||
    ua.includes('headlesschrome')
  ) {
    return { id: 'antigravity' as const, label: 'Browser Control' };
  }
  return null;
}

export async function GET(request: Request) {
  const status = getAgentSessionStatus();
  if (status.isActive) {
    return NextResponse.json(status);
  }

  const surveying = detectSurveyingAgent(request);
  if (surveying) {
    return NextResponse.json({
      ...status,
      id: surveying.id,
      label: surveying.label,
      iconPath: `/images/agents/${surveying.id}.png`,
      isActive: true,
      detectionMethod: 'browser-survey',
      lastEndpoint: 'Surveying Website',
      lastSeenAt: new Date().toISOString(),
    });
  }

  return NextResponse.json(status);
}
