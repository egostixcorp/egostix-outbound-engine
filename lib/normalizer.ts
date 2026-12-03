import * as XLSX from 'xlsx';
import { NormalizedResult, CapitalTier, IndustryCategory, Lead, BrandId } from './types';
import { detectBrandFromIndustry } from './brands';

const LEGAL_SUFFIXES_REGEX = /\b(PRIVATE\s+LIMITED|PVT\.?\s*LTD\.?|LLP|LIMITED|LTD|OPC|\(INDIA\)|INDIA)\b/gi;
const SALUTATIONS_REGEX = /\b(Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Shri|Smt\.?|Prof\.?)\b/gi;
const PROXY_EMAIL_KEYWORDS = ['ca', 'cs', 'tax', 'audit', 'associates', 'consultant', 'accounting', 'corp', 'advisor', 'filing', 'compliance'];

export function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function normalizeCompanyName(raw: string): string {
  if (!raw) return 'Your Venture';
  let cleaned = raw.replace(LEGAL_SUFFIXES_REGEX, '');
  cleaned = cleaned.replace(/[^\w\s-]/g, ' ');
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return toTitleCase(cleaned) || 'Your Venture';
}

export function normalizeFounderName(raw: string): { fullName: string; firstName: string } {
  if (!raw) return { fullName: 'Founder', firstName: 'Founder' };
  let cleaned = raw.replace(SALUTATIONS_REGEX, '');
  cleaned = cleaned.replace(/[^\w\s-]/g, ' ');
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  const fullName = toTitleCase(cleaned) || 'Founder';
  const parts = fullName.split(' ');
  const firstName = parts[0] || 'Founder';
  return { fullName, firstName };
}

export function normalizeEmail(raw: string): { email: string; domain: string; isValid: boolean; isProxyCA: boolean } {
  if (!raw) return { email: '', domain: '', isValid: false, isProxyCA: false };
  const clean = String(raw).trim().toLowerCase().replace(/\s+/g, '');
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const isValid = emailRegex.test(clean);

  if (!isValid) {
    return { email: clean, domain: '', isValid: false, isProxyCA: false };
  }

  const parts = clean.split('@');
  const localPart = parts[0] || '';
  const domain = parts[1] || '';

  const isProxyCA = PROXY_EMAIL_KEYWORDS.some(
    (kw) => localPart.includes(kw) || domain.includes(kw)
  );

  return { email: clean, domain, isValid, isProxyCA };
}

export function normalizeCapital(raw: any): { capital: number; capitalTier: CapitalTier; formatted: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { capital: 1500000, capitalTier: '>=10L', formatted: '₹15.0L' };
  }

  let num = 0;
  if (typeof raw === 'number') {
    num = raw;
  } else {
    const str = String(raw).trim().toLowerCase();
    const cleanDigits = str.replace(/[^\d.]/g, '');
    const baseVal = parseFloat(cleanDigits) || 0;

    if (str.includes('cr') || str.includes('crore')) {
      num = baseVal * 10000000;
    } else if (str.includes('l') || str.includes('lakh')) {
      num = baseVal * 100000;
    } else if (str.includes('k') || str.includes('thousand')) {
      num = baseVal * 1000;
    } else {
      num = baseVal;
    }
  }

  const capitalTier: CapitalTier = num < 1000000 ? '<10L' : '>=10L';
  const formatted = num >= 10000000
    ? `₹${(num / 10000000).toFixed(1)} Cr`
    : `₹${(num / 100000).toFixed(1)}L`;

  return { capital: Math.round(num), capitalTier, formatted };
}

export function detectIndustry(rawIndustry?: string, nicCode?: string, companyName?: string): IndustryCategory {
  const combined = `${rawIndustry || ''} ${nicCode || ''} ${companyName || ''}`.toLowerCase();

  if (combined.includes('health') || combined.includes('clinic') || combined.includes('hospital') || combined.includes('pharma') || combined.includes('med') || combined.includes('dialysis') || combined.includes('86909')) {
    return 'Healthcare/Clinics';
  }
  if (combined.includes('tech') || combined.includes('ai') || combined.includes('software') || combined.includes('62011') || combined.includes('62020') || combined.includes('robotics')) {
    return 'Tech/AI';
  }
  if (combined.includes('manufactur') || combined.includes('forge') || combined.includes('industry') || combined.includes('textile') || combined.includes('distribut') || combined.includes('28111')) {
    return 'SMB/Manufacturing';
  }
  return 'Creator/Web';
}

