import * as XLSX from 'xlsx';
import {
  NormalizedResult,
  CapitalTier,
  IndustryCategory,
  Lead,
  BrandId,
  LeadChannel,
  LeadSourceOrigin,
} from './types';
import { detectBrandFromIndustry } from './brands';
import { inferLeadSource } from './lead-source';

const LEGAL_SUFFIXES_REGEX = /\b(PRIVATE\s+LIMITED|PVT\.?\s*LTD\.?|LLP|LIMITED|LTD|OPC|\(INDIA\)|INDIA)\b/gi;
const SALUTATIONS_REGEX = /\b(Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Shri|Smt\.?|Prof\.?)\b/gi;
const PROXY_EMAIL_KEYWORDS = ['ca', 'cs', 'tax', 'audit', 'associates', 'consultant', 'accounting', 'corp', 'advisor', 'filing', 'compliance'];
const FREE_EMAIL_DOMAINS = new Set(['gmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'icloud.com', 'proton.me', 'protonmail.com']);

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
  let cleaned = String(raw).replace(LEGAL_SUFFIXES_REGEX, '');
  cleaned = cleaned.replace(/[^\w\s&-]/g, ' ');
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return toTitleCase(cleaned) || 'Your Venture';
}

export function normalizeFounderName(raw: string): { fullName: string; firstName: string } {
  if (!raw) return { fullName: 'Founder', firstName: 'Founder' };
  let cleaned = String(raw).replace(SALUTATIONS_REGEX, '');
  cleaned = cleaned.replace(/[^\w\s.-]/g, ' ');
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

export function extractDomainFromUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const withProto = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    const parsed = new URL(withProto);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

export function extractCinOrGstin(notes: string): string {
  if (!notes) return '';
  const cinMatch = notes.match(/\b([UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6})\b/i);
  if (cinMatch) return cinMatch[1].toUpperCase();
  const gstMatch = notes.match(/\b(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/i);
  if (gstMatch) return gstMatch[1].toUpperCase();
  return '';
}

export function normalizeCapital(raw: any): { capital: number; capitalTier: CapitalTier; formatted: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { capital: 0, capitalTier: '<10L', formatted: '—' };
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
  const formatted =
    num === 0
      ? '—'
      : num >= 10000000
      ? `₹${(num / 10000000).toFixed(1)} Cr`
      : `₹${(num / 100000).toFixed(1)}L`;

  return { capital: Math.round(num), capitalTier, formatted };
}

export function detectIndustry(rawIndustry?: string, nicCode?: string, companyName?: string): IndustryCategory {
  const combined = `${rawIndustry || ''} ${nicCode || ''} ${companyName || ''}`.toLowerCase();

  if (
    combined.includes('health') ||
    combined.includes('clinic') ||
    combined.includes('hospital') ||
    combined.includes('pharma') ||
    combined.includes('med') ||
    combined.includes('dialysis') ||
    combined.includes('86909')
  ) {
    return 'Healthcare/Clinics';
  }
  if (
    combined.includes('tech') ||
    combined.includes('ai') ||
    combined.includes('software') ||
    combined.includes('62011') ||
    combined.includes('62020') ||
    combined.includes('robotics')
  ) {
    return 'Tech/AI';
  }
  if (
    combined.includes('manufactur') ||
    combined.includes('forge') ||
    combined.includes('industry') ||
    combined.includes('textile') ||
    combined.includes('distribut') ||
    combined.includes('construction') ||
    combined.includes('building') ||
    combined.includes('infrastructure') ||
    combined.includes('civil') ||
    combined.includes('architect') ||
    combined.includes('28111')
  ) {
    return 'SMB/Manufacturing';
  }
  return 'Creator/Web';
}

export function calculateIcpScore(params: {
  capital: number;
  isValidEmail: boolean;
  isProxyCA: boolean;
  hasWebsite: boolean;
  hasPhone: boolean;
  signalGap?: string;
}): number {
  let score = 45;

  if (params.capital >= 2500000) score += 20;
  else if (params.capital >= 1000000) score += 12;
  else if (params.capital > 0) score += 6;

  if (params.isValidEmail && !params.isProxyCA) score += 25;
  if (params.hasPhone) score += 10;
  if (params.hasWebsite) score += 10;

  const sig = (params.signalGap || '').toUpperCase();
  if (sig.includes('CONTACT_FOUND')) score += 10;
  if (sig.includes('NO_ONLINE_BOOKING') || sig.includes('NO_WEBSITE')) score += 5;

  return Math.min(score, 99);
}

function normalizeHeaderKey(k: string): string {
  return k.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findColumnValue(row: Record<string, any>, possibleHeaders: string[]): string {
  const keys = Object.keys(row);
  // Pass 1: exact normalized header match
  for (const target of possibleHeaders) {
    const targetNorm = normalizeHeaderKey(target);
    const exactKey = keys.find((k) => normalizeHeaderKey(k) === targetNorm);
    if (exactKey && row[exactKey] !== undefined && row[exactKey] !== null && String(row[exactKey]).trim() !== '') {
      return String(row[exactKey]).trim();
    }
  }
  // Pass 2: substring match
  for (const target of possibleHeaders) {
    const targetNorm = normalizeHeaderKey(target);
    const foundKey = keys.find((k) => normalizeHeaderKey(k).includes(targetNorm));
    if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null && String(row[foundKey]).trim() !== '') {
      return String(row[foundKey]).trim();
    }
  }
  return '';
}

export function normalizeRow(rawRow: Record<string, any>, sheetName?: string): NormalizedResult {
  const rawComp = findColumnValue(rawRow, ['businessname', 'companyname', 'company', 'entity', 'business', 'firm', 'organization']);
  const rawFounder = findColumnValue(rawRow, ['ownercontact', 'owner', 'contact', 'founder', 'director', 'ceo', 'name']);
  const rawEmail = findColumnValue(rawRow, ['workemail', 'email', 'mail']);
  const rawPhone = findColumnValue(rawRow, ['phone', 'mobile', 'whatsapp', 'tel']);
  const rawWebsite = findColumnValue(rawRow, ['websitelandingpage', 'website', 'landingpage', 'url', 'domain']);
  const rawSocial = findColumnValue(rawRow, ['socialhandlepage', 'socialhandle', 'social', 'instagram', 'linkedin']);
  const rawLocality = findColumnValue(rawRow, ['locality', 'roc', 'city', 'location', 'state']);
  const rawCapital = findColumnValue(rawRow, ['authorizedcapital', 'authcapital', 'capital', 'valuation', 'funding']);
  const rawIndustry = findColumnValue(rawRow, ['category', 'industry', 'sector', 'vertical', 'nic']);
  const rawNotes = findColumnValue(rawRow, ['verificationsourcenotes', 'verification', 'sourcenotes', 'notes']);
  const rawSignal = findColumnValue(rawRow, ['egostixsignalgap', 'signalgap', 'signal', 'gap']);
  const rawOffer = findColumnValue(rawRow, ['recommendedofferinr', 'recommendedoffer', 'offer']);
  const rawPitch = findColumnValue(rawRow, ['draftpitchangle', 'pitchangle', 'pitch']);
  const rawCin = findColumnValue(rawRow, ['cin', 'regno', 'gstin']) || extractCinOrGstin(rawNotes);

  const cleanCompany = normalizeCompanyName(rawComp);
  const { fullName: cleanFounder, firstName } = normalizeFounderName(rawFounder);
  const { email: cleanEmail, domain: emailDomain, isValid: isEmailValid, isProxyCA } = normalizeEmail(rawEmail);
  const websiteDomain = extractDomainFromUrl(rawWebsite);
  const resolvedDomain =
    websiteDomain ||
    (emailDomain && !FREE_EMAIL_DOMAINS.has(emailDomain) ? emailDomain : '') ||
    `${cleanCompany.toLowerCase().replace(/\s+/g, '')}.com`;

  const { capital, capitalTier } = normalizeCapital(rawCapital);
  const industry = detectIndustry(rawIndustry, undefined, cleanCompany);
  const brandId: BrandId = detectBrandFromIndustry(industry, cleanCompany);
  const score = calculateIcpScore({
    capital,
    isValidEmail: isEmailValid,
    isProxyCA,
    hasWebsite: Boolean(rawWebsite),
    hasPhone: Boolean(rawPhone),
    signalGap: rawSignal,
  });

  const hasAltChannel = Boolean(rawWebsite || rawPhone || rawSocial);
  const contactChannel: LeadChannel = isEmailValid ? 'email_ready' : 'social_dm_only';

  const warnings: string[] = [];
  if (!isEmailValid) {
    warnings.push(hasAltChannel ? 'No email (Social/Web/Phone lead)' : 'Missing email & contact channel');
  }
  if (isProxyCA) warnings.push('Email appears to belong to a third-party CA/tax firm');
  if (!rawComp) warnings.push('Missing company/business name');

  const normalizedRawRow: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    if (k && !k.startsWith('__')) {
      normalizedRawRow[k] = String(v ?? '').trim();
    }
  }

  return {
    original: {
      companyName: rawComp,
      founderName: rawFounder,
      email: rawEmail,
      phone: rawPhone,
      website: rawWebsite,
      capital: rawCapital,
      industry: rawIndustry,
      cin: rawCin,
      roc: rawLocality || 'ROC Bengaluru',
    },
    clean: {
      companyName: cleanCompany,
      founderName: cleanFounder,
      firstName,
      email: cleanEmail,
      domain: resolvedDomain,
      sheetName: sheetName || undefined,
      rawRow: normalizedRawRow,
      phone: rawPhone || undefined,
      website: rawWebsite || undefined,
      socialHandle: rawSocial || undefined,
      locality: rawLocality || undefined,
      rawCategory: rawIndustry || undefined,
      sourceNotes: rawNotes || undefined,
      signalGap: rawSignal || undefined,
      recommendedOffer: rawOffer || undefined,
      pitchAngle: rawPitch || undefined,
      contactChannel,
      capital,
      capitalTier,
      industry,
      brandId,
      score,
    },
    warnings,
    isValid: Boolean(rawComp.trim()) && (isEmailValid || hasAltChannel),
  };
}

function isLeadHeaderRow(cells: any[]): boolean {
  const normCells = cells.map((c) => normalizeHeaderKey(String(c || '')));
  const hasCompany = normCells.some((c) =>
    ['businessname', 'companyname', 'company', 'entity', 'organization'].includes(c)
  );
  const hasContact = normCells.some((c) =>
    ['email', 'workemail', 'phone', 'ownercontact', 'founder', 'websitelandingpage', 'website'].includes(c)
  );
  return hasCompany && hasContact;
}

export function parseSpreadsheetBuffer(buffer: ArrayBuffer): {
  results: NormalizedResult[];
  sheets: string[];
  summary: { total: number; valid: number; emailReady: number; socialOnly: number; invalid: number };
} {
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    return {
      results: [],
      sheets: [],
      summary: { total: 0, valid: 0, emailReady: 0, socialOnly: 0, invalid: 0 },
    };
  }

  const allResults: NormalizedResult[] = [];
  const parsedSheets: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const matrix: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    const mappedObjects: Record<string, any>[] = [];
    let activeHeaders: string[] | null = null;

    for (const row of matrix) {
      const nonEmptyCount = row.filter((cell) => String(cell ?? '').trim() !== '').length;
      if (nonEmptyCount === 0) continue;

      if (isLeadHeaderRow(row)) {
        activeHeaders = row.map((cell, idx) => String(cell || `col_${idx}`).trim());
        continue;
      }

      if (!activeHeaders) {
        continue;
      }

      const obj: Record<string, any> = {};
      activeHeaders.forEach((h, idx) => {
        obj[h] = row[idx] ?? '';
      });
      mappedObjects.push(obj);
    }

    // Fallback to flat sheet_to_json if no explicit lead header row was detected
    const finalRows =
      mappedObjects.length > 0
        ? mappedObjects
        : (XLSX.utils.sheet_to_json(worksheet, { defval: '' }) as Record<string, any>[]);

    const sheetResults = finalRows.map((r) => normalizeRow(r, sheetName));
    const hasValidInSheet = sheetResults.some((r) => r.isValid);
    if (hasValidInSheet) {
      parsedSheets.push(sheetName);
      allResults.push(...sheetResults);
    }
  }

  const validResults = allResults.filter((r) => r.isValid);
  const emailReady = validResults.filter((r) => r.clean.contactChannel === 'email_ready').length;
  const socialOnly = validResults.filter((r) => r.clean.contactChannel === 'social_dm_only').length;

  return {
    results: allResults,
    sheets: parsedSheets,
    summary: {
      total: allResults.length,
      valid: validResults.length,
      emailReady,
      socialOnly,
      invalid: allResults.length - validResults.length,
    },
  };
}

