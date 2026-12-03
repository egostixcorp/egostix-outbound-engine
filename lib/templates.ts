import { Lead, EmailTemplate, CapitalTier, BrandId } from './types';
import { getSenderProfile, SenderProfile } from './senders';
import { getBrandConfig, BrandConfig } from './brands';
import { getTemplate, interpolateTemplateVariables } from './template-store';

export function cleanCompanyName(rawName: string): string {
  return rawName
    .replace(/\b(PRIVATE\s+LIMITED|PVT\.?\s*LTD\.?|LLP|LIMITED|LTD|OPC|\(INDIA\)|INDIA)\b/gi, '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getFounderFirstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[0] || 'Founder';
}

export function generateSequence(
  lead: Lead,
  touchStage: 1 | 2 | 3 = 1,
  senderId?: 'arun' | 'titas'
): EmailTemplate {
  const brand: BrandConfig = getBrandConfig(lead.brandId);
  const activeSenderId = senderId || lead.senderId || 'titas';
  const senderBrandInfo = brand.senders[activeSenderId] || brand.senders.titas;
  const senderBase = getSenderProfile(activeSenderId);

  const firstName = getFounderFirstName(lead.founderName);
  const company = cleanCompanyName(lead.companyName);
  const domainDisplay = lead.domain ? lead.domain.toLowerCase() : `${company.toLowerCase().replace(/\s+/g, '')}.com`;
  const capitalTier: CapitalTier = lead.capitalTier || (lead.authorizedCapital < 1000000 ? '<10L' : '>=10L');

  // Look up stored/customized template
  const stored = getTemplate(lead.brandId, lead.industry, capitalTier, touchStage);

  const variables: Record<string, string> = {
    '{{founder_first_name}}': firstName,
    '{{company_name}}': company,
    '{{domain}}': domainDisplay,
    '{{city}}': lead.rocName || 'your region',
    '{{sender_name}}': senderBase.name,
    '{{sender_role}}': senderBrandInfo.role,
    '{{sender_website}}': brand.website,
  };

  const subject = interpolateTemplateVariables(stored.subject, variables);
  const body = interpolateTemplateVariables(stored.body, variables);

  return {
    touchStage,
    brandId: lead.brandId,
    website: brand.website,
    subject,
    body,
  };
}

export function formatHtmlEmail(body: string, lead: Lead, senderId?: 'arun' | 'titas'): string {
  const brand = getBrandConfig(lead.brandId);
  const activeSenderId = senderId || lead.senderId || 'titas';
  const senderBrandInfo = brand.senders[activeSenderId] || brand.senders.titas;
  const senderBase = getSenderProfile(activeSenderId);

  const htmlBody = body.replace(/\n/g, '<br/>');
  const isExelth = lead.brandId === 'exelth' || lead.industry === 'Healthcare/Clinics';

  const brandAccentColor = isExelth ? '#0d9488' : '#2563eb';
  const companyTitle = isExelth ? 'Exelth' : 'Egostix Media';
  const parentSubtitle = isExelth
    ? 'Healthcare Operations Platform by Egostix Engineering Pvt Ltd'
    : 'AI-Native Digital Infrastructure • Egostix Engineering';
  const websiteLink = isExelth ? 'https://exelth.com' : 'https://media.egostix.com';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 20px 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.6;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; padding: 32px; border-radius: 6px; border: 1px solid #e2e8f0;">
    <div style="font-size: 14px; color: #1e293b; margin-bottom: 24px;">
      ${htmlBody}
    </div>
    
    <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 28px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td>
            <strong style="color: #0f172a; font-size: 14px; display: block;">${senderBase.name}</strong>
            <span style="color: #64748b; font-size: 12px; display: block; margin-top: 2px;">${senderBrandInfo.role}</span>
            <span style="color: ${brandAccentColor}; font-size: 12px; display: block; margin-top: 2px; font-weight: 600;">
              <a href="${websiteLink}" style="color: ${brandAccentColor}; text-decoration: none;">${websiteLink}</a>
            </span>
          </td>
        </tr>
      </table>
    </div>

    <div style="margin-top: 24px; padding-top: 16px; border-top: 1px dashed #e2e8f0; font-size: 11px; color: #94a3b8; line-height: 1.4;">
      <p style="margin: 0 0 4px 0;">
        ${companyTitle} (${parentSubtitle}) • Bengaluru, Karnataka 560001
      </p>
      <p style="margin: 0;">
        Statutory Compliance: DPDP Act 2023. If you do not wish to receive communications regarding ${lead.companyName}, simply reply with "opt-out" to be immediately suppressed.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}
