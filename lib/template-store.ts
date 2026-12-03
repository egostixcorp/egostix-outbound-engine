import { BrandId, CapitalTier, IndustryCategory } from './types';

export interface CampaignFolder {
  id: string;
  brandId: BrandId;
  name: string;
  description: string;
  industry?: IndustryCategory;
  createdAt?: string;
}

export interface SequenceTemplateItem {
  id: string; // `${brandId}_${folderId}_touch${touchStage}`
  brandId: BrandId;
  folderId?: string;
  folderName?: string;
  industry: IndustryCategory;
  capitalTier: CapitalTier;
  touchStage: 1 | 2 | 3;
  name: string;
  subject: string;
  body: string;
  isCustomized?: boolean;
}

export const TEMPLATE_VARIABLES = [
  { key: '{{founder_first_name}}', label: 'Founder First Name', example: 'Sanjay' },
  { key: '{{company_name}}', label: 'Clean Company Name', example: 'Kavitha Robotics' },
  { key: '{{domain}}', label: 'Website Domain', example: 'kavitharobotics.ai' },
  { key: '{{city}}', label: 'ROC City / State', example: 'ROC Bengaluru' },
  { key: '{{sender_name}}', label: 'Sender Full Name', example: 'Titas' },
  { key: '{{sender_role}}', label: 'Sender Role & Title', example: 'Head of Growth' },
  { key: '{{sender_website}}', label: 'Sender Website URL', example: 'https://media.egostix.com' },
];

// Clean slate: users create their own campaign angles & sequences
export const CAMPAIGN_FOLDERS: CampaignFolder[] = [];
export const DEFAULT_TEMPLATES: Record<string, SequenceTemplateItem> = {};

export function getTemplateKey(
  brandId: BrandId,
  industry: IndustryCategory,
  capitalTier: CapitalTier,
  touchStage: 1 | 2 | 3
): string {
  return `${brandId}_${industry}_${capitalTier}_touch${touchStage}`;
}

export function getFolderTemplateKey(
  brandId: BrandId,
  folderId: string,
  touchStage: 1 | 2 | 3
): string {
  return `${brandId}_${folderId}_touch${touchStage}`;
}

export function interpolateTemplateVariables(
  templateStr: string,
  variables: Record<string, string>
): string {
  let result = templateStr;
  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(key.replace(/([{}])/g, '\\$1'), 'g');
    result = result.replace(regex, value);
  }
  return result;
}

let activeFolders: CampaignFolder[] = [];
let activeCustomTemplates: Record<string, SequenceTemplateItem> = {};

export function getAllFolders(): CampaignFolder[] {
  return activeFolders;
}

export function setCustomFolders(folders: CampaignFolder[]): void {
  activeFolders = Array.isArray(folders) ? folders : [];
}

export function getCampaignFolders(brandId: BrandId): CampaignFolder[] {
  return activeFolders.filter((f) => f.brandId === brandId);
}

export function saveFolder(folder: CampaignFolder): void {
  const idx = activeFolders.findIndex((f) => f.id === folder.id);
  if (idx >= 0) {
    activeFolders = activeFolders.map((f) => (f.id === folder.id ? folder : f));
  } else {
    activeFolders = [...activeFolders, folder];
  }
}

export function deleteFolder(folderId: string): void {
  activeFolders = activeFolders.filter((f) => f.id !== folderId);
  const nextTemplates: Record<string, SequenceTemplateItem> = {};
  for (const [k, v] of Object.entries(activeCustomTemplates)) {
    if (v.folderId !== folderId) nextTemplates[k] = v;
  }
  activeCustomTemplates = nextTemplates;
}

export function getAllTemplates(): Record<string, SequenceTemplateItem> {
  return activeCustomTemplates;
}

export function setCustomTemplates(templates: Record<string, SequenceTemplateItem>): void {
  activeCustomTemplates = templates ? { ...templates } : {};
}

export function getTemplatesByFolder(brandId: BrandId, folderId: string): SequenceTemplateItem[] {
  return Object.values(activeCustomTemplates).filter(
    (t) => t.brandId === brandId && t.folderId === folderId
  );
}

export function getTemplate(
  brandId: BrandId,
  industry: IndustryCategory,
  capitalTier: CapitalTier,
  touchStage: 1 | 2 | 3,
  folderId?: string
): SequenceTemplateItem {
  if (folderId) {
    const folderKey = getFolderTemplateKey(brandId, folderId, touchStage);
    if (activeCustomTemplates[folderKey]) return activeCustomTemplates[folderKey];
  }

  const key = getTemplateKey(brandId, industry, capitalTier, touchStage);
  if (activeCustomTemplates[key]) return activeCustomTemplates[key];

  // Try first matching folder for this brand
  const firstFolder = activeFolders.find((f) => f.brandId === brandId);
  if (firstFolder) {
    const fallbackFolderKey = getFolderTemplateKey(brandId, firstFolder.id, touchStage);
    if (activeCustomTemplates[fallbackFolderKey]) return activeCustomTemplates[fallbackFolderKey];
  }

  // Return a clean empty template shell so callers never crash on a clean slate
  const targetFolderId = folderId || firstFolder?.id || 'default';
  const targetFolderName =
    activeFolders.find((f) => f.id === targetFolderId)?.name || 'New Campaign Angle';

  return {
    id: getFolderTemplateKey(brandId, targetFolderId, touchStage),
    brandId,
    folderId: targetFolderId,
    folderName: targetFolderName,
    industry,
    capitalTier,
    touchStage,
    name: `${targetFolderName} — Touch ${touchStage}`,
    subject: '',
    body: '',
    isCustomized: false,
  };
}

export function saveTemplate(template: SequenceTemplateItem): void {
  activeCustomTemplates[template.id] = {
    ...template,
    isCustomized: true,
  };
}

export function resetTemplate(id: string): SequenceTemplateItem | null {
  if (activeCustomTemplates[id]) {
    const base = activeCustomTemplates[id];
    const cleared: SequenceTemplateItem = { ...base, subject: '', body: '', isCustomized: false };
    delete activeCustomTemplates[id];
    return cleared;
  }
  return null;
}

export function resetAllTemplates(): void {
  activeCustomTemplates = {};
  activeFolders = [];
}
