'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  RotateCcw,
  Eye,
  Code2,
  Folder,
  FolderOpen,
  FolderPlus,
  Trash2,
  Pencil,
  Check,
  X,
  Copy,
  Sparkles,
} from 'lucide-react';
import { IndustryCategory, CapitalTier, Lead, BrandId } from '@/lib/types';
import {
  TEMPLATE_VARIABLES,
  SequenceTemplateItem,
  CampaignFolder,
  getFolderTemplateKey,
  interpolateTemplateVariables,
} from '@/lib/template-store';
import { formatHtmlEmail } from '@/lib/templates';
import { SenderProfile } from '@/lib/senders';
import { getBrandConfig } from '@/lib/brands';
import { useOutbound } from '@/components/OutboundProvider';
import BrandIcon from '@/components/BrandIcon';

interface SequenceTemplatesViewProps {
  selectedSender: SenderProfile;
  activeBrand?: BrandId;
}

export default function SequenceTemplatesView({
  selectedSender,
  activeBrand = 'egostix_media',
}: SequenceTemplatesViewProps) {
  const { folders, templates, refreshTemplates, settings } = useOutbound();

  const [selectedBrand, setSelectedBrand] = useState<BrandId>(activeBrand);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryCategory>(
    activeBrand === 'exelth' ? 'Healthcare/Clinics' : 'Tech/AI'
  );
  const [selectedCapitalTier, setSelectedCapitalTier] = useState<CapitalTier>('>=10L');
  const [activeTouch, setActiveTouch] = useState<1 | 2 | 3>(1);

  // Create / Rename folder UI state
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editFolderName, setEditFolderName] = useState('');

  // Editor state
  const [subjectInput, setSubjectInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewMode, setPreviewMode] = useState<'text' | 'html'>(settings.defaultTemplatePreview);

  useEffect(() => {
    setPreviewMode(settings.defaultTemplatePreview);
  }, [settings.defaultTemplatePreview]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const brandConfig = getBrandConfig(selectedBrand);
  const foldersForBrand = folders.filter((f) => f.brandId === selectedBrand);
  const activeFolder = foldersForBrand.find((f) => f.id === selectedFolderId) || null;

  // Keep selectedFolderId valid when brand or folders change
  useEffect(() => {
    if (foldersForBrand.length > 0) {
      if (!foldersForBrand.some((f) => f.id === selectedFolderId)) {
        setSelectedFolderId(foldersForBrand[0].id);
      }
    } else {
      setSelectedFolderId('');
    }
  }, [selectedBrand, foldersForBrand, selectedFolderId]);

  const handleSelectBrand = (brandId: BrandId) => {
    setSelectedBrand(brandId);
    setSelectedIndustry(brandId === 'exelth' ? 'Healthcare/Clinics' : 'Tech/AI');
    setShowNewFolderForm(false);
  };

  // Load current touch template whenever folder or touch changes
  const activeTemplateKey = selectedFolderId
    ? getFolderTemplateKey(selectedBrand, selectedFolderId, activeTouch)
    : '';
  const currentTemplate: SequenceTemplateItem | null = activeTemplateKey
    ? templates[activeTemplateKey] || null
    : null;

  useEffect(() => {
    setSubjectInput(currentTemplate?.subject || '');
    setBodyInput(currentTemplate?.body || '');
    setSaveSuccess(false);
  }, [activeTemplateKey, currentTemplate]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    const res = await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_folder',
        folder: {
          brandId: selectedBrand,
          name: newFolderName.trim(),
          description: newFolderDesc.trim(),
          industry: selectedIndustry,
        },
      }),
    });
    const data = await res.json();
    if (data.success && data.folder) {
      await refreshTemplates();
      setSelectedFolderId(data.folder.id);
      setNewFolderName('');
      setNewFolderDesc('');
      setShowNewFolderForm(false);
    }
  };

  const handleRenameFolder = async (folder: CampaignFolder) => {
    if (!editFolderName.trim()) return;
    await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_folder',
        folder: { id: folder.id, name: editFolderName.trim(), description: folder.description },
      }),
    });
    setEditingFolderId(null);
    await refreshTemplates();
  };

  const handleDeleteFolder = async (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_folder', folderId }),
    });
    await refreshTemplates();
  };

  const insertVariable = (varKey: string) => {
    if (!textareaRef.current) {
      setBodyInput((prev) => prev + ' ' + varKey);
      return;
    }
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const newText = bodyInput.substring(0, start) + varKey + bodyInput.substring(end);
    setBodyInput(newText);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(start + varKey.length, start + varKey.length);
      }
    }, 30);
  };

  const handleSave = async () => {
    if (!activeFolder) return;
    setIsSaving(true);
    setSaveSuccess(false);

    const updated: SequenceTemplateItem = {
      id: getFolderTemplateKey(selectedBrand, activeFolder.id, activeTouch),
      brandId: selectedBrand,
      folderId: activeFolder.id,
      folderName: activeFolder.name,
      industry: selectedIndustry,
      capitalTier: selectedCapitalTier,
      touchStage: activeTouch,
      name: `${activeFolder.name} — Touch ${activeTouch}`,
      subject: subjectInput,
      body: bodyInput,
      isCustomized: true,
    };

    try {
      await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', template: updated }),
      });
      await refreshTemplates();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to save template', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearTouch = async () => {
    if (!activeTemplateKey) return;
    await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_template', id: activeTemplateKey }),
    });
    setSubjectInput('');
    setBodyInput('');
    await refreshTemplates();
  };

  const mockLead: Lead = {
    id: 'mock-sample',
    cin: 'U62011KA2026PTC198421',
    companyName:
      selectedBrand === 'exelth'
        ? 'APEX CARE SPECIALITY CLINIC'
        : 'KAVITHA ROBOTICS PRIVATE LIMITED',
    founderName: selectedBrand === 'exelth' ? 'Dr. Priya Venkatesh' : 'Sanjay Verma',
    email: selectedBrand === 'exelth' ? 'dr.priya@apexcare.in' : 'sanjay@kavitharobotics.ai',
    domain: selectedBrand === 'exelth' ? 'apexcare.in' : 'kavitharobotics.ai',
    industry: selectedIndustry,
    brandId: selectedBrand,
    nicCode: selectedBrand === 'exelth' ? '86909' : '62011',
    stateCode: 'KA',
    rocName: 'ROC Bengaluru',
    authorizedCapital: selectedCapitalTier === '<10L' ? 500000 : 2500000,
    capitalTier: selectedCapitalTier,
    score: 85,
    status: 'pending',
    touchStage: activeTouch,
  };

  const previewVars: Record<string, string> = {
    '{{founder_first_name}}': selectedBrand === 'exelth' ? 'Dr. Priya' : 'Sanjay',
    '{{company_name}}': mockLead.companyName,
    '{{domain}}': mockLead.domain || 'kavitharobotics.ai',
    '{{city}}': mockLead.rocName,
    '{{sender_name}}': selectedSender.name,
    '{{sender_role}}':
      brandConfig.senders[selectedSender.id]?.role || brandConfig.senders.titas.role,
    '{{sender_website}}': brandConfig.website,
  };

  const renderedPreviewSubject = interpolateTemplateVariables(subjectInput, previewVars);
  const renderedPreviewBody = interpolateTemplateVariables(bodyInput, previewVars);

  const copyRendered = () => {
    navigator.clipboard.writeText(`Subject: ${renderedPreviewSubject}\n\n${renderedPreviewBody}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Top Folder Bar: Brand Tabs + New Angle Button + Interactive Folder Grid */}
      <div className="bg-white p-3.5 rounded-xl border border-[#e2e8f0] shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#0f172a] uppercase tracking-wider flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5 text-[#2563eb]" />
              Campaign Angles ({foldersForBrand.length})
            </span>
            <span className="text-[10px] font-mono text-[#64748b] bg-[#f1f5f9] px-2 py-0.5 rounded">
              Synced with Direct Mailbox
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#f1f5f9] p-0.5 rounded-lg border border-[#e2e8f0] text-xs">
              <button
                type="button"
                onClick={() => handleSelectBrand('exelth')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-all ${
                  selectedBrand === 'exelth'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                }`}
              >
                <BrandIcon brandId="exelth" size={14} />
                <span>Exelth</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectBrand('egostix_media')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-all ${
                  selectedBrand === 'egostix_media'
                    ? 'bg-[#0f172a] text-white shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                }`}
              >
                <BrandIcon brandId="egostix_media" size={14} />
                <span>Egostix Media</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowNewFolderForm(!showNewFolderForm)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New Angle</span>
            </button>
          </div>
        </div>

        {/* Inline New Campaign Angle Creator */}
        {showNewFolderForm && (
          <form
            onSubmit={handleCreateFolder}
            className="p-3 rounded-lg bg-[#f8fafc] border border-blue-200 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
          >
            <div className="md:col-span-4 space-y-1">
              <label className="text-[10px] font-bold uppercase text-[#64748b] block">
                Campaign Angle Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Q4 Next.js Storefront Offer"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-[#cbd5e1] bg-white focus:outline-none focus:border-[#2563eb]"
              />
            </div>
            <div className="md:col-span-5 space-y-1">
              <label className="text-[10px] font-bold uppercase text-[#64748b] block">
                Short Hook / Description
              </label>
              <input
                type="text"
                placeholder="e.g. 14-day storefront rebuild for D2C brands"
                value={newFolderDesc}
                onChange={(e) => setNewFolderDesc(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-[#cbd5e1] bg-white focus:outline-none focus:border-[#2563eb]"
              />
            </div>
            <div className="md:col-span-3 flex items-center gap-1.5 justify-end">
              <button
                type="button"
                onClick={() => setShowNewFolderForm(false)}
                className="px-2.5 py-1.5 rounded border border-[#cbd5e1] bg-white text-xs font-medium text-[#64748b] hover:text-[#0f172a]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold"
              >
                Create Folder
              </button>
            </div>
          </form>
        )}

        {/* Folder Cards or Clean Empty State */}
        {foldersForBrand.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[#cbd5e1] rounded-lg bg-[#f8fafc]/60 space-y-2.5">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-[#2563eb] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-bold text-[#0f172a]">
                No Campaign Angles for {brandConfig.name} Yet
              </h3>
              <p className="text-[11px] text-[#64748b] max-w-md mx-auto">
                Create your first campaign angle folder above, write Touch 1–3 copy, and it will sync directly to Direct Mailbox.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewFolderForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Create First Campaign Angle</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {foldersForBrand.map((f) => {
              const isSelected = selectedFolderId === f.id;
              const t1Ready = Boolean(templates[getFolderTemplateKey(selectedBrand, f.id, 1)]?.body);
              const t2Ready = Boolean(templates[getFolderTemplateKey(selectedBrand, f.id, 2)]?.body);
              const t3Ready = Boolean(templates[getFolderTemplateKey(selectedBrand, f.id, 3)]?.body);

              return (
                <div
                  key={f.id}
                  onClick={() => setSelectedFolderId(f.id)}
                  className={`group text-left p-2.5 rounded-lg border cursor-pointer transition-all space-y-1.5 ${
                    isSelected
                      ? selectedBrand === 'exelth'
                        ? 'border-teal-500 bg-teal-50/60 ring-1 ring-teal-500'
                        : 'border-blue-500 bg-blue-50/60 ring-1 ring-blue-500'
                      : 'border-[#e2e8f0] bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    {editingFolderId === f.id ? (
                      <div
                        className="flex items-center gap-1 flex-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={editFolderName}
                          onChange={(e) => setEditFolderName(e.target.value)}
                          className="flex-1 px-1.5 py-0.5 text-xs border border-blue-300 rounded bg-white"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameFolder(f)}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFolderId(null)}
                          className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isSelected ? (
                            <FolderOpen
                              className={`w-3.5 h-3.5 shrink-0 ${
                                selectedBrand === 'exelth' ? 'text-teal-700' : 'text-blue-700'
                              }`}
                            />
                          ) : (
                            <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span className="font-bold text-xs text-[#0f172a] truncate">{f.name}</span>
                        </div>

                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingFolderId(f.id);
                              setEditFolderName(f.name);
                            }}
                            title="Rename folder"
                            className="p-1 text-slate-400 hover:text-[#0f172a] rounded"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFolder(f.id, e)}
                            title="Delete folder"
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {f.description && (
                    <p className="text-[11px] text-[#64748b] line-clamp-1">{f.description}</p>
                  )}

                  <div className="flex items-center gap-1.5 pt-0.5">
                    {[
                      { label: 'T1', ready: t1Ready },
                      { label: 'T2', ready: t2Ready },
                      { label: 'T3', ready: t3Ready },
                    ].map((t) => (
                      <span
                        key={t.label}
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold border ${
                          t.ready
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-400 border-slate-200'
                        }`}
                      >
                        {t.label}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Editor & Live Preview (visible when a folder is selected) */}
      {activeFolder && (
        <>
          <div className="bg-white p-3 rounded-lg border border-[#e2e8f0] shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[#64748b] font-medium mr-1">Vertical:</span>
              {selectedBrand === 'exelth' ? (
                <span className="bg-teal-100 text-teal-900 border border-teal-200 px-2 py-0.5 rounded font-semibold text-[11px]">
                  Healthcare & Clinics
                </span>
              ) : (
                (['Tech/AI', 'SMB/Manufacturing', 'Creator/Web'] as IndustryCategory[]).map(
                  (ind) => (
                    <button
                      key={ind}
                      type="button"
                      onClick={() => setSelectedIndustry(ind)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
                        selectedIndustry === ind
                          ? 'bg-[#0f172a] text-white font-semibold'
                          : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]'
                      }`}
                    >
                      {ind}
                    </button>
                  )
                )
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#64748b] font-medium">Valuation:</span>
              {(['<10L', '>=10L'] as CapitalTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSelectedCapitalTier(tier)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                    selectedCapitalTier === tier
                      ? 'bg-blue-100 text-blue-900 border border-blue-300 font-semibold'
                      : 'bg-[#f1f5f9] text-[#64748b]'
                  }`}
                >
                  {tier === '<10L' ? '< ₹10L' : '≥ ₹10L'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#f1f5f9] p-0.5 rounded border border-[#e2e8f0]">
              {[1, 2, 3].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setActiveTouch(t as 1 | 2 | 3)}
                  className={`px-2.5 py-1 rounded font-semibold text-xs transition-all ${
                    activeTouch === t
                      ? selectedBrand === 'exelth'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'bg-[#0f172a] text-white shadow-xs'
                      : 'text-[#64748b] hover:text-[#0f172a]'
                  }`}
                >
                  Touch {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Editor */}
            <div className="lg:col-span-6 bg-white rounded-xl border border-[#e2e8f0] p-4 shadow-xs space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
                <span className="font-bold text-[#0f172a]">
                  {activeFolder.name} • Touch {activeTouch}
                </span>
                <span className="text-[10px] font-mono text-[#64748b]">
                  {currentTemplate?.body ? 'Saved' : 'Empty Draft'}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[#334155] block">Subject Line</label>
                <input
                  type="text"
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  placeholder="e.g. Quick question on {{company_name}}"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#cbd5e1] focus:border-[#2563eb] focus:outline-none font-medium text-[#0f172a]"
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-[#64748b] font-medium block">
                  Insert Variable:
                </span>
                <div className="flex flex-wrap gap-1">
                  {TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariable(v.key)}
                      className="px-1.5 py-0.5 rounded bg-[#f1f5f9] hover:bg-blue-50 text-[#334155] hover:text-[#2563eb] border border-[#e2e8f0] font-mono text-[10px]"
                    >
                      {v.key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[#334155] block">Email Body</label>
                <textarea
                  ref={textareaRef}
                  rows={10}
                  value={bodyInput}
                  onChange={(e) => setBodyInput(e.target.value)}
                  placeholder="Write your Touch email copy here..."
                  className="w-full p-2.5 text-xs rounded-lg border border-[#cbd5e1] focus:border-[#2563eb] focus:outline-none font-sans leading-relaxed text-[#0f172a]"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#e2e8f0]">
                <button
                  type="button"
                  onClick={handleClearTouch}
                  className="inline-flex items-center gap-1 text-xs text-[#64748b] hover:text-rose-600 font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear Touch</span>
                </button>

                <div className="flex items-center gap-2">
                  {saveSuccess && (
                    <span className="text-emerald-600 font-semibold text-[11px]">
                      Synced to Direct Mailbox!
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : 'Save & Sync'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Preview */}
            <div className="lg:col-span-6 bg-white rounded-xl border border-[#e2e8f0] p-4 shadow-xs space-y-3 text-xs flex flex-col">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
                <span className="font-bold text-[#0f172a] flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#2563eb]" /> Live Preview
                </span>
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-[#f1f5f9] p-0.5 rounded border border-[#e2e8f0] text-[10px]">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('text')}
                      className={`px-2 py-0.5 rounded ${
                        previewMode === 'text' ? 'bg-white text-[#0f172a] font-semibold' : 'text-[#64748b]'
                      }`}
                    >
                      Plain
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('html')}
                      className={`px-2 py-0.5 rounded flex items-center gap-1 ${
                        previewMode === 'html' ? 'bg-white text-[#0f172a] font-semibold' : 'text-[#64748b]'
                      }`}
                    >
                      <Code2 className="w-3 h-3" /> HTML
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={copyRendered}
                    className="text-[#64748b] hover:text-[#0f172a] p-1 rounded hover:bg-[#f1f5f9]"
                    title="Copy rendered email"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="text-xs font-semibold text-[#0f172a] border-b border-slate-100 pb-2">
                Subject: {renderedPreviewSubject || <span className="text-slate-400 italic">(No subject)</span>}
              </div>

              <div className="flex-1 min-h-[240px] bg-[#f8fafc] p-3 rounded border border-[#e2e8f0] overflow-y-auto">
                {previewMode === 'text' ? (
                  <div className="whitespace-pre-wrap text-xs text-[#334155] leading-relaxed">
                    {renderedPreviewBody || (
                      <span className="text-slate-400 italic">
                        Start typing on the left to preview your rendered copy...
                      </span>
                    )}
                  </div>
                ) : (
                  <div
                    className="bg-white p-3 rounded border border-[#e2e8f0]"
                    dangerouslySetInnerHTML={{
                      __html: formatHtmlEmail(renderedPreviewBody, mockLead, selectedSender.id),
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