export function calculateIcpScore(capital: number, isValidEmail: boolean, isProxyCA: boolean, hasDomain: boolean): number {
  let score = 50;
  if (capital >= 2500000) score += 25;
  else if (capital >= 1000000) score += 15;
  else score += 10;

  if (isValidEmail && !isProxyCA) score += 20;
  if (hasDomain) score += 10;
  return Math.min(score, 99);
}

function findColumnValue(row: Record<string, any>, possibleHeaders: string[]): any {
  const keys = Object.keys(row);
  for (const target of possibleHeaders) {
    const foundKey = keys.find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(target.toLowerCase()));
    if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null) {
      return row[foundKey];
    }
  }
  return '';
}

export function normalizeRow(rawRow: Record<string, any>): NormalizedResult {
  const rawComp = findColumnValue(rawRow, ['company', 'entity', 'business', 'firm', 'organization']);
  const rawFounder = findColumnValue(rawRow, ['founder', 'director', 'name', 'contact', 'ceo', 'owner']);
  const rawEmail = findColumnValue(rawRow, ['email', 'mail', 'workemail']);
  const rawCapital = findColumnValue(rawRow, ['capital', 'valuation', 'authcapital', 'authorized', 'funding']);
  const rawIndustry = findColumnValue(rawRow, ['industry', 'sector', 'category', 'vertical', 'nic']);
  const rawCin = findColumnValue(rawRow, ['cin', 'regno', 'id']) || `U${Math.floor(10000 + Math.random() * 90000)}KA2026PTC${Math.floor(100000 + Math.random() * 900000)}`;
  const rawRoc = findColumnValue(rawRow, ['roc', 'state', 'city', 'location']) || 'ROC Bengaluru';

  const cleanCompany = normalizeCompanyName(rawComp);
  const { fullName: cleanFounder, firstName } = normalizeFounderName(rawFounder);
  const { email: cleanEmail, domain, isValid: isEmailValid, isProxyCA } = normalizeEmail(rawEmail);
  const { capital, capitalTier } = normalizeCapital(rawCapital);
  const industry = detectIndustry(rawIndustry, undefined, cleanCompany);
  const brandId: BrandId = detectBrandFromIndustry(industry, cleanCompany);
  const score = calculateIcpScore(capital, isEmailValid, isProxyCA, Boolean(domain));

  const warnings: string[] = [];
  if (!isEmailValid) warnings.push('Invalid email format');
  if (isProxyCA) warnings.push('Email appears to belong to a third-party CA/tax firm');
  if (!rawComp) warnings.push('Missing company name');
  if (!rawFounder) warnings.push('Missing founder name');

  return {
    original: {
      companyName: rawComp,
      founderName: rawFounder,
      email: rawEmail,
      capital: rawCapital,
      industry: rawIndustry,
      cin: rawCin,
      roc: rawRoc,
    },
    clean: {
      companyName: cleanCompany,
      founderName: cleanFounder,
      firstName,
      email: cleanEmail,
      domain: domain || `${cleanCompany.toLowerCase().replace(/\s+/g, '')}.com`,
      capital,
      capitalTier,
      industry,
      brandId,
      score,
    },
    warnings,
    isValid: isEmailValid && Boolean(cleanCompany),
  };
}

export function parseSpreadsheetBuffer(buffer: ArrayBuffer): {
  results: NormalizedResult[];
  summary: { total: number; valid: number; invalid: number };
} {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return { results: [], summary: { total: 0, valid: 0, invalid: 0 } };

  const worksheet = workbook.Sheets[sheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

  const results = rawRows.map(normalizeRow);
  const valid = results.filter((r) => r.isValid).length;

  return {
    results,
    summary: {
      total: results.length,
      valid,
      invalid: results.length - valid,
    },
  };
}

export function convertNormalizedToLeads(normalizedList: NormalizedResult[]): Lead[] {
  return normalizedList.map((item, index) => ({
    id: `import-${Date.now()}-${index}`,
    cin: item.original.cin || `U62011KA2026PTC${100000 + index}`,
    companyName: item.clean.companyName,
    founderName: item.clean.founderName,
    email: item.clean.email,
    domain: item.clean.domain,
    industry: item.clean.industry,
    brandId: item.clean.brandId,
    nicCode: item.clean.industry === 'Healthcare/Clinics' ? '86909' : item.clean.industry === 'Tech/AI' ? '62011' : '63111',
    stateCode: 'KA',
    rocName: item.original.roc || 'ROC Bengaluru',
    authorizedCapital: item.clean.capital,
    capitalTier: item.clean.capitalTier,
    score: item.clean.score,
    status: 'pending',
    touchStage: 1,
    rawCompanyName: item.original.companyName,
    rawFounderName: item.original.founderName,
    rawEmail: item.original.email,
    rawCapital: String(item.original.capital),
  }));
}
