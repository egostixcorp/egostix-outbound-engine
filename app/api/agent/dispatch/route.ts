import { NextResponse } from 'next/server';
import { getLeadsSynced, updateLeadStatus } from '@/lib/leads-store';
import { generateSequence, formatHtmlEmail } from '@/lib/templates';
import { resend, isMockKey } from '@/lib/resend';
import { getSenderProfile } from '@/lib/senders';
import { getBrandConfig, buildCustomFromAddress } from '@/lib/brands';
import { scheduleFollowUpsForEmail } from '@/lib/followup-store';
import { ResendBatchItem } from '@/lib/types';
import { recordAgentActivity } from '@/lib/agent-tracker';

export async function POST(request: Request) {
  recordAgentActivity(request, '/api/agent/dispatch');
  try {
    const authHeader = request.headers.get('x-agent-secret') || '';
    const expectedSecret = process.env.AGENT_SECRET_KEY || 'egostix_agent_secret_2026';

    if (process.env.NODE_ENV === 'production' && authHeader !== expectedSecret) {
      return NextResponse.json({ error: 'Unauthorized: Invalid x-agent-secret header' }, { status: 401 });
    }

    const {
      lead_ids,
      min_score = 70,
      industry,
      brand_id,
      capital_tier,
      touch_stage = 1,
      sender_id = 'titas',
      custom_prefix = '',
      auto_follow_up = true,
      dry_run = false,
      max_limit = 25,
    } = await request.json();

    const senderProfile = getSenderProfile(sender_id);
    let targetLeads = (await getLeadsSynced()).filter((l) => Boolean(l.email && l.email.includes('@')));

    if (Array.isArray(lead_ids) && lead_ids.length > 0) {
      targetLeads = targetLeads.filter((l) => lead_ids.includes(l.id));
    } else {
      targetLeads = targetLeads.filter((l) => l.status === 'pending' && l.score >= min_score);
      if (industry) {
        targetLeads = targetLeads.filter((l) => l.industry === industry);
      }
      if (brand_id) {
        targetLeads = targetLeads.filter((l) => l.brandId === brand_id);
      }
      if (capital_tier) {
        targetLeads = targetLeads.filter((l) => l.capitalTier === capital_tier);
      }
    }

    if (targetLeads.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'No eligible leads found matching specified filter criteria.',
        dispatched_count: 0,
      });
    }

    const cappedLeads = targetLeads.slice(0, Math.min(max_limit, 50));

    const batchPayload: ResendBatchItem[] = cappedLeads.map((lead) => {
      const brand = getBrandConfig(lead.brandId);
      const brandSender = brand.senders[senderProfile.id] || brand.senders.titas;
      const fromHeader = custom_prefix?.trim()
        ? buildCustomFromAddress(lead.brandId, senderProfile.name, custom_prefix).formatted
        : brandSender.from;
      const template = generateSequence(lead, touch_stage as 1 | 2 | 3, senderProfile.id);
      const html = formatHtmlEmail(template.body, lead, senderProfile.id);

      return {
        from: fromHeader,
        to: [lead.email],
        reply_to: brandSender.replyTo,
        subject: template.subject,
        html,
        text: template.body,
        headers: {
          'X-Entity-CIN': lead.cin,
          'X-Agent-Triggered': 'true',
          'X-Sender-Founder': senderProfile.id,
          'X-Brand-Origin': brand.id,
          'X-Brand-Website': brand.website,
          'X-Touch-Stage': String(touch_stage),
        },
      };
    });

    if (dry_run || isMockKey) {
      const now = new Date().toISOString();
      cappedLeads.forEach((l) => updateLeadStatus(l.id, 'sent', now));

      return NextResponse.json({
        success: true,
        mode: dry_run ? 'dry_run' : 'simulated_mock',
        message: isMockKey
          ? `Agent batch processed in simulated mode for ${senderProfile.name} across Exelth & Egostix Media.`
          : `Agent dry-run completed successfully for ${senderProfile.name}.`,
        dispatched_count: cappedLeads.length,
        founder: senderProfile.name,
        recipients: cappedLeads.map((l) => {
          const brand = getBrandConfig(l.brandId);
          const brandSender = brand.senders[senderProfile.id] || brand.senders.titas;
          return {
            id: l.id,
            founder: l.founderName,
            company: l.companyName,
            email: l.email,
            brand: brand.name,
            from: brandSender.from,
            reply_to: brandSender.replyTo,
            score: l.score,
          };
        }),
      });
    }

    const response = await resend.batch.send(batchPayload as any);

    if (response.error) {
      return NextResponse.json({ error: response.error.message }, { status: 500 });
    }

    const now = new Date().toISOString();
    cappedLeads.forEach((l) => updateLeadStatus(l.id, 'sent', now));

    let scheduledFollowUps = 0;
    if (auto_follow_up && touch_stage === 1) {
      for (let i = 0; i < cappedLeads.length; i++) {
        const l = cappedLeads[i];
        const item = batchPayload[i];
        const jobs = await scheduleFollowUpsForEmail({
          leadId: l.id,
          recipientEmail: l.email,
          recipientName: l.founderName,
          companyName: l.companyName,
          brandId: l.brandId,
          senderId: senderProfile.id,
          fromEmail: item.from,
          replyTo: item.reply_to,
          parentMessageId: (response.data as any)?.data?.[i]?.id,
          parentSubject: item.subject,
          parentBody: item.text,
        });
        scheduledFollowUps += jobs.length;
      }
    }

    return NextResponse.json({
      success: true,
      mode: 'live',
      dispatched_count: cappedLeads.length,
      scheduled_follow_ups: scheduledFollowUps,
      resend_batch_id: (response.data as any)?.id,
      founder: senderProfile.name,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
