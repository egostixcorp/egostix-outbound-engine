'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  Inbox,
  RefreshCw,
  Reply,
  SendHorizontal,
  User,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { DirectEmailMessage } from '@/lib/types';
import type { InboundEmailMessage } from '@/lib/inbound-store';

interface ThreadMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  from: string;
  to: string[];
  subject: string;
  body: string;
  timestamp: string;
  status?: DirectEmailMessage['status'];
}

interface ConversationThread {
  contactEmail: string;
  latestSubject: string;
  latestAt: string;
  messages: ThreadMessage[];
}

function extractEmail(raw?: string): string {
  if (!raw) return '';
  const match = raw.match(/<([^>]+)>/);
  return (match?.[1] || raw).trim().toLowerCase();
}

function toPlainBody(body?: string): string {
  if (!body) return '';
  return body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

interface InboxConversationsViewProps {
  inboxMessages: InboundEmailMessage[];
  sentHistory: DirectEmailMessage[];
  isSyncingInbox: boolean;
  onSyncInbox: () => void;
  onReplyToThread: (contactEmail: string, subject: string) => void;
}

export default function InboxConversationsView({
  inboxMessages,
  sentHistory,
  isSyncingInbox,
  onSyncInbox,
  onReplyToThread,
}: InboxConversationsViewProps) {
  const [selectedContact, setSelectedContact] = useState<string>('');
  const [expandedQuotedIds, setExpandedQuotedIds] = useState<Record<string, boolean>>({});

  const threads = useMemo<ConversationThread[]>(() => {
    const byContact = new Map<string, ThreadMessage[]>();

    for (const msg of inboxMessages) {
      const contact = extractEmail(msg.from);
      if (!contact) continue;
      const list = byContact.get(contact) || [];
      list.push({
        id: `in_${msg.id}`,
        direction: 'inbound',
        from: msg.from,
        to: msg.to,
        subject: msg.subject,
        body: msg.text || toPlainBody(msg.html),
        timestamp: msg.receivedAt,
      });
      byContact.set(contact, list);
    }

    for (const sent of sentHistory) {
      for (const rawTo of sent.to) {
        const contact = extractEmail(rawTo);
        if (!contact || !byContact.has(contact)) continue;
        const list = byContact.get(contact)!;
        list.push({
          id: `out_${sent.id}`,
          direction: 'outbound',
          from: sent.from,
          to: sent.to,
          subject: sent.subject,
          body: sent.format === 'html' ? toPlainBody(sent.body) : sent.body || '',
          timestamp: sent.sentAt,
          status: sent.status,
        });
      }
    }

    const result: ConversationThread[] = [];
    for (const [contactEmail, msgs] of byContact.entries()) {
      const sorted = [...msgs].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
      const latest = sorted[sorted.length - 1];
      result.push({
        contactEmail,
        latestSubject: latest?.subject || '(No Subject)',
        latestAt: latest?.timestamp || new Date().toISOString(),
        messages: sorted,
      });
    }

    return result.sort(
      (a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime()
    );
  }, [inboxMessages, sentHistory]);

  useEffect(() => {
    if (threads.length > 0 && !threads.some((t) => t.contactEmail === selectedContact)) {
      setSelectedContact(threads[0].contactEmail);
    }
  }, [threads, selectedContact]);

  const activeThread =
    threads.find((t) => t.contactEmail === selectedContact) || threads[0] || null;

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Inbox className="w-4 h-4 text-[#2563eb]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
            Conversations ({threads.length})
          </span>
          <span className="text-[11px] text-[#64748b] hidden sm:inline">
            • 2-way sent &amp; received timeline
          </span>
        </div>
        <button
          type="button"
          onClick={onSyncInbox}
          disabled={isSyncingInbox}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#334155] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
        >
          <RefreshCw className={`w-3 h-3 ${isSyncingInbox ? 'animate-spin motion-reduce:animate-none text-[#2563eb]' : ''}`} />
          <span>Sync Resend Inbox</span>
        </button>
      </div>

      {threads.length === 0 ? (
        <div className="p-12 text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-blue-50 text-[#2563eb] flex items-center justify-center mx-auto">
            <Inbox className="w-5 h-5" />
          </div>
          <div className="text-xs font-bold text-[#0f172a]">No inbound conversations yet</div>
          <p className="text-[11px] text-[#64748b] max-w-md mx-auto leading-relaxed">
            Enable <strong>Receiving</strong> on your outreach domain in Resend and point the{' '}
            <code className="font-mono">email.received</code> webhook to{' '}
            <code className="font-mono">/api/webhooks/resend</code>.
          </p>
        </div>
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-12 lg:h-[calc(100vh-14rem)] min-h-[520px] overflow-hidden">
          {/* Left Master List */}
          <div className="lg:col-span-4 max-h-[260px] lg:max-h-none min-h-0 lg:h-full border-b lg:border-b-0 lg:border-r border-[#e2e8f0] overflow-y-auto divide-y divide-[#f1f5f9] bg-[#fafafa]">
            {threads.map((thread) => {
              const isSelected = activeThread?.contactEmail === thread.contactEmail;
              return (
                <button
                  key={thread.contactEmail}
                  type="button"
                  onClick={() => setSelectedContact(thread.contactEmail)}
                  className={`w-full text-left p-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563eb] ${
                    isSelected
                      ? 'bg-white border-l-2 border-l-[#2563eb] shadow-2xs'
                      : 'hover:bg-white/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#0f172a] text-white'
                            : 'bg-blue-50 text-[#2563eb] border border-blue-200'
                        }`}
                      >
                        {(thread.contactEmail[0] || '?').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0f172a] truncate">
                          {thread.latestSubject}
                        </div>
                        <div className="text-[10px] font-mono text-[#64748b] truncate">
                          {thread.contactEmail}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#f1f5f9] text-[#475569] shrink-0">
                      {thread.messages.length}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detail Thread */}
          {activeThread && (
            <div className="lg:col-span-8 flex flex-col min-h-0 bg-white">
              <div className="px-4 py-3 border-b border-[#f1f5f9] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-[#0f172a] truncate">
                    {activeThread.latestSubject}
                  </h4>
                  <div className="text-[11px] font-mono text-[#64748b] truncate">
                    {activeThread.contactEmail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onReplyToThread(activeThread.contactEmail, activeThread.latestSubject)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[11px] font-semibold cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
                >
                  <Reply className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {activeThread.messages.map((msg) => {
                  const isOutbound = msg.direction === 'outbound';
                  const quoteIdx = !isOutbound
                    ? msg.body.search(/\r?\nOn .+wrote:\s*[\r\n]/i)
                    : -1;
                  const cleanBody =
                    quoteIdx > -1 ? msg.body.slice(0, quoteIdx).trim() : msg.body.trim();
                  const quoted = quoteIdx > -1 ? msg.body.slice(quoteIdx).trim() : '';
                  const isQuoteOpen = Boolean(expandedQuotedIds[msg.id]);

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isOutbound ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`w-full max-w-[90%] rounded-xl border p-3 space-y-1.5 ${
                          isOutbound
                            ? 'bg-[#eff6ff] border-blue-200'
                            : 'bg-[#f8fafc] border-[#e2e8f0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <div className="flex items-center gap-1.5 font-semibold min-w-0">
                            {isOutbound ? (
                              <span className="inline-flex items-center gap-1 text-[#1d4ed8]">
                                <SendHorizontal className="w-3 h-3 shrink-0" />
                                <span>You (Sent)</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#0f172a] truncate">
                                <User className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span className="truncate">{msg.from}</span>
                              </span>
                            )}
                            {isOutbound && msg.status && (
                              <span className="font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-blue-200 text-[#2563eb] text-[9px]">
                                {msg.status}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[#94a3b8] shrink-0">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>

                        <div className="text-xs text-[#0f172a] whitespace-pre-wrap leading-relaxed">
                          {cleanBody || '(No text body)'}
                        </div>

                        {quoted && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedQuotedIds((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#64748b] hover:text-[#0f172a] cursor-pointer"
                            >
                              {isQuoteOpen ? (
                                <>
                                  <ChevronUp className="w-3 h-3" />
                                  <span>Hide quoted thread</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3 h-3" />
                                  <span>Show quoted thread</span>
                                </>
                              )}
                            </button>
                            {isQuoteOpen && (
                              <div className="mt-1.5 text-[11px] text-[#64748b] bg-white border border-[#e2e8f0] rounded-lg p-2.5 whitespace-pre-wrap max-h-32 overflow-y-auto">
                                {quoted}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
