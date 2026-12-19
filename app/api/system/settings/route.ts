import { NextResponse } from 'next/server';
import {
  getSettingsWithSupabaseSync,
  updateSettingsWithSupabaseSync,
} from '@/lib/settings-store';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { isMockKey } from '@/lib/resend';

export async function GET() {
  let schemaMissing = false;
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from('follow_up_jobs').select('id').limit(1);
    if (error && error.message.toLowerCase().includes('schema cache')) {
      schemaMissing = true;
    }
  }

  const settings = await getSettingsWithSupabaseSync();

  return NextResponse.json({
    settings,
    environment: {
      supabaseConfigured: isSupabaseConfigured(),
      resendConnected: !isMockKey,
      schemaMissing,
    },
  });
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const updated = await updateSettingsWithSupabaseSync(body || {});
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update settings' },
      { status: 500 }
    );
  }
}
