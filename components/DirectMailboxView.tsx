'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Eye,
  Trash2,
  ChevronDown,
  ShieldCheck,
  Clock,
  Search,
  PanelRightOpen,
  UserCheck,
  Pencil,
  Plus,
  Feather,
} from 'lucide-react';
import { Lead, DirectEmailMessage, BrandId, FollowUpJob, SendingAccount } from '@/lib/types';
import type { InboundEmailMessage } from '@/lib/inbound-store';
import {
  SequenceTemplateItem,
  interpolateTemplateVariables,
} from '@/lib/template-store';
import { getBrandConfig, buildCustomFromAddress } from '@/lib/brands';
import { buildAlignedFromIdentity, resolveFounderFromEmail } from '@/lib/senders';
import { useOutbound } from '@/components/OutboundProvider';
import MailboxSubRail from '@/components/mailbox/MailboxSubRail';
import MailboxPreview from '@/components/mailbox/MailboxPreview';
import MailboxLeadBrief from '@/components/mailbox/MailboxLeadBrief';
import EmailReviewerPanel from '@/components/mailbox/EmailReviewerPanel';
import InboxConversationsView from '@/components/mailbox/InboxConversationsView';
import SentDispatchesTable from '@/components/mailbox/SentDispatchesTable';
import FollowUpQueueTable from '@/components/mailbox/FollowUpQueueTable';
import MailboxAnalyticsStrip from '@/components/mailbox/MailboxAnalyticsStrip';
import { evaluateEmailRules } from '@/lib/email-reviewer';

