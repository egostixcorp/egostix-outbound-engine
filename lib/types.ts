import { BrandId } from './brands';

export type { BrandId };
export type IndustryCategory = 'Tech/AI' | 'SMB/Manufacturing' | 'Creator/Web' | 'Healthcare/Clinics';
export type CapitalTier = '<10L' | '>=10L';
export type ActiveView = 'pipeline' | 'mailbox' | 'normalizer' | 'templates' | 'analytics' | 'settings';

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

export interface CampaignStats {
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