export interface ImportBatchMeta {
  importBatchId: string;
  importFileName: string;
  importedAt: string;
  leadSource?: LeadSourceOrigin;
}

export function convertNormalizedToLeads(
  normalizedList: NormalizedResult[],
  batchMeta?: ImportBatchMeta
): Lead[] {
  const fallbackBatchId = batchMeta?.importBatchId || globalThis.crypto.randomUUID();
  const fallbackImportedAt = batchMeta?.importedAt || new Date().toISOString();

  return normalizedList.map((item) => {
    const importFileName = batchMeta?.importFileName || 'Manual Import';
    const leadSource: LeadSourceOrigin =
      batchMeta?.leadSource ||
      (/\.(xlsx|xls|csv)$/i.test(importFileName) || item.clean.sheetName
        ? 'excel_csv'
        : inferLeadSource({
            sourceNotes: item.clean.sourceNotes,
            importFileName,
            sheetName: item.clean.sheetName,
          }));
    return {
    id: globalThis.crypto.randomUUID(),
    cin: item.original.cin || '',
    companyName: item.clean.companyName,
    founderName: item.clean.founderName,
    email: item.clean.email,
    domain: item.clean.domain,
    sheetName: item.clean.sheetName,
    rawRow: item.clean.rawRow,
    leadSource,
    importBatchId: fallbackBatchId,
    importFileName,
    importedAt: fallbackImportedAt,
    phone: item.clean.phone,
    website: item.clean.website,
    socialHandle: item.clean.socialHandle,
    locality: item.clean.locality,
    rawCategory: item.clean.rawCategory,
    sourceNotes: item.clean.sourceNotes,
    signalGap: item.clean.signalGap,
    recommendedOffer: item.clean.recommendedOffer,
    pitchAngle: item.clean.pitchAngle,
    contactChannel: item.clean.contactChannel,
    industry: item.clean.industry,
    brandId: item.clean.brandId,
    nicCode:
      item.clean.industry === 'Healthcare/Clinics'
        ? '86909'
        : item.clean.industry === 'Tech/AI'
        ? '62011'
        : '28111',
    stateCode: 'WB',
    rocName: item.clean.locality || item.original.roc || 'ROC Bengaluru',
    authorizedCapital: item.clean.capital,
    capitalTier: item.clean.capitalTier,
    score: item.clean.score,
    status: 'pending',
    touchStage: 1,
    rawCompanyName: item.original.companyName,
    rawFounderName: item.original.founderName,
    rawEmail: item.original.email,
    rawCapital: String(item.original.capital),
    };
  });
}
