'use client';

import React from 'react';
import { SendHorizontal, Reply } from 'lucide-react';
import { DirectEmailMessage } from '@/lib/types';

interface SentDispatchesTableProps {
  sentHistory: DirectEmailMessage[];
  onMarkReplied: (email: string) => void;
}

export default function SentDispatchesTable({
  sentHistory,
  onMarkReplied,
}: SentDispatchesTableProps) {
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
                <th className="py-2 px-3">Subject</th>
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
                  <td className="py-2 px-3 font-semibold text-slate-800 truncate max-w-[200px]">
                    {item.subject}
                  </td>
                  <td className="py-2 px-3 text-[11px] text-slate-600 font-mono truncate max-w-[200px] hidden md:table-cell">
                    {item.from}
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onMarkReplied(item.to[0])}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 inline-flex items-center gap-1"
                        title="Mark replied & stop scheduled follow-ups"
                      >
                        <Reply className="w-2.5 h-2.5" />
                        <span>Mark Replied</span>
                      </button>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase">
                        {item.status}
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
