'use client';

import React from 'react';
import { Clock, Database, Play, XCircle } from 'lucide-react';
import { FollowUpJob } from '@/lib/types';

interface FollowUpQueueTableProps {
  followUpJobs: FollowUpJob[];
  followUpStorage: 'supabase' | 'local';
  scheduledFollowUpCount: number;
  isProcessingFollowUps: boolean;
  followUpBanner: string | null;
  onDismissBanner: () => void;
  onProcessFollowUps: (forceAll: boolean) => void;
  onMarkReplied: (email: string) => void;
  onCancelJob: (jobId: string) => void;
}

export default function FollowUpQueueTable({
  followUpJobs,
  followUpStorage,
  scheduledFollowUpCount,
  isProcessingFollowUps,
  followUpBanner,
  onDismissBanner,
  onProcessFollowUps,
  onMarkReplied,
  onCancelJob,
}: FollowUpQueueTableProps) {
  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-[#0f172a] uppercase tracking-wide flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#2563eb]" />
            Automatic Follow-Up Queue
          </h3>
          <p className="text-[11px] text-[#64748b] flex items-center gap-1.5">
            <Database className="w-3 h-3" />
            <span>
              Backend:{' '}
              <strong className="font-mono text-[#0f172a]">
                {followUpStorage === 'supabase'
                  ? 'Supabase Postgres'
                  : 'Local JSON (Supabase fallback)'}
              </strong>
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onProcessFollowUps(false)}
            disabled={isProcessingFollowUps}
            className="px-2.5 py-1 rounded-md bg-[#0f172a] hover:bg-[#1e293b] text-white text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <Play className="w-3 h-3" />
            <span>{isProcessingFollowUps ? 'Running...' : 'Run Due Now'}</span>
          </button>
          {scheduledFollowUpCount > 0 && (
            <button
              type="button"
              onClick={() => onProcessFollowUps(true)}
              disabled={isProcessingFollowUps}
              title="Force-send all scheduled follow-ups immediately for testing"
              className="px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-semibold"
            >
              Send All Scheduled (Test)
            </button>
          )}
        </div>
      </div>

      {followUpBanner && (
        <div className="mx-4 mt-3 p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-between">
          <span>{followUpBanner}</span>
          <button
            type="button"
            onClick={onDismissBanner}
            className="text-blue-600 hover:text-blue-900 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {followUpJobs.length === 0 ? (
        <div className="p-10 text-center text-slate-400 space-y-2">
          <Clock className="w-7 h-7 mx-auto text-slate-300" />
          <p className="text-xs">
            No follow-ups scheduled yet. Send an email with{' '}
            <strong>Auto Follow-Up (+3d / +7d)</strong> enabled.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2 px-3">Recipient</th>
                <th className="py-2 px-3">Touch & Subject</th>
                <th className="py-2 px-3">Scheduled For</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {followUpJobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2 px-3">
                    <div className="font-mono font-semibold text-[#0f172a] truncate max-w-[170px]">
                      {job.recipientEmail}
                    </div>
                    {job.companyName && (
                      <div className="text-[10px] text-[#64748b] truncate max-w-[170px]">
                        {job.companyName}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3">
                    <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded mr-1.5">
                      Touch {job.touchStage} (+{job.delayDays}d)
                    </span>
                    <span className="font-medium text-slate-800 truncate">{job.subject}</span>
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-[#64748b]">
                    {new Date(job.nextSendAt).toLocaleDateString()}
                  </td>
                  <td className="py-2 px-3">
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold uppercase border ${
                        job.status === 'scheduled'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : job.status === 'sent'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : job.status === 'replied'
                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {job.status}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    {job.status === 'scheduled' && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onMarkReplied(job.recipientEmail)}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200"
                          title="Prospect replied — stop follow-ups"
                        >
                          Replied
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelJob(job.id)}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Cancel follow-up"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
