import { NextResponse } from 'next/server';
import { getLeads, updateLeadStatus } from '@/lib/leads-store';
import { generateSequence, formatHtmlEmail } from '@/lib/templates';
import { resend, isMockKey } from '@/lib/resend';
import { getSenderProfile } from '@/lib/senders';
import { getBrandConfig, buildCustomFromAddress } from '@/lib/brands';
import { scheduleFollowUpsForEmail } from '@/lib/followup-store';
import { ResendBatchItem } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const {
      leadIds,
      touchStage = 1,
      dryRun = false,
      senderId = 'titas',
      customPrefix = '',
      autoFollowUp = false,
    } = await request.json();

    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'Please select at least one lead to dispatch.' }, { status: 400 });
    }

    const senderProfile = getSenderProfile(senderId);
    const allLeads = getLeads();
    const targetLeads = allLeads.filter(
      (l) => leadIds.includes(l.id) && Boolean(l.email && l.email.includes('@'))
    );

    if (targetLeads.length === 0) {
      return NextResponse.json(
        { error: 'No email-ready leads found in selection (Social/DM-only leads have no email).' },
        { status: 404 }
      );
    }

    const cappedLeads = targetLeads.slice(0, 100);

    // Build Resend batch payload with brand-aware sender and reply-to routing
    const batchPayload: ResendBatchItem[] = cappedLeads.map((lead) => {
      const brand = getBrandConfig(lead.brandId);
      const brandSender = brand.senders[senderProfile.id] || brand.senders.titas;
      const fromHeader = customPrefix?.trim()
        ? buildCustomFromAddress(lead.brandId, senderProfile.name, customPrefix).formatted
        : brandSender.from;
      const template = generateSequence(lead, touchStage as 1 | 2 | 3, senderProfile.id);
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
          'X-Touch-Stage': String(touchStage),
          'X-Sender-Founder': senderProfile.id,
          'X-Brand-Origin': brand.id,
          'X-Brand-Website': brand.website,
        },
      };
    });

    if (dryRun || isMockKey) {
      const now = new Date().toISOString();
      cappedLeads.forEach((l) => updateLeadStatus(l.id, 'sent', now));
      let scheduledFollowUps = 0;
      if (autoFollowUp && touchStage === 1 && !dryRun) {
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
            parentSubject: item.subject,
            parentBody: item.text,
          });
          scheduledFollowUps += jobs.length;
        }
      }

      return NextResponse.json({
        success: true,
        mode: dryRun ? 'dry_run' : 'simulated_mock',
        message: isMockKey
          ? `Batch processed in simulated mode for ${senderProfile.name} across Exelth & Egostix Media.`
          : `Dry run completed successfully for ${senderProfile.name}.`,
        count: cappedLeads.length,
        scheduledFollowUps,
        founder: senderProfile.name,
        leadsSent: cappedLeads.map((l) => {
          const brand = getBrandConfig(l.brandId);
          const brandSender = brand.senders[senderProfile.id] || brand.senders.titas;
          return {
            id: l.id,
            name: l.founderName,
            company: l.companyName,
            email: l.email,
            brand: brand.name,
            from: brandSender.from,
            replyTo: brandSender.replyTo,
          };
        }),
        samplePayload: batchPayload[0],
      });
    }

    const response = await resend.batch.send(batchPayload as any);

    if (response.error) {
      return NextResponse.json(
        { error: `Resend API Error: ${response.error.message}`, code: response.error.name },
        { status: 500 }
      );
    }

    const now = new Date().toISOString();
    cappedLeads.forEach((l) => updateLeadStatus(l.id, 'sent', now));

    let scheduledFollowUps = 0;
    if (autoFollowUp && touchStage === 1) {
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
      count: response.data?.data?.length || cappedLeads.length,
      scheduledFollowUps,
      resendBatchId: (response.data as any)?.id,
      founder: senderProfile.name,
      details: response.data,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Dispatch failure' }, { status: 500 });
  }
}
