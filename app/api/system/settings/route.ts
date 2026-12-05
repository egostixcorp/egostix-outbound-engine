import { NextResponse } from 'next/server';
import { getSettings, updateSettings } from '@/lib/settings-store';
import { isSupabaseConfigured } from '@/lib/supabase';
import { isMockKey } from '@/lib/resend';

export async function GET() {
  return NextResponse.json({
    settings: getSettings(),
    environment: {
      supabaseConfigured: isSupabaseConfigured(),
      resendConnected: !isMockKey,
    },
  });
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const updated = updateSettings(body || {});
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update settings' },
      { status: 500 }
    );
  }
}
