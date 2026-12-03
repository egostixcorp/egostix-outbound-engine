export type BrandId = 'exelth' | 'egostix_media';

export interface BrandConfig {
  id: BrandId;
  name: string;
  tagline: string;
  website: string;
  subdomain: string;
  badgeLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  senders: {
    arun: {
      from: string;
      replyTo: string;
      role: string;
    };
    titas: {
      from: string;
      replyTo: string;
      role: string;
    };
  };
  offerings: {
    name: string;
    pricing: string;
    description: string;
  }[];
}

export const BRANDS: Record<BrandId, BrandConfig> = {
  exelth: {
    id: 'exelth',
    name: 'Exelth',
    tagline: 'Modern Healthcare Infrastructure & Clinic Operations Platform',
    website: 'https://exelth.com',
    subdomain: 'outreach.exelth.com',
    badgeLabel: 'EXELTH HEALTHCARE',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-800',
    badgeBorder: 'border-teal-200',
    senders: {
      arun: {
        from: 'Arun Roy from Exelth <arun@outreach.exelth.com>',
        replyTo: 'arun@exelth.com',
        role: 'Founder • Exelth (Egostix Engineering)',
      },
      titas: {
        from: 'Titas from Exelth <titas@outreach.exelth.com>',
        replyTo: 'titas@exelth.com',
        role: 'Head of Growth • Exelth (Egostix Engineering)',
      },
    },
    offerings: [
      {
        name: 'Foundation Plan',
        pricing: 'Free (First 20 Visits)',
        description: 'Appointment calendar, basic patient records, queue management, reception workspace',
      },
      {
        name: 'Core Plan',
        pricing: '₹1,999 / month',
        description: 'Up to 10 doctors, unlimited visits, e-prescriptions, billing workflows, analytics',
      },
      {
        name: 'Infrastructure Plan',
        pricing: '₹4,999 / month',
        description: 'Unlimited doctors, lab & diagnostics tracking, workflow automations, priority SLA',
      },
      {
        name: 'Enterprise Plan',
        pricing: 'Custom Tier',
        description: 'Multi-facility hospital networks, custom EHR migrations, dedicated governance',
      },
    ],
  },
  egostix_media: {
    id: 'egostix_media',
    name: 'Egostix Media',
    tagline: 'AI-Native Digital Infrastructure & Software Engineering',
    website: 'https://media.egostix.com',
    subdomain: 'outreach.egostix.com',
    badgeLabel: 'EGOSTIX MEDIA',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-800',
    badgeBorder: 'border-blue-200',
    senders: {
      arun: {
        from: 'Arun Roy from Egostix Media <arun@outreach.egostix.com>',
        replyTo: 'arun@egostix.com',
        role: 'Founder • Egostix Media',
      },
      titas: {
        from: 'Titas from Egostix Media <titas@outreach.egostix.com>',
        replyTo: 'titas@egostix.com',
        role: 'Co-Founder & Head of Growth • Egostix Media',
      },
    },
    offerings: [
      {
        name: 'Modern Web Surfaces',
        pricing: '₹15,000 - ₹75,000',
        description: 'High-conversion Next.js 15 storefronts with Razorpay UPI and automated booking',
      },
      {
        name: 'Internal Tools & Tally Sync',
        pricing: '₹35,000 - ₹2,50,000',
        description: 'Custom mobile floor dispatch tools synchronizing directly into TallyPrime ledger',
      },
      {
        name: '2-Week AI Pilot (PoC)',
        pricing: '₹35,000',
        description: 'Zero-risk staged AI automation pilot with 30% exception resolution guarantee',
      },
    ],
  },
};

export function getBrandConfig(brandId?: BrandId): BrandConfig {
  if (brandId && BRANDS[brandId]) {
    return BRANDS[brandId];
  }
  return BRANDS.egostix_media;
}

export function detectBrandFromIndustry(industry: string, companyName?: string): BrandId {
  const text = `${industry || ''} ${companyName || ''}`.toLowerCase();
  if (
    text.includes('health') ||
    text.includes('clinic') ||
    text.includes('hospital') ||
    text.includes('medical') ||
    text.includes('pharma') ||
    text.includes('care') ||
    text.includes('diagnostic') ||
    text.includes('doctor') ||
    text.includes('dialysis') ||
    text.includes('86909')
  ) {
    return 'exelth';
  }
  return 'egostix_media';
}

/**
 * Sanitizes a custom email local-part prefix and builds a formatted From header
 * locked to the active brand's verified outreach subdomain.
 */
export function sanitizeEmailPrefix(raw: string, fallback = 'titas'): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .trim()
    .replace(/@.*$/, '')
    .replace(/[^a-z0-9._+-]/g, '');
  return cleaned || fallback;
}

export function buildCustomFromAddress(
  brandId: BrandId,
  senderName: string,
  prefix: string
): { emailOnly: string; formatted: string } {
  const brand = getBrandConfig(brandId);
  const safePrefix = sanitizeEmailPrefix(prefix, senderName.toLowerCase().split(' ')[0] || 'titas');
  const emailOnly = `${safePrefix}@${brand.subdomain}`;
  return {
    emailOnly,
    formatted: `${senderName} from ${brand.name} <${emailOnly}>`,
  };
}
