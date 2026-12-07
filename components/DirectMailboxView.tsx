'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Eye,
  Trash2,
  ChevronDown,
  ShieldCheck,
  Clock,
  Search,
  PanelRightOpen,
  UserCheck,
  Inbox,
  RefreshCw,
  Reply,
} from 'lucide-react';
import { Lead, DirectEmailMessage, BrandId, FollowUpJob } from '@/lib/types';
import type { InboundEmailMessage } from '@/lib/inbound-store';
import {
  SequenceTemplateItem,
  interpolateTemplateVariables,
} from '@/lib/template-store';
import { getBrandConfig, buildCustomFromAddress } from '@/lib/brands';
import { useOutbound } from '@/components/OutboundProvider';
import MailboxSubRail from '@/components/mailbox/MailboxSubRail';
import MailboxPreview from '@/components/mailbox/MailboxPreview';
import MailboxLeadBrief from '@/components/mailbox/MailboxLeadBrief';
import SentDispatchesTable from '@/components/mailbox/SentDispatchesTable';
import FollowUpQueueTable from '@/components/mailbox/FollowUpQueueTable';
import MailboxAnalyticsStrip from '@/components/mailbox/MailboxAnalyticsStrip';

export default function DirectMailboxView() {
  const {
    selectedSender,
    activeBrand,
    customPrefix,
    leads,
    folders,
    templates,
    sentCount,
    domainInfo,
    settings,
    refreshQuotaStats,
    refreshLeads,
    updateLead,
  } = useOutbound();

  const isMockMode = domainInfo ? domainInfo.isMock : true;

  const [activeTab, setActiveTab] = useState<'compose' | 'inbox' | 'sent' | 'followups'>('compose');
  const [inboxMessages, setInboxMessages] = useState<InboundEmailMessage[]>([]);
  const [isSyncingInbox, setIsSyncingInbox] = useState(false);
  const [useSandboxFrom, setUseSandboxFrom] = useState(settings.defaultSandboxMode);

  const [recipientInput, setRecipientInput] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showCc, setShowCc] = useState(false);
  const [ccInput, setCcInput] = useState('');
  const [showBcc, setShowBcc] = useState(false);
  const [bccInput, setBccInput] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [showLeadPicker, setShowLeadPicker] = useState(false);
  const [leadSearch, setLeadSearch] = useState('');
  const [rightPaneTab, setRightPaneTab] = useState<'preview' | 'brief'>('preview');
  const [expandedQuotedIds, setExpandedQuotedIds] = useState<Record<string, boolean>>({});
  const [showPreview, setShowPreview] = useState(settings.defaultMailboxPreview);
  const [autoFollowUp, setAutoFollowUp] = useState(settings.autoFollowUpEnabled);

  const [templateBrandTab, setTemplateBrandTab] = useState<BrandId>(activeBrand);
  const [selectedMailboxFolder, setSelectedMailboxFolder] = useState<string>('ALL');

  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<{
    success: boolean;
    message: string;
    resendId?: string;
  } | null>(null);

  const [sentHistory, setSentHistory] = useState<DirectEmailMessage[]>([]);
  const [followUpJobs, setFollowUpJobs] = useState<FollowUpJob[]>([]);
  const [followUpStorage, setFollowUpStorage] = useState<'supabase' | 'local'>('local');
  const [isProcessingFollowUps, setIsProcessingFollowUps] = useState(false);
  const [followUpBanner, setFollowUpBanner] = useState<string | null>(null);

  useEffect(() => {
    setTemplateBrandTab(activeBrand);
    setSelectedMailboxFolder('ALL');
  }, [activeBrand]);

  useEffect(() => {
    setUseSandboxFrom(settings.defaultSandboxMode);
    setShowPreview(settings.defaultMailboxPreview);
    setAutoFollowUp(settings.autoFollowUpEnabled);
  }, [settings.defaultSandboxMode, settings.defaultMailboxPreview, settings.autoFollowUpEnabled]);

  const brandConfig = getBrandConfig(activeBrand);
  const customFrom = buildCustomFromAddress(activeBrand, selectedSender.name, customPrefix);
  const activeFromEmail = useSandboxFrom
    ? 'Egostix Test <onboarding@resend.dev>'
    : customFrom.formatted;
  const activeReplyTo = brandConfig.senders[selectedSender.id]?.replyTo || selectedSender.replyToEmail;

  const templateList: SequenceTemplateItem[] = Object.values(templates);
  const brandFolders = folders.filter((f) => f.brandId === templateBrandTab);
  const visibleTemplates = templateList.filter(
    (t) => t.brandId === templateBrandTab && (t.subject || t.body)
  );
  const curatedTemplates = visibleTemplates.filter(
    (t) => selectedMailboxFolder === 'ALL' || t.folderId === selectedMailboxFolder
  );

  const fetchSentHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/mail/history');
      const data = await res.json();
      if (data.messages) setSentHistory(data.messages);
    } catch (err) {
      console.error('Failed to load sent history', err);
    }
  }, []);

  const fetchFollowUps = useCallback(async () => {
    try {
      const res = await fetch('/api/followups');
      const data = await res.json();
      if (data.jobs) setFollowUpJobs(data.jobs);
      if (data.storage) setFollowUpStorage(data.storage);
    } catch (err) {
      console.error('Failed to load follow-ups', err);
    }
  }, []);

  useEffect(() => {
    fetchSentHistory();
    fetchFollowUps();
  }, [fetchSentHistory, fetchFollowUps]);

  const handleAddRecipient = (emailToAdd: string) => {
    const clean = emailToAdd.trim().replace(/,/g, '');
    if (clean && !recipients.includes(clean)) {
      setRecipients((prev) => [...prev, clean]);
      setRecipientInput('');
      const matched = leads.find((l) => l.email.toLowerCase() === clean.toLowerCase());
      if (matched) setSelectedLead(matched);
    }
  };

  const handleKeyDownRecipient = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddRecipient(recipientInput);
    } else if (e.key === 'Backspace' && !recipientInput && recipients.length > 0) {
      setRecipients((prev) => prev.slice(0, -1));
    }
  };

  const pickLeadAsRecipient = (lead: Lead) => {
    if (!recipients.includes(lead.email)) {
      setRecipients((prev) => [...prev, lead.email]);
    }
    setSelectedLead(lead);
    setTemplateBrandTab(lead.brandId);
    setShowLeadPicker(false);
  };

  const applyTemplate = (template: SequenceTemplateItem) => {
    const brand = getBrandConfig(template.brandId);
    const brandSender = brand.senders[selectedSender.id] || brand.senders.titas;

    const vars: Record<string, string> = {
      '{{founder_first_name}}': selectedLead?.founderName
        ? selectedLead.founderName.split(' ')[0]
        : 'there',
      '{{company_name}}': selectedLead?.companyName || 'your company',
      '{{domain}}': selectedLead?.domain || 'your website',
      '{{city}}': selectedLead?.rocName || 'your city',
      '{{sender_name}}': selectedSender.name,
      '{{sender_role}}': brandSender?.role || selectedSender.role || 'Co-Founder',
      '{{sender_website}}': brand.website,
    };

    setSubject(interpolateTemplateVariables(template.subject, vars));
    setBody(interpolateTemplateVariables(template.body, vars));
    setActiveTab('compose');
  };

  const handleDragStart = (e: React.DragEvent, template: SequenceTemplateItem) => {
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        id: template.id,
        brandId: template.brandId,
        subject: template.subject,
        body: template.body,
        touchStage: template.touchStage,
      })
    );
    e.dataTransfer.setData('text/plain', template.body);
  };

  const handleDropOnBody = (e: React.DragEvent) => {
    e.preventDefault();
    const jsonStr = e.dataTransfer.getData('application/json');
    if (jsonStr) {
      try {
        applyTemplate(JSON.parse(jsonStr) as SequenceTemplateItem);
        return;
      } catch {}
    }
    const rawText = e.dataTransfer.getData('text/plain');
    if (rawText) setBody(rawText);
  };

  const handleDropOnSubject = (e: React.DragEvent) => {
    e.preventDefault();
    const jsonStr = e.dataTransfer.getData('application/json');
    if (jsonStr) {
      try {
        applyTemplate(JSON.parse(jsonStr) as SequenceTemplateItem);
      } catch {}
    }
  };

  const handleSendEmail = async (overrideToSandbox = false) => {
    const finalRecipients = recipientInput.trim()
      ? [...recipients, recipientInput.trim()]
      : recipients;

    if (finalRecipients.length === 0) {
      setSendResult({ success: false, message: 'Enter at least one recipient email.' });
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setSendResult({ success: false, message: 'Subject and message body are required.' });
      return;
    }

    setIsSending(true);
    setSendResult(null);

    const fromAddress = overrideToSandbox ? 'Egostix Test <onboarding@resend.dev>' : activeFromEmail;

    try {
      const res = await fetch('/api/mail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: finalRecipients,
          subject,
          content: body,
          from: fromAddress,
          replyTo: activeReplyTo,
          cc: ccInput ? ccInput.split(',').map((s) => s.trim()).filter(Boolean) : [],
          bcc: bccInput ? bccInput.split(',').map((s) => s.trim()).filter(Boolean) : [],
          format: 'plain',
          brandId: overrideToSandbox || useSandboxFrom ? 'sandbox' : activeBrand,
          senderFounder: selectedSender.id,
          autoFollowUp,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setSendResult({ success: false, message: data.error || 'Failed to dispatch email.' });
      } else {
        const fuNote =
          data.scheduledFollowUpsCount > 0
            ? ` • ${data.scheduledFollowUpsCount} auto follow-up(s) scheduled (+3d, +7d).`
            : '';
        setSendResult({
          success: true,
          message: (data.message || 'Email dispatched.') + fuNote,
          resendId: data.resendId,
        });
        fetchSentHistory();
        fetchFollowUps();
        refreshQuotaStats();
        refreshLeads();
        setRecipients([]);
        setRecipientInput('');
        setSubject('');
        setBody('');
        setSelectedLead(null);
      }
    } catch (err: any) {
      setSendResult({ success: false, message: err.message || 'Network request failed.' });
    } finally {
      setIsSending(false);
    }
  };

  const handleMarkReplied = async (email: string) => {
    try {
      const res = await fetch('/api/leads/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, status: 'replied' }),
      });
      const data = await res.json();
      setFollowUpBanner(data.message || 'Marked as replied.');
      fetchFollowUps();
      refreshLeads();
    } catch (err) {
      console.error('Failed to mark replied', err);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    await fetch('/api/followups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel_job', jobId }),
    });
    fetchFollowUps();
  };

  const handleProcessFollowUps = async (forceAll = false) => {
    setIsProcessingFollowUps(true);
    setFollowUpBanner(null);
    try {
      const res = await fetch('/api/followups/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceAll }),
      });
      const data = await res.json();
      setFollowUpBanner(data.message || 'Follow-up queue processed.');
      fetchFollowUps();
      fetchSentHistory();
      refreshQuotaStats();
      refreshLeads();
    } catch (err: any) {
      setFollowUpBanner(err.message || 'Failed to process follow-ups.');
    } finally {
      setIsProcessingFollowUps(false);
    }
  };

  const scheduledFollowUpCount = followUpJobs.filter((j) => j.status === 'scheduled').length;
  const repliedFollowUpCount = followUpJobs.filter((j) => j.status === 'replied').length;

  const loadInbox = useCallback(async (sync = false) => {
    if (sync) setIsSyncingInbox(true);
    try {
      const res = await fetch(`/api/mail/inbox${sync ? '?sync=true' : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.messages)) setInboxMessages(data.messages);
    } catch (err) {
      console.error('Failed to load inbox', err);
    } finally {
      if (sync) setIsSyncingInbox(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox(true);
  }, [loadInbox]);

  return (
    <div className="space-y-4">
      <MailboxAnalyticsStrip
        sentCount={sentCount}
        directSentCount={sentHistory.length}
        scheduledFollowUps={scheduledFollowUpCount}
        repliedCount={repliedFollowUpCount}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <MailboxSubRail
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'inbox') void loadInbox(true);
          if (tab === 'sent') fetchSentHistory();
          if (tab === 'followups') fetchFollowUps();
        }}
        inboxCount={inboxMessages.length}
        sentCount={sentHistory.length}
        scheduledFollowUpCount={scheduledFollowUpCount}
        templateBrandTab={templateBrandTab}
        setTemplateBrandTab={setTemplateBrandTab}
        selectedMailboxFolder={selectedMailboxFolder}
        setSelectedMailboxFolder={setSelectedMailboxFolder}
        brandFolders={brandFolders}
        curatedTemplates={curatedTemplates}
        onApplyTemplate={applyTemplate}
        onDragStartTemplate={handleDragStart}
      />

      <div className="lg:col-span-9">
        {activeTab === 'compose' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className={showPreview ? 'xl:col-span-7' : 'xl:col-span-12'}>
              <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden flex flex-col">
                <div className="bg-[#f8fafc] px-3.5 py-2 border-b border-[#e2e8f0] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0f172a]">New Message</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                        activeBrand === 'exelth'
                          ? 'bg-teal-50 text-teal-800 border border-teal-200'
                          : 'bg-blue-50 text-blue-800 border border-blue-200'
                      }`}
                    >
                      {brandConfig.name}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPreview(!showPreview)}
                    className={`text-[11px] px-2 py-0.5 rounded border transition-colors flex items-center gap-1 ${
                      showPreview
                        ? 'bg-blue-50 text-blue-700 border-blue-200 font-semibold'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{showPreview ? 'Hide Preview' : 'Preview'}</span>
                  </button>
                </div>

                <div className="p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center border-b border-slate-100 pb-2 gap-2">
                    <span className="w-14 text-[#64748b] font-medium shrink-0">From:</span>
                    <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-[#0f172a] truncate">
                        {activeFromEmail}
                      </span>
                      <button
                        type="button"
                        onClick={() => setUseSandboxFrom(!useSandboxFrom)}
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 transition-colors ${
                          useSandboxFrom
                            ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {useSandboxFrom ? 'Using Sandbox' : 'Use Sandbox'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start border-b border-slate-100 pb-2 gap-2">
                    <span className="w-14 text-[#64748b] font-medium shrink-0 pt-1">To:</span>
                    <div className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
                      {recipients.map((email, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 bg-slate-100 text-[#0f172a] px-2 py-0.5 rounded-full text-[11px] font-mono border border-slate-200"
                        >
                          <span>{email}</span>
                          <button
                            type="button"
                            onClick={() => setRecipients((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-slate-600"
                            aria-label={`Remove ${email}`}
                          >
                            ×
                          </button>
                        </span>
                      ))}

                      <input
                        type="email"
                        placeholder={
                          recipients.length === 0 ? 'Type recipient email & press Enter...' : 'Add email...'
                        }
                        value={recipientInput}
                        onChange={(e) => setRecipientInput(e.target.value)}
                        onKeyDown={handleKeyDownRecipient}
                        className="flex-1 min-w-[140px] py-0.5 text-xs focus:outline-none bg-transparent text-[#0f172a]"
                      />

                      <div className="flex items-center gap-1.5 text-[11px] text-[#64748b]">
                        {!showCc && (
                          <button type="button" onClick={() => setShowCc(true)} className="hover:text-blue-600">
                            Cc
                          </button>
                        )}
                        {!showBcc && (
                          <button type="button" onClick={() => setShowBcc(true)} className="hover:text-blue-600">
                            Bcc
                          </button>
                        )}

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowLeadPicker(!showLeadPicker)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-[10px]"
                          >
                            <span>+ Pick Lead</span>
                            <ChevronDown className="w-2.5 h-2.5" />
                          </button>

                          {showLeadPicker && (
                            <div className="absolute right-0 top-full mt-1 w-80 bg-white border border-[#e2e8f0] rounded-xl shadow-lg z-30 overflow-hidden text-xs">
                              <div className="p-2 border-b border-[#f1f5f9] bg-[#f8fafc] space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase px-0.5">
                                  <span>Pipeline Leads ({leads.length})</span>
                                  <span>Click to pick • Icon to open</span>
                                </div>
                                <div className="relative">
                                  <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                                  <input
                                    type="text"
                                    value={leadSearch}
                                    onChange={(e) => setLeadSearch(e.target.value)}
                                    placeholder="Search company, owner, locality, signal..."
                                    autoFocus
                                    className="w-full h-7 pl-7 pr-2 rounded-md border border-[#e2e8f0] bg-white text-[11px] text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                                  />
                                </div>
                              </div>

                              <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
                                {(() => {
                                  const q = leadSearch.toLowerCase().trim();
                                  const filtered = q
                                    ? leads.filter(
                                        (l) =>
                                          l.companyName.toLowerCase().includes(q) ||
                                          l.founderName.toLowerCase().includes(q) ||
                                          (l.email || '').toLowerCase().includes(q) ||
                                          (l.locality || '').toLowerCase().includes(q) ||
                                          (l.signalGap || '').toLowerCase().includes(q) ||
                                          (l.socialHandle || '').toLowerCase().includes(q)
                                      )
                                    : leads;

                                  if (filtered.length === 0) {
                                    const loadInbox = useCallback(async (sync = false) => {
    if (sync) setIsSyncingInbox(true);
    try {
      const res = await fetch(`/api/mail/inbox${sync ? '?sync=true' : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.messages)) setInboxMessages(data.messages);
    } catch (err) {
      console.error('Failed to load inbox', err);
    } finally {
      if (sync) setIsSyncingInbox(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox(true);
  }, [loadInbox]);

  return (
                                      <div className="p-3 text-center text-slate-400 text-xs">
                                        {leads.length === 0 ? 'No leads loaded.' : 'No matching leads.'}
                                      </div>
                                    );
                                  }

                                  return filtered.map((l) => (
                                    <div
                                      key={l.id}
                                      onDoubleClick={() => {
                                        setSelectedLead(l);
                                        setRightPaneTab('brief');
                                        setShowPreview(true);
                                        setShowLeadPicker(false);
                                      }}
                                      className="flex items-center justify-between gap-1.5 p-1.5 hover:bg-slate-50 rounded-lg transition-colors group"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => pickLeadAsRecipient(l)}
                                        className="flex-1 min-w-0 text-left space-y-0.5"
                                      >
                                        <strong className="text-[#0f172a] block truncate">
                                          {l.companyName}
                                        </strong>
                                        <span className="text-[#64748b] text-[10px] block truncate">
                                          {l.founderName} • {l.email || l.socialHandle || 'Social / DM'}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedLead(l);
                                          setRightPaneTab('brief');
                                          setShowPreview(true);
                                          setShowLeadPicker(false);
                                        }}
                                        title={`Inspect ${l.companyName} in Lead Brief`}
                                        aria-label={`Inspect ${l.companyName} in Lead Brief`}
                                        className="p-1.5 rounded-md text-[#64748b] hover:text-[#2563eb] hover:bg-blue-50 shrink-0 transition-colors"
                                      >
                                        <PanelRightOpen className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ));
                                })()}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {showCc && (
                    <div className="flex items-center border-b border-slate-100 pb-2 gap-2">
                      <span className="w-14 text-[#64748b] font-medium shrink-0">Cc:</span>
                      <input
                        type="text"
                        placeholder="Cc emails (comma separated)..."
                        value={ccInput}
                        onChange={(e) => setCcInput(e.target.value)}
                        className="flex-1 py-0.5 text-xs focus:outline-none bg-transparent text-[#0f172a]"
                      />
                    </div>
                  )}

                  {showBcc && (
                    <div className="flex items-center border-b border-slate-100 pb-2 gap-2">
                      <span className="w-14 text-[#64748b] font-medium shrink-0">Bcc:</span>
                      <input
                        type="text"
                        placeholder="Bcc emails (comma separated)..."
                        value={bccInput}
                        onChange={(e) => setBccInput(e.target.value)}
                        className="flex-1 py-0.5 text-xs focus:outline-none bg-transparent text-[#0f172a]"
                      />
                    </div>
                  )}

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDropOnSubject}
                    className="flex items-center border-b border-slate-100 pb-2 gap-2"
                  >
                    <span className="w-14 text-[#64748b] font-medium shrink-0">Subject:</span>
                    <input
                      type="text"
                      placeholder="Subject line (or drop sequence template here)..."
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="flex-1 py-0.5 text-xs font-semibold focus:outline-none bg-transparent text-[#0f172a]"
                    />
                  </div>

                  <div onDragOver={(e) => e.preventDefault()} onDrop={handleDropOnBody} className="pt-1">
                    <textarea
                      rows={11}
                      placeholder="Compose message here, or click / drag a template from the left sub-rail..."
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      className="w-full resize-y text-xs text-[#0f172a] focus:outline-none bg-transparent font-sans leading-relaxed border-0 p-0"
                    />
                  </div>
                </div>

                {sendResult && (
                  <div
                    className={`mx-3.5 mb-2.5 p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                      sendResult.success
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border border-rose-200 text-rose-800'
                    }`}
                  >
                    {sendResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>{sendResult.message}</span>
                  </div>
                )}

                <div className="bg-[#f8fafc] px-3.5 py-2.5 border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSendEmail(false)}
                      disabled={isSending}
                      className={`py-1.5 px-4 rounded-lg font-bold text-xs flex items-center gap-1.5 text-white shadow-xs transition-all ${
                        isSending ? 'bg-slate-400 cursor-not-allowed' : 'bg-[#2563eb] hover:bg-[#1d4ed8]'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSending ? 'Sending...' : 'Send'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendEmail(true)}
                      disabled={isSending}
                      title="Send via onboarding@resend.dev sandbox"
                      className="py-1.5 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#0f172a] transition-colors flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Sandbox</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#334155] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoFollowUp}
                        onChange={(e) => setAutoFollowUp(e.target.checked)}
                        className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
                      />
                      <Clock className="w-3 h-3 text-[#2563eb]" />
                      <span>Auto Follow-Up (+3d / +7d)</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setRecipients([]);
                        setRecipientInput('');
                        setSubject('');
                        setBody('');
                        setSendResult(null);
                        setSelectedLead(null);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-slate-100 transition-colors"
                      title="Discard draft"
                      aria-label="Discard draft"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {showPreview && (
              <div className="xl:col-span-5 space-y-2.5">
                <div className="bg-white p-1 rounded-lg border border-[#e2e8f0] inline-flex items-center gap-1 w-full">
                  <button
                    type="button"
                    onClick={() => setRightPaneTab('brief')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      rightPaneTab === 'brief'
                        ? 'bg-[#0f172a] text-white shadow-xs'
                        : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f8fafc]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Lead Brief</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPaneTab('preview')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      rightPaneTab === 'preview'
                        ? 'bg-[#0f172a] text-white shadow-xs'
                        : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f8fafc]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview</span>
                  </button>
                </div>

                {rightPaneTab === 'brief' ? (
                  <MailboxLeadBrief
                    lead={selectedLead ? leads.find((l) => l.id === selectedLead.id) || selectedLead : null}
                    onAddRecipient={(l) => pickLeadAsRecipient(l)}
                    onInsertPitch={(l) => {
                      if (!subject.trim()) {
                        setSubject(`Quick question regarding ${l.companyName}`);
                      }
                      if (l.pitchAngle) {
                        setBody((prev) =>
                          prev.trim() ? `${prev}\n\n${l.pitchAngle}` : l.pitchAngle || ''
                        );
                      }
                    }}
                    onSaveLead={async (id, updates, activity) => {
                      const updated = await updateLead(id, updates, activity);
                      if (updated) setSelectedLead(updated);
                      return updated;
                    }}
                  />
                ) : (
                  <MailboxPreview
                    subject={subject}
                    body={body}
                    activeFromEmail={activeFromEmail}
                    activeReplyTo={activeReplyTo}
                    recipients={recipients}
                    selectedSender={selectedSender}
                    brandConfig={brandConfig}
                    isMockMode={isMockMode}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'inbox' && (
          <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Inbox className="w-4 h-4 text-[#2563eb]" />
                <span className="text-xs font-bold text-[#0f172a]">
                  Inbound Replies ({inboxMessages.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => void loadInbox(true)}
                disabled={isSyncingInbox}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#e2e8f0] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#334155]"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingInbox ? 'animate-spin' : ''}`} />
                <span>Sync Resend Inbox</span>
              </button>
            </div>

            {inboxMessages.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <div className="text-xs font-semibold text-[#0f172a]">No inbound replies yet</div>
                <p className="text-[11px] text-[#64748b] max-w-md mx-auto">
                  Enable <strong>Receiving</strong> on your outreach domain in Resend and point the{' '}
                  <code className="font-mono">email.received</code> webhook to{' '}
                  <code className="font-mono">/api/webhooks/resend</code>.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#f1f5f9]">
                {inboxMessages.map((msg) => {
                  const rawText =
                    msg.text ||
                    msg.html?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ||
                    '';
                  const quoteIdx = rawText.search(/\r?\nOn .+wrote:\s*[\r\n]/i);
                  const latestReply =
                    quoteIdx > -1 ? rawText.slice(0, quoteIdx).trim() : rawText.trim();
                  const quotedThread = quoteIdx > -1 ? rawText.slice(quoteIdx).trim() : '';
                  const isQuoteOpen = Boolean(expandedQuotedIds[msg.id]);
                  const senderInitial = (msg.from.trim()[0] || '?').toUpperCase();

                  return (
                    <div key={msg.id} className="p-4 space-y-2.5 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 text-[#2563eb] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                            {senderInitial}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-bold text-[#0f172a] truncate">
                              {msg.subject}
                            </div>
                            <div className="text-[11px] font-mono text-[#475569] truncate">
                              From: <span className="text-[#0f172a]">{msg.from}</span>
                              {msg.to?.length > 0 && (
                                <span className="text-[#94a3b8]"> → {msg.to.join(', ')}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-mono text-[#94a3b8]">
                            {new Date(msg.receivedAt).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const match = msg.from.match(/<([^>]+)>/);
                              const replyAddr = (match?.[1] || msg.from).trim();
                              setRecipients([replyAddr]);
                              setSubject(
                                msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`
                              );
                              setActiveTab('compose');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-[#2563eb] hover:bg-blue-100 border border-blue-200 text-[10px] font-semibold"
                          >
                            <Reply className="w-3 h-3" />
                            <span>Reply</span>
                          </button>
                        </div>
                      </div>

                      <div className="pl-9 space-y-2">
                        <div className="text-xs text-[#0f172a] bg-white border border-[#e2e8f0] rounded-lg p-3 whitespace-pre-wrap leading-relaxed">
                          {latestReply || '(No text body — click Sync Resend Inbox to fetch)'}
                        </div>

                        {quotedThread && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedQuotedIds((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="text-[10px] font-semibold text-[#64748b] hover:text-[#0f172a] px-2 py-0.5 rounded bg-[#f1f5f9] border border-[#e2e8f0]"
                            >
                              {isQuoteOpen ? 'Hide quoted thread' : 'Show quoted thread'}
                            </button>
                            {isQuoteOpen && (
                              <div className="mt-1.5 text-[11px] text-[#64748b] bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-2.5 whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                                {quotedThread}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'sent' && (
          <SentDispatchesTable sentHistory={sentHistory} onMarkReplied={handleMarkReplied} />
        )}

        {activeTab === 'followups' && (
          <FollowUpQueueTable
            followUpJobs={followUpJobs}
            followUpStorage={followUpStorage}
            scheduledFollowUpCount={scheduledFollowUpCount}
            isProcessingFollowUps={isProcessingFollowUps}
            followUpBanner={followUpBanner}
            onDismissBanner={() => setFollowUpBanner(null)}
            onProcessFollowUps={handleProcessFollowUps}
            onMarkReplied={handleMarkReplied}
            onCancelJob={handleCancelJob}
          />
        )}
      </div>
      </div>
    </div>
  );
}
