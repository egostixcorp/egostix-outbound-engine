import { NextResponse } from 'next/server';
import {
  CampaignFolder,
  SequenceTemplateItem,
  getFolderTemplateKey,
} from '@/lib/template-store';
import { readJsonFile, writeJsonFile } from '@/lib/storage/file-db';
import {
  syncFolderToSupabase,
  deleteFolderFromSupabase,
  syncTemplateToSupabase,
  fetchTemplatesAndFoldersFromSupabase,
} from '@/lib/supabase-sync';
import { BrandId } from '@/lib/types';

const TEMPLATES_FILE = 'templates.json';
const FOLDERS_FILE = 'folders.json';

function getStoredTemplates(): Record<string, SequenceTemplateItem> {
  return readJsonFile<Record<string, SequenceTemplateItem>>(TEMPLATES_FILE, {});
}

function getStoredFolders(): CampaignFolder[] {
  return readJsonFile<CampaignFolder[]>(FOLDERS_FILE, []);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const brandId = searchParams.get('brandId') as BrandId | null;
  const folderId = searchParams.get('folderId');
  const touchStageStr = searchParams.get('touchStage');

  const remote = await fetchTemplatesAndFoldersFromSupabase();
  const localTemplates = getStoredTemplates();
  const localFolders = getStoredFolders();

  const templates = {
    ...localTemplates,
    ...(remote?.templates || {}),
  };

  const folderMap = new Map<string, CampaignFolder>();
  for (const f of localFolders) folderMap.set(f.id, f);
  for (const f of remote?.folders || []) folderMap.set(f.id, f);
  const folders = Array.from(folderMap.values());

  if (brandId && folderId && touchStageStr) {
    const touchStage = parseInt(touchStageStr, 10) as 1 | 2 | 3;
    const folderKey = getFolderTemplateKey(brandId, folderId, touchStage);
    if (templates[folderKey]) {
      return NextResponse.json({ success: true, template: templates[folderKey] });
    }
  }

  return NextResponse.json({
    success: true,
    count: Object.keys(templates).length,
    folders,
    templates,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, template, folder, folderId, id } = body;

    if (action === 'create_folder' && folder?.name) {
      const remote = await fetchTemplatesAndFoldersFromSupabase();
      const folders = remote && remote.folders.length > 0 ? remote.folders : getStoredFolders();
      const currentTemplates =
        remote && Object.keys(remote.templates).length > 0 ? remote.templates : getStoredTemplates();
      const newFolder: CampaignFolder = {
        id: folder.id || crypto.randomUUID(),
        brandId: folder.brandId || 'egostix_media',
        name: folder.name.trim(),
        description: (folder.description || '').trim(),
        industry: folder.industry || (folder.brandId === 'exelth' ? 'Healthcare/Clinics' : 'Tech/AI'),
        createdAt: new Date().toISOString(),
      };
      const nextFolders = [...folders, newFolder];
      writeJsonFile(FOLDERS_FILE, nextFolders);
      await syncFolderToSupabase(newFolder);
      return NextResponse.json({
        success: true,
        folder: newFolder,
        folders: nextFolders,
        templates: currentTemplates,
      });
    }

    if (action === 'update_folder' && folder?.id) {
      const folders = getStoredFolders();
      const nextFolders = folders.map((f) =>
        f.id === folder.id ? { ...f, name: folder.name, description: folder.description } : f
      );
      writeJsonFile(FOLDERS_FILE, nextFolders);
      return NextResponse.json({
        success: true,
        folders: nextFolders,
        templates: getStoredTemplates(),
      });
    }

    if (action === 'delete_folder' && folderId) {
      const folders = getStoredFolders().filter((f) => f.id !== folderId);
      const templates = getStoredTemplates();
      const nextTemplates: Record<string, SequenceTemplateItem> = {};
      for (const [k, v] of Object.entries(templates)) {
        if (v.folderId !== folderId) nextTemplates[k] = v;
      }
      writeJsonFile(FOLDERS_FILE, folders);
      writeJsonFile(TEMPLATES_FILE, nextTemplates);
      await deleteFolderFromSupabase(folderId);
      return NextResponse.json({
        success: true,
        folders,
        templates: nextTemplates,
      });
    }

    if (action === 'save' && template) {
      const all = getStoredTemplates();
      all[template.id] = {
        ...template,
        isCustomized: true,
      };
      writeJsonFile(TEMPLATES_FILE, all);
      await syncTemplateToSupabase(all[template.id]);
      return NextResponse.json({
        success: true,
        message: `Saved Touch ${template.touchStage} to '${template.folderName || template.folderId}'.`,
        template: all[template.id],
        templates: all,
      });
    }

    if ((action === 'reset' || action === 'delete_template') && id) {
      const all = getStoredTemplates();
      delete all[id];
      writeJsonFile(TEMPLATES_FILE, all);
      await syncTemplateToSupabase(all[template.id]);
      return NextResponse.json({
        success: true,
        message: 'Template cleared.',
        templates: all,
      });
    }

    if (action === 'reset_all') {
      writeJsonFile(FOLDERS_FILE, []);
      writeJsonFile(TEMPLATES_FILE, {});
      return NextResponse.json({
        success: true,
        folders: [],
        templates: {},
      });
    }

    return NextResponse.json({ error: 'Invalid action or payload.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
