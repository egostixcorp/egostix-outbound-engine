import { NextResponse } from 'next/server';
import { readJsonFile, writeJsonFile } from '@/lib/storage/file-db';
import {
  CampaignFolder,
  SequenceTemplateItem,
  getFolderTemplateKey,
} from '@/lib/template-store';
import {
  syncFolderToSupabase,
  deleteFolderFromSupabase,
  syncTemplateToSupabase,
} from '@/lib/supabase-sync';
import { BrandId, IndustryCategory, CapitalTier } from '@/lib/types';
import { recordAgentActivity } from '@/lib/agent-tracker';

const FOLDERS_FILE = 'folders.json';
const TEMPLATES_FILE = 'templates.json';

function checkAgentAuth(request: Request): boolean {
  recordAgentActivity(request, '/api/agent/templates');
  const authHeader = request.headers.get('x-agent-secret') || '';
  const expectedSecret = process.env.AGENT_SECRET_KEY || 'egostix_agent_secret_2026';
  return process.env.NODE_ENV !== 'production' || authHeader === expectedSecret;
}

export async function GET(request: Request) {
  recordAgentActivity(request, '/api/agent/templates');
  const { searchParams } = new URL(request.url);
  const brandFilter = searchParams.get('brand_id') as BrandId | null;

  let folders = readJsonFile<CampaignFolder[]>(FOLDERS_FILE, []);
  const templates = readJsonFile<Record<string, SequenceTemplateItem>>(TEMPLATES_FILE, {});

  if (brandFilter) {
    folders = folders.filter((f) => f.brandId === brandFilter);
  }

  return NextResponse.json({
    success: true,
    folders_count: folders.length,
    templates_count: Object.keys(templates).length,
    folders,
    templates,
  });
}

/**
 * POST /api/agent/templates
 * Create a Campaign Angle folder and optionally write Touch 1, 2, 3 templates in one call.
 */
export async function POST(request: Request) {
  try {
    if (!checkAgentAuth(request)) {
      return NextResponse.json({ error: 'Unauthorized: Invalid x-agent-secret header' }, { status: 401 });
    }

    const body = await request.json();
    const brandId: BrandId = body.brand_id === 'exelth' ? 'exelth' : 'egostix_media';
    const industry: IndustryCategory =
      body.industry || (brandId === 'exelth' ? 'Healthcare/Clinics' : 'Tech/AI');
    const capitalTier: CapitalTier = body.capital_tier === '<10L' ? '<10L' : '>=10L';
    const folderName: string = (body.folder_name || '').trim();

    if (!folderName) {
      return NextResponse.json({ error: 'folder_name is required' }, { status: 400 });
    }

    const folders = readJsonFile<CampaignFolder[]>(FOLDERS_FILE, []);
    const templates = readJsonFile<Record<string, SequenceTemplateItem>>(TEMPLATES_FILE, {});

    let folder = folders.find(
      (f) => f.brandId === brandId && (f.id === body.folder_id || f.name.toLowerCase() === folderName.toLowerCase())
    );

    if (!folder) {
      folder = {
        id: body.folder_id || crypto.randomUUID(),
        brandId,
        name: folderName,
        description: (body.description || '').trim(),
        industry,
        createdAt: new Date().toISOString(),
      };
      folders.push(folder);
      writeJsonFile(FOLDERS_FILE, folders);
      await syncFolderToSupabase(folder);
    }

    const savedTouches: SequenceTemplateItem[] = [];
    const touches: Array<{ touch_stage: 1 | 2 | 3; subject: string; body: string }> = Array.isArray(body.touches)
      ? body.touches
      : [];

    for (const t of touches) {
      const stage = (t.touch_stage === 2 ? 2 : t.touch_stage === 3 ? 3 : 1) as 1 | 2 | 3;
      const id = getFolderTemplateKey(brandId, folder.id, stage);
      const item: SequenceTemplateItem = {
        id,
        brandId,
        folderId: folder.id,
        folderName: folder.name,
        industry,
        capitalTier,
        touchStage: stage,
        name: `${folder.name} — Touch ${stage}`,
        subject: t.subject || '',
        body: t.body || '',
        isCustomized: true,
      };
      templates[id] = item;
      savedTouches.push(item);
      await syncTemplateToSupabase(item);
    }

    writeJsonFile(TEMPLATES_FILE, templates);

    return NextResponse.json({
      success: true,
      folder,
      saved_touches_count: savedTouches.length,
      saved_touches: savedTouches,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Agent template error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!checkAgentAuth(request)) {
      return NextResponse.json({ error: 'Unauthorized: Invalid x-agent-secret header' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get('folder_id');
    if (!folderId) {
      return NextResponse.json({ error: 'folder_id query param is required' }, { status: 400 });
    }

    const folders = readJsonFile<CampaignFolder[]>(FOLDERS_FILE, []).filter((f) => f.id !== folderId);
    const templates = readJsonFile<Record<string, SequenceTemplateItem>>(TEMPLATES_FILE, {});
    const nextTemplates: Record<string, SequenceTemplateItem> = {};
    for (const [k, v] of Object.entries(templates)) {
      if (v.folderId !== folderId) nextTemplates[k] = v;
    }

    writeJsonFile(FOLDERS_FILE, folders);
    writeJsonFile(TEMPLATES_FILE, nextTemplates);
    await deleteFolderFromSupabase(folderId);

    return NextResponse.json({ success: true, deleted_folder_id: folderId });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
