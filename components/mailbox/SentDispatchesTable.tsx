'use client';

import React, { useState } from 'react';
import {
  SendHorizontal,
  Reply,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
} from 'lucide-react';
import { DirectEmailMessage } from '@/lib/types';

function toPlainPreview(body?: string): string {
  if (!body) return '';
  return body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

interface SentDispatchesTableProps {
  sentHistory: DirectEmailMessage[];
  onMarkReplied: (email: string) => void;
}

export default function SentDispatchesTable({
  sentHistory,
  onMarkReplied,
}: SentDispatchesTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-[#e2e8f0] flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-[#0f172a] uppercase tracking-wide">
            Sent Dispatches
          </h3>
          <p className="text-[11px] text-[#64748b]">
            Mark a recipient as replied to automatically cancel pending follow-ups.
          </p>
        </div>
        <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
          {sentHistory.length} Sent
        </span>
      </div>

      {sentHistory.length === 0 ? (
        <div className="p-10 text-center text-slate-400 space-y-2">
          <SendHorizontal className="w-7 h-7 mx-auto text-slate-300" />
          <p className="text-xs">No direct emails sent yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2 px-3">Recipient</th>
                <th className="py-2 px-3">Subject &amp; Body</th>
                <th className="py-2 px-3 hidden md:table-cell">From</th>
                <th className="py-2 px-3 text-right">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sentHistory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2 px-3 font-mono font-medium text-slate-900 truncate max-w-[160px]">
                    {item.to.join(', ')}
                  </td>
                  <td className="py-2 px-3 max-w-[320px]">
                    <div className="font-semibold text-slate-800 truncate">{item.subject}</div>
                    {item.body && (
                      <div className="mt-0.5">
                        <div
                          className={`text-[11px] text-[#64748b] ${
                            expandedId === item.id
                              ? 'whitespace-pre-wrap bg-[#f8fafc] p-2 rounded border border-[#e2e8f0] mt-1 max-h-36 overflow-y-auto'
                              : 'truncate'
                          }`}
                        >
                          {expandedId === item.id
                            ? item.format === 'html'
                              ? toPlainPreview(item.body)
                              : item.body
                            : toPlainPreview(item.body)}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId((prev) => (prev === item.id ? null : item.id))
                          }
                          className="text-[10px] font-semibold text-[#2563eb] hover:underline mt-0.5"
                        >
                          {expandedId === item.id ? 'Hide body' : 'Show body'}
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 text-[11px] text-slate-600 font-mono truncate max-w-[200px] hidden md:table-cell">
                    {item.from}
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onMarkReplied(item.to[0])}
                        aria-label={`Mark ${item.to[0] || 'recipient'} as replied`}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 inline-flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                        title="Mark replied & stop scheduled follow-ups"
                      >
                        <Reply className="w-3 h-3" />
                        <span>Mark Replied</span>
                      </button>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-md border font-bold uppercase ${
                          item.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.status === 'failed'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : item.status === 'simulated'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {item.status === 'delivered' ? (
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                        ) : item.status === 'failed' ? (
                          <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                        ) : item.status === 'simulated' ? (
                          <FlaskConical className="w-2.5 h-2.5 text-amber-600" />
                        ) : (
                          <SendHorizontal className="w-2.5 h-2.5 text-blue-600" />
                        )}
                        <span>{item.status}</span>
                      </span>
                    </div>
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