export default function DirectMailboxView({
  initialTab = 'compose',
}: {
  initialTab?: 'compose' | 'inbox' | 'sent' | 'followups';
}) {
  const {
    selectedSender,
    setSelectedSenderId,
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

  const router = useRouter();
  const leadPickerRef = useRef<HTMLDivElement>(null);
  const templateMenuRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'compose' | 'inbox' | 'sent' | 'followups'>(initialTab);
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
  const [rightPaneTab, setRightPaneTab] = useState<'preview' | 'brief' | 'review'>('review');
  const [mobileComposeTab, setMobileComposeTab] = useState<'compose' | 'preview' | 'brief' | 'review'>('compose');
  const [freestyleMode, setFreestyleMode] = useState(false);
  const [pendingRiskConfirm, setPendingRiskConfirm] = useState(false);
  const [showInlineTemplateMenu, setShowInlineTemplateMenu] = useState(false);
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
  const [loadingHistory, setLoadingHistory] = useState(true);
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

  const [verifiedAccounts, setVerifiedAccounts] = useState<SendingAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');

  useEffect(() => {
    fetch('/api/agent/accounts')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.accounts)) {
          setVerifiedAccounts(
            d.accounts.filter((a: SendingAccount) => a.isVerified && a.status !== 'paused')
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (verifiedAccounts.length === 0) return;
    const matched = verifiedAccounts.find(
      (a) => resolveFounderFromEmail(a.email) === selectedSender.id
    );
    if (matched) {
      setSelectedAccountId(matched.id);
    }
  }, [verifiedAccounts, selectedSender.id]);

  const selectedAccount = verifiedAccounts.find((a) => a.id === selectedAccountId) || verifiedAccounts[0];

  const brandConfig = getBrandConfig(activeBrand);
  const customFrom = buildCustomFromAddress(activeBrand, selectedSender.name, customPrefix);
  const alignedIdentity = buildAlignedFromIdentity({
    accountEmail: selectedAccount?.email,
    fallbackSenderId: selectedSender.id,
    fallbackFormatted: customFrom.formatted,
    fallbackReplyTo:
      brandConfig.senders[selectedSender.id]?.replyTo || selectedSender.replyToEmail,
  });
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('egostix_mailbox_freestyle');
      if (saved === 'true') setFreestyleMode(true);
    } catch {}
  }, []);

  const toggleFreestyleMode = useCallback((next: boolean) => {
    setFreestyleMode(next);
    setPendingRiskConfirm(false);
    try {
      window.localStorage.setItem('egostix_mailbox_freestyle', String(next));
    } catch {}
  }, []);

  useEffect(() => {
    setPendingRiskConfirm(false);
  }, [subject, body]);

  const activeFromEmail = useSandboxFrom
    ? 'Egostix Test <onboarding@resend.dev>'
    : alignedIdentity.fromHeader;
  const activeReplyTo = alignedIdentity.replyTo;

  const reviewReport = useMemo(
    () =>
      evaluateEmailRules({
        subject,
        body,
        recipients,
        activeFromEmail,
        format: 'plain',
        viewer: 'mailbox',
      }),
    [subject, body, recipients, activeFromEmail]
  );

  const templateList: SequenceTemplateItem[] = Object.values(templates);
  const brandFolders = folders.filter((f) => f.brandId === templateBrandTab);
  const visibleTemplates = templateList.filter(
    (t) => t.brandId === templateBrandTab && (t.subject || t.body)
  );
  const curatedTemplates = visibleTemplates.filter(
    (t) => selectedMailboxFolder === 'ALL' || t.folderId === selectedMailboxFolder
  );

  const fetchSentHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/mail/history');
      const data = await res.json();
      if (data.messages) setSentHistory(data.messages);
    } catch (err) {
      console.error('Failed to load sent history', err);
    } finally {
      setLoadingHistory(false);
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

  const handleSendEmail = async (overrideToSandbox = false, bypassReviewGate = false) => {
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

    if (
      !freestyleMode &&
      !bypassReviewGate &&
      (reviewReport.failCount > 0 || reviewReport.score < 60)
    ) {
      setPendingRiskConfirm(true);
      setShowPreview(true);
      setRightPaneTab('review');
      setMobileComposeTab('review');
      return;
    }

    setPendingRiskConfirm(false);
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
          senderFounder: alignedIdentity.senderProfile.id,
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

  useEffect(() => {
    if (typeof window === 'undefined' || initialTab !== 'compose') return;
    const params = new URLSearchParams(window.location.search);
    const replyTo = params.get('replyTo');
    const replySubject = params.get('replySubject');
    if (replyTo) {
      setRecipients([replyTo]);
      if (replySubject) {
        setSubject(replySubject.startsWith('Re:') ? replySubject : `Re: ${replySubject}`);
      }
    }
  }, [initialTab]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (leadPickerRef.current && !leadPickerRef.current.contains(e.target as Node)) {
        setShowLeadPicker(false);
      }
      if (templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setShowInlineTemplateMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLeadPicker(false);
        setShowInlineTemplateMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="space-y-4">
      <MailboxAnalyticsStrip
        sentCount={sentCount}
        directSentCount={sentHistory.length}
        scheduledFollowUps={scheduledFollowUpCount}
        repliedCount={repliedFollowUpCount}
      />

      {activeTab === 'compose' && (
        <div className="xl:hidden grid grid-cols-4 bg-[#f1f5f9] p-1 rounded-xl border border-[#e2e8f0] text-xs">
          <button
            type="button"
            onClick={() => setMobileComposeTab('compose')}
            className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors duration-150 cursor-pointer ${
              mobileComposeTab === 'compose'
                ? 'bg-white text-[#0f172a] shadow-xs'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Compose</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileComposeTab('review');
              setRightPaneTab('review');
              setShowPreview(true);
            }}
            className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors duration-150 cursor-pointer ${
              mobileComposeTab === 'review'
                ? 'bg-white text-[#0f172a] shadow-xs'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Audit</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileComposeTab('preview');
              setRightPaneTab('preview');
              setShowPreview(true);
            }}
            className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors duration-150 cursor-pointer ${
              mobileComposeTab === 'preview'
                ? 'bg-white text-[#0f172a] shadow-xs'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileComposeTab('brief');
              setRightPaneTab('brief');
              setShowPreview(true);
            }}
            className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors duration-150 cursor-pointer ${
              mobileComposeTab === 'brief'
                ? 'bg-white text-[#0f172a] shadow-xs'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Brief</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {activeTab === 'compose' && (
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
      )}

      <div className={activeTab === 'compose' ? 'lg:col-span-9 order-1 lg:order-2' : 'lg:col-span-12'}>
        {activeTab === 'compose' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div
              className={`${
                mobileComposeTab === 'compose' ? 'block' : 'hidden xl:block'
              } ${showPreview ? 'xl:col-span-7' : 'xl:col-span-12'}`}
            >
              <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-visible flex flex-col">
                <div className="bg-[#f8fafc] px-3.5 py-2 border-b border-[#e2e8f0] rounded-t-xl flex flex-wrap items-center justify-between gap-2">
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

                  <div className="flex items-center gap-1.5">
                    {!freestyleMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPreview(true);
                          setRightPaneTab('review');
                        }}
                        title="Open Inbox Audit breakdown"
                        className={`text-[11px] px-2 py-0.5 rounded border font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                          reviewReport.placement === 'Primary'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : reviewReport.placement === 'Promotions Risk'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>
                          {reviewReport.score}/100 · {reviewReport.placement}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleFreestyleMode(!freestyleMode)}
                      title={
                        freestyleMode
                          ? 'Freestyle ON: cold email checks paused'
                          : 'Strategic Reviewer ON: click to switch to Freestyle'
                      }
                      className={`text-[11px] px-2 py-0.5 rounded border transition-colors flex items-center gap-1 cursor-pointer ${
                        freestyleMode
                          ? 'bg-[#0f172a] text-white border-[#0f172a] font-semibold'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Feather className="w-3 h-3" />
                      <span>{freestyleMode ? 'Freestyle' : 'Reviewer'}</span>
                    </button>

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
                </div>

                <div className="p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center border-b border-slate-100 pb-2 gap-2">
                    <span className="w-14 text-[#64748b] font-medium shrink-0">From:</span>
                    <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                      {!useSandboxFrom && verifiedAccounts.length > 0 ? (
                        <select
                          value={selectedAccount?.id || ''}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setSelectedAccountId(nextId);
                            const chosen = verifiedAccounts.find((a) => a.id === nextId);
                            const founder = resolveFounderFromEmail(chosen?.email);
                            if (founder) setSelectedSenderId(founder);
                          }}
                          className="h-7 rounded border border-[#e2e8f0] bg-white px-2 font-mono text-[11px] font-semibold text-[#0f172a] max-w-[280px] truncate"
                        >
                          {verifiedAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.email} ({acc.warmupScore}% warm)
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-mono text-[11px] font-semibold text-[#0f172a] truncate">
                          {activeFromEmail}
                        </span>
                      )}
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

                        <div ref={leadPickerRef} className="relative">
                          <button
                            type="button"
                            onClick={() => setShowLeadPicker(!showLeadPicker)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-[10px]"
                          >
                            <span>+ Pick Lead</span>
                            <ChevronDown className="w-2.5 h-2.5" />
                          </button>

                          {showLeadPicker && (
                            <div className="absolute right-0 top-full mt-1 w-[calc(100vw-3rem)] sm:w-80 bg-white border border-[#e2e8f0] rounded-xl shadow-lg z-40 overflow-hidden text-xs">
                              <div className="p-2 border-b border-[#f1f5f9] bg-[#f8fafc] space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase px-0.5">
                                  <span>Pipeline Leads ({leads.length})</span>
                                  <span>Click to pick • Icon to open</span>
                                </div>
                                <div ref={leadPickerRef} className="relative">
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

  useEffect(() => {
    if (typeof window === 'undefined' || initialTab !== 'compose') return;
    const params = new URLSearchParams(window.location.search);
    const replyTo = params.get('replyTo');
    const replySubject = params.get('replySubject');
    if (replyTo) {
      setRecipients([replyTo]);
      if (replySubject) {
        setSubject(replySubject.startsWith('Re:') ? replySubject : `Re: ${replySubject}`);
      }
    }
  }, [initialTab]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (leadPickerRef.current && !leadPickerRef.current.contains(e.target as Node)) {
        setShowLeadPicker(false);
      }
      if (templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setShowInlineTemplateMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLeadPicker(false);
        setShowInlineTemplateMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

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

                  {/* Already Sent via Account Warning */}
                  {(() => {
                    const targets = [...recipients, recipientInput.trim()]
                      .map((e) => e.toLowerCase())
                      .filter((e) => e.includes('@'));
                    const priorSends = targets
                      .map((target) => {
                        const match = sentHistory.find((m) =>
                          m.to.some((t) => t.toLowerCase() === target)
                        );
                        return match ? { target, match } : null;
                      })
                      .filter(Boolean) as Array<{ target: string; match: DirectEmailMessage }>;

                    if (priorSends.length === 0) return null;
                    return (
                      <div className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 space-y-0.5">
                        {priorSends.map(({ target, match }) => (
                          <div key={target} className="flex items-center gap-1.5">
                            <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            <span>
                              Already sent to <strong className="font-mono">{target}</strong> via{' '}
                              <strong className="font-mono">{match.from}</strong> on{' '}
                              {new Date(match.sentAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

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

                  {/* Inline + Insert Template & Quick Variables Strip (mobile/tablet only; desktop uses left sub-rail) */}
                  <div className="lg:hidden relative flex items-center gap-1.5 py-1.5 border-b border-slate-100">
                    <div ref={templateMenuRef} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowInlineTemplateMenu((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] hover:bg-slate-100 text-[11px] font-semibold text-[#0f172a] cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-[#2563eb]" />
                        <span>Insert Template ({curatedTemplates.length})</span>
                        <ChevronDown className="w-3 h-3 text-[#64748b]" />
                      </button>

                      {showInlineTemplateMenu && (
                        <div className="absolute left-0 top-full mt-1 w-[calc(100vw-3rem)] sm:w-80 bg-white border border-[#e2e8f0] rounded-xl shadow-xl z-50 p-2 max-h-60 overflow-y-auto space-y-1">
                          {curatedTemplates.length === 0 ? (
                            <div className="p-3 text-center text-[11px] text-[#64748b]">
                              No templates found for this brand.
                            </div>
                          ) : (
                            curatedTemplates.map((tpl) => (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => {
                                  applyTemplate(tpl);
                                  setShowInlineTemplateMenu(false);
                                }}
                                className="w-full text-left p-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-[#e2e8f0] transition-colors space-y-0.5 cursor-pointer"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold text-[#0f172a] truncate">
                                    {tpl.name}
                                  </span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-[#2563eb] shrink-0">
                                    T{tpl.touchStage}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#64748b] truncate">
                                  {tpl.subject}
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
                      <button
                        type="button"
                        onClick={() => setBody((prev) => `${prev}{{founder_first_name}}`)}
                        className="px-2 py-1 rounded-md bg-blue-50/80 hover:bg-blue-100 text-[#2563eb] border border-blue-200/70 font-mono text-[10px] shrink-0 cursor-pointer"
                      >
                        {'{{founder_first_name}}'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBody((prev) => `${prev}{{company_name}}`)}
                        className="px-2 py-1 rounded-md bg-blue-50/80 hover:bg-blue-100 text-[#2563eb] border border-blue-200/70 font-mono text-[10px] shrink-0 cursor-pointer"
                      >
                        {'{{company_name}}'}
                      </button>
                    </div>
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

                {pendingRiskConfirm && !freestyleMode && (
                  <div className="mx-3.5 mb-2.5 p-2.5 rounded-lg border border-amber-200 bg-amber-50/80 text-xs space-y-2">
                    <div className="flex items-start gap-2 text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-bold">
                          Deliverability Risk Detected ({reviewReport.score}/100 · {reviewReport.placement})
                        </div>
                        <p className="text-[11px] text-amber-800">
                          {reviewReport.results
                            .filter((r) => r.status !== 'pass')
                            .slice(0, 2)
                            .map((r) => r.summary)
                            .join(' ')}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      <button
                        type="button"
                        onClick={() => {
                          setPendingRiskConfirm(false);
                          setShowPreview(true);
                          setRightPaneTab('review');
                        }}
                        className="px-2.5 py-1 rounded-md bg-white border border-amber-300 text-amber-900 text-[11px] font-semibold hover:bg-amber-100/60 cursor-pointer"
                      >
                        Review Issues
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendEmail(false, true)}
                        className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Send Anyway
                      </button>
                    </div>
                  </div>
                )}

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
                      className={`py-1.5 px-4 rounded-lg font-bold text-xs flex items-center gap-1.5 text-white shadow-xs transition-colors duration-150 ${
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

            {(showPreview || mobileComposeTab !== 'compose') && (
              <div
                className={`${
                  mobileComposeTab !== 'compose' ? 'block' : 'hidden xl:block'
                } xl:col-span-5 space-y-2.5`}
              >
                <div className="hidden xl:inline-flex bg-white p-1 rounded-lg border border-[#e2e8f0] items-center gap-1 w-full">
                  <button
                    type="button"
                    onClick={() => setRightPaneTab('review')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      rightPaneTab === 'review'
                        ? 'bg-[#0f172a] text-white shadow-xs'
                        : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f8fafc]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Inbox Audit</span>
                  </button>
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

                {rightPaneTab === 'review' ? (
                  <EmailReviewerPanel
                    report={reviewReport}
                    freestyleMode={freestyleMode}
                    onToggleFreestyle={toggleFreestyleMode}
                    subject={subject}
                  />
                ) : rightPaneTab === 'brief' ? (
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
          <InboxConversationsView
            inboxMessages={inboxMessages}
            sentHistory={sentHistory}
            isSyncingInbox={isSyncingInbox}
            onSyncInbox={() => void loadInbox(true)}
            onReplyToThread={(contactEmail, latestSubject) => {
              const formattedSubject = latestSubject.startsWith('Re:')
                ? latestSubject
                : `Re: ${latestSubject}`;
              if (initialTab !== 'compose') {
                router.push(
                  `/?replyTo=${encodeURIComponent(contactEmail)}&replySubject=${encodeURIComponent(formattedSubject)}`
                );
              } else {
                setRecipients([contactEmail]);
                setSubject(formattedSubject);
                setActiveTab('compose');
              }
            }}
          />
        )}

        {activeTab === 'sent' && (
          <SentDispatchesTable sentHistory={sentHistory} onMarkReplied={handleMarkReplied} isLoading={loadingHistory} />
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
