import { NextResponse } from 'next/server';
import { getAgentSessionStatus } from '@/lib/agent-tracker';

export async function GET() {
  return NextResponse.json(getAgentSessionStatus());
}
