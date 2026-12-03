'use client';

import React, { useState } from 'react';
import { Eye, Laptop, Smartphone } from 'lucide-react';
import { BrandConfig } from '@/lib/brands';
import { SenderProfile } from '@/lib/senders';

interface MailboxPreviewProps {
  subject: string;
  body: string;
  activeFromEmail: string;
  activeReplyTo: string;
  recipients: string[];
  selectedSender: SenderProfile;
  brandConfig: BrandConfig;
  isMockMode: boolean;
}

export default function MailboxPreview({
  subject,
  body,
  activeFromEmail,
  activeReplyTo,
  recipients,
  selectedSender,
  brandConfig,
  isMockMode,
}: MailboxPreviewProps) {
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');

  return (
    <div className="xl:col-span-5">
      <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs p-3.5 space-y-2.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="text-xs font-bold text-[#0f172a] flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-blue-600" /> Live Preview
          </span>

          <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200 text-[10px]">
            <button
              type="button"
              onClick={() => setPreviewViewport('desktop')}
              className={`px-2 py-0.5 rounded transition-colors flex items-center gap-1 ${
                previewViewport === 'desktop'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Laptop className="w-3 h-3" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('mobile')}
              className={`px-2 py-0.5 rounded transition-colors flex items-center gap-1 ${
                previewViewport === 'mobile'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>Mobile</span>
            </button>
          </div>
        </div>

        <div
          className={`mx-auto bg-white rounded-lg border border-slate-200 p-3.5 space-y-2.5 transition-all ${
            previewViewport === 'mobile' ? 'max-w-[330px]' : 'w-full'
          }`}
        >
          <div className="border-b border-slate-100 pb-2 space-y-1">
            <h4 className="font-bold text-xs text-[#0f172a] leading-tight break-words">
              {subject || '(No subject)'}
            </h4>
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <div className="truncate font-mono">
                From: <strong className="text-slate-800">{activeFromEmail}</strong>
              </div>
              <span>Now</span>
            </div>
            <div className="text-[10px] text-slate-500 font-mono truncate">
              To:{' '}
              <span className="text-slate-800">
                {recipients.length > 0 ? recipients.join(', ') : 'recipient@example.com'}
              </span>
            </div>
          </div>

          <div className="min-h-[160px] text-xs text-slate-800 leading-relaxed font-sans whitespace-pre-wrap">
            {body || (
              <span className="text-slate-400 italic">
                Email content will preview here as you compose...
              </span>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-500 space-y-0.5">
            <div className="font-bold text-slate-800">{selectedSender.name}</div>
            <div>{brandConfig.senders[selectedSender.id]?.role || selectedSender.role}</div>
            <div className="font-mono text-blue-600">{brandConfig.website}</div>
          </div>
        </div>

        <div className="text-[10px] text-[#64748b] font-mono flex items-center justify-between pt-1">
          <span>Reply-To: {activeReplyTo}</span>
          <span>{isMockMode ? 'Mock Mode' : 'Live DKIM'}</span>
        </div>
      </div>
    </div>
  );
}
