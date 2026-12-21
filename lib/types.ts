import { BrandId } from './brands';

export type { BrandId };
export type IndustryCategory = 'Tech/AI' | 'SMB/Manufacturing' | 'Creator/Web' | 'Healthcare/Clinics';
export type CapitalTier = '<10L' | '>=10L';
export type LeadChannel = 'email_ready' | 'social_dm_only';
export type CrmStage = 'new' | 'email_sent' | 'dm_sent' | 'replied' | 'won' | 'opted_out';
export type LeadActivityType =
  | 'email_sent'
  | 'linkedin_dm'
  | 'social_dm'
  | 'pitch_copied'
  | 'edited'
  | 'replied'
  | 'stage_changed';

export interface LeadActivity {
  id: string;
  type: LeadActivityType;
  note?: string;
  timestamp: string;
}

export type ActiveView = 'pipeline' | 'leads-map' | 'campaigns' | 'accounts' | 'kpi' | 'mailbox' | 'normalizer' | 'templates' | 'analytics' | 'settings';

export type LeadSourceOrigin = 'excel_csv' | 'osm_map' | 'google_maps' | 'manual';

export interface MapSearchZone {
  id: string;
  brandId: BrandId;
  areaName?: string;
  source?: 'osm' | 'google_maps';
  skuTier?: GooglePlacesSkuTier;
  keyword?: string;
  category: string;
  shapeType: 'circle' | 'rectangle';
  centerLat: number;
  centerLng: number;
  radiusMeters?: number;
  bounds?: { south: number; west: number; north: number; east: number };
  foundCount: number;
  importedCount: number;
  cachedLeads?: DiscoveredMapLead[];
  searchedAt: string;
}

export interface DiscoveredMapLead {
  id: string;
  companyName: string;
  rawCategory: string;
  industry: IndustryCategory;
  brandId: BrandId;
  source?: 'osm' | 'google_maps';
  email?: string;
  phone?: string;
  website?: string;
  locality?: string;
  lat: number;
  lng: number;
  score: number;
  isDuplicate: boolean;
  rating?: number;
  userRatingCount?: number;
  openNow?: boolean;
  businessStatus?: string;
  googleMapsUri?: string;
}

export type GooglePlacesSkuTier = 'pro' | 'enterprise';

export interface GoogleMapsUsageRecord {
  monthKey: string;
  placesProCalls: number;
  placesEnterpriseCalls: number;
  mapLoads: number;
  extProOffset: number;
  extEnterpriseOffset: number;
  extMapLoadsOffset: number;
  proCap: number;
  enterpriseCap: number;
  mapLoadsCap: number;
  updatedAt: string;
}

export type AccountProvider = 'resend' | 'google' | 'microsoft';
export type AccountStatus = 'warming' | 'active' | 'paused';

