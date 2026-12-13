import { NextRequest, NextResponse } from 'next/server';
import {
  createCampaign,
  deleteCampaign,
  getCampaignById,
  listCampaigns,
  recordCampaignDispatch,
  updateCampaignStatus,
} from '@/lib/campaigns-store';
import { BrandId, CampaignStatus } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (id) {
      const campaign = await getCampaignById(id);
      if (!campaign) {
        return NextResponse.json({ ok: false, error: 'Campaign not found' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, campaign });
    }

    const brandId = searchParams.get('brand_id') as BrandId | null;
    const status = searchParams.get('status') as CampaignStatus | null;

    const campaigns = await listCampaigns(
      brandId || undefined,
      status || undefined
    );

    return NextResponse.json({
      ok: true,
      count: campaigns.length,
      campaigns,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to list campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Handle dispatch recording (updates campaign stats + Supabase campaign_enrollments)
    if (body.action === 'record_dispatch' && body.campaign_id) {
      const dispatchedIds = Array.isArray(body.dispatched_lead_ids)
        ? body.dispatched_lead_ids
        : [];
      const touchStage = (body.touch_stage === 2 || body.touch_stage === 3 ? body.touch_stage : 1) as 1 | 2 | 3;
      const updated = await recordCampaignDispatch(body.campaign_id, dispatchedIds, touchStage);
      if (!updated) {
        return NextResponse.json({ ok: false, error: 'Campaign not found' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, campaign: updated });
    }

    // Handle status transitions (launch, pause, resume, complete)
    if (body.action && body.campaign_id) {
      const actionMap: Record<string, CampaignStatus> = {
        launch: 'active',
        resume: 'active',
        pause: 'paused',
        complete: 'completed',
      };
      const nextStatus = actionMap[body.action];
      if (!nextStatus) {
        return NextResponse.json(
          { ok: false, error: `Unsupported action: ${body.action}` },
          { status: 400 }
        );
      }
      const updated = await updateCampaignStatus(body.campaign_id, nextStatus);
      if (!updated) {
        return NextResponse.json(
          { ok: false, error: 'Campaign not found' },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true, campaign: updated });
    }

    // Create a new campaign
    if (!body.name || !body.brand_id || !body.folder_id) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields: name, brand_id, folder_id' },
        { status: 400 }
      );
    }

    const campaign = await createCampaign({
      brandId: body.brand_id,
      name: body.name,
      description: body.description,
      folderId: body.folder_id,
      folderName: body.folder_name,
      senderId: body.sender_id || 'titas',
      customPrefix: body.custom_prefix,
      leadFilter: body.lead_filter || {},
      autoFollowUp: body.auto_follow_up ?? true,
      followUpDelays: body.follow_up_delays || [3, 7],
      totalLeads: body.total_leads ?? 0,
      emailReadyLeads: body.email_ready_leads ?? body.total_leads ?? 0,
      launchNow: Boolean(body.launch_now),
    });

    return NextResponse.json({ ok: true, campaign }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to process campaign request' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'Missing required query param: id' },
        { status: 400 }
      );
    }
    await deleteCampaign(id);
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to delete campaign' },
      { status: 500 }
    );
  }
}