export interface SendingAccount {
  id: string;
  label: string;
  email: string;
  provider: AccountProvider;
  brandId: BrandId;
  domain: string;
  status: AccountStatus;
  warmupScore: number;
  dailyLimit: number;
  sentToday: number;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';

export interface CampaignLeadFilter {
  industry?: IndustryCategory | 'all';
  clientCategory?: string;
  capitalTier?: CapitalTier | 'all';
  leadIds?: string[];
}

export interface CampaignMetrics {
  totalLeads: number;
  emailReadyLeads?: number;
  sentCount: number;
  repliedCount: number;
  followUpPendingCount: number;
}

export interface Campaign {
  id: string;
  brandId: BrandId;
  name: string;
  description?: string;
  status: CampaignStatus;
  folderId: string;
  folderName?: string;
  senderId: 'arun' | 'titas';
  customPrefix?: string;
  leadFilter: CampaignLeadFilter;
  autoFollowUp: boolean;
  followUpDelays: [number, number];
  stats: CampaignMetrics;
  launchedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignEnrollment {
  id: string;
  campaignId: string;
  leadId: string;
  currentTouch: 1 | 2 | 3;
  status: 'queued' | 'sent' | 'replied' | 'opted_out';
  lastSentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  storageMode: 'auto' | 'local_only';
  autoFollowUpEnabled: boolean;
  autoProcessLocalFollowUps: boolean;
  followUpDelayDays: [number, number];
  defaultSandboxMode: boolean;
  defaultDryRun: boolean;
  monthlyQuotaLimit: number;
  dailyBatchTarget: number;
  defaultPipelineView: 'excel' | 'pipeline' | 'kanban';
  defaultMailboxPreview: boolean;
  defaultTemplatePreview: 'text' | 'html';
  enforceWarmupLimits?: boolean;
  autoSyncResendDomains?: boolean;
  defaultOverviewRange?: '7d' | '30d' | 'all';
  defaultCampaignAutoFollowUp?: boolean;
  updatedAt?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  storageMode: 'auto',
  autoFollowUpEnabled: true,
  autoProcessLocalFollowUps: true,
  followUpDelayDays: [3, 7],
  defaultSandboxMode: false,
  defaultDryRun: false,
  monthlyQuotaLimit: 3000,
  dailyBatchTarget: 40,
  defaultPipelineView: 'excel',
  defaultMailboxPreview: true,
  defaultTemplatePreview: 'text',
  enforceWarmupLimits: true,
  autoSyncResendDomains: true,
  defaultOverviewRange: '30d',
  defaultCampaignAutoFollowUp: true,
};

export interface DirectEmailMessage {
  id: string;
  resendId?: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  replyTo: string;
  subject: string;
  body: string;
  format: 'plain' | 'html';
  status: 'sent' | 'delivered' | 'failed' | 'simulated';
  sentAt: string;
  brandId: 'egostix_media' | 'exelth' | 'sandbox';
  senderFounder: 'arun' | 'titas';
}

export interface Lead {
  id: string;
  cin: string;
  companyName: string;
  founderName: string;
  email: string;
  domain?: string;
  industry: IndustryCategory;
  brandId: BrandId; // 'exelth' for healthcare/clinics; 'egostix_media' for tech/services
  nicCode: string;
  stateCode: string;
  rocName: string;
  authorizedCapital: number;
  capitalTier: CapitalTier;
  score: number;
  status: 'pending' | 'sent' | 'replied' | 'opted_out';
  sentAt?: string;
  repliedAt?: string;
  touchStage: 1 | 2 | 3;
  senderId?: 'arun' | 'titas';
  // Enriched outreach & signal fields (e.g. local/Vastu/construction sheets)
  sheetName?: string;
  rawRow?: Record<string, string>;
  phone?: string;
  website?: string;
  socialHandle?: string;
  locality?: string;
  rawCategory?: string;
  sourceNotes?: string;
  signalGap?: string;
  recommendedOffer?: string;
  pitchAngle?: string;
  contactChannel?: LeadChannel;
  crmStage?: CrmStage;
  activities?: LeadActivity[];
  leadSource?: LeadSourceOrigin;
  googleRating?: number;
  googleReviewsCount?: number;
  googleMapsUri?: string;
  mapLat?: number;
  mapLng?: number;
  importBatchId?: string;
  importFileName?: string;
  importedAt?: string;
  updatedAt?: string;
  // Optional raw values preserved from CSV/XLSX import
  rawCompanyName?: string;
  rawFounderName?: string;
  rawEmail?: string;
  rawCapital?: string;
}

export interface EmailTemplate {
  subject: string;
  body: string;
  touchStage: 1 | 2 | 3;
  brandId: BrandId;
  website: string;
}

export interface ResendBatchItem {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

export interface EmailCampaignStats {
  totalLeads: number;
  pendingCount: number;
  sentCount: number;
  repliedCount: number;
  monthlyQuota: number;
  usedQuota: number;
  senderDomain: string;
  replyToInbox: string;
}

export interface NormalizedResult {
  original: Record<string, any>;
  clean: {
    companyName: string;
    founderName: string;
    firstName: string;
    email: string;
    domain: string;
    sheetName?: string;
    rawRow?: Record<string, string>;
    phone?: string;
    website?: string;
    socialHandle?: string;
    locality?: string;
    rawCategory?: string;
    sourceNotes?: string;
    signalGap?: string;
    recommendedOffer?: string;
    pitchAngle?: string;
    contactChannel: LeadChannel;
    capital: number;
    capitalTier: CapitalTier;
    industry: IndustryCategory;
    brandId: BrandId;
    score: number;
  };
  warnings: string[];
  isValid: boolean;
}

export type FollowUpStatus = 'scheduled' | 'sent' | 'replied' | 'cancelled' | 'failed';

export interface FollowUpJob {
  id: string;
  leadId?: string;
  recipientEmail: string;
  recipientName?: string;
  companyName?: string;
  brandId: BrandId | 'sandbox';
  senderId: 'arun' | 'titas';
  fromEmail: string;
  replyTo: string;
  touchStage: 2 | 3;
  parentMessageId?: string;
  parentSubject: string;
  subject: string;
  body: string;
  delayDays: number;
  nextSendAt: string;
  status: FollowUpStatus;
  cancelReason?: string;
  resendId?: string;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}
