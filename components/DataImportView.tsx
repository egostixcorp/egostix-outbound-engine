'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Database,
  Globe,
  Phone,
  Mail,
} from 'lucide-react';
import { NormalizedResult, Lead } from '@/lib/types';
import {
  parseSpreadsheetBuffer,
  convertNormalizedToLeads,
} from '@/lib/normalizer';

interface DataImportViewProps {
  onCommitLeads: (leads: Lead[]) => void;
  onNavigateToPipeline: () => void;
}

interface NormalizerSummary {
  total: number;
  valid: number;
  emailReady: number;
  socialOnly: number;
  invalid: number;
}

export default function DataImportView({
  onCommitLeads,
  onNavigateToPipeline,
}: DataImportViewProps) {
  const [results, setResults] = useState<NormalizedResult[]>([]);
  const [summary, setSummary] = useState<NormalizerSummary | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [includeSocialOnly, setIncludeSocialOnly] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const { results: parsedResults, summary: parsedSummary } = parseSpreadsheetBuffer(buffer);
      setResults(parsedResults);
      setSummary(parsedSummary);
    } catch (err) {
      console.error('File parsing error', err);
      alert('Error parsing file. Please ensure it is a valid .csv, .xlsx, or .xls file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const leadsToCommit = results.filter(
    (r) => r.isValid && (includeSocialOnly || r.clean.contactChannel === 'email_ready')
  );

  const handleCommit = () => {
    if (leadsToCommit.length === 0) return;
    const newLeads = convertNormalizedToLeads(leadsToCommit);
    onCommitLeads(newLeads);
    onNavigateToPipeline();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#e2e8f0] p-3.5 shadow-xs space-y-3">
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed border-[#cbd5e1] hover:border-[#2563eb] rounded-lg text-center cursor-pointer transition-all hover:bg-[#f8fafc]/50 group ${
            summary ? 'py-3 px-4 flex items-center justify-between gap-3' : 'p-6'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />

          {summary ? (
            <>
              <div className="flex items-center gap-2.5 text-left">
                <UploadCloud className="w-5 h-5 text-[#2563eb] shrink-0" />
                <div>
                  <span className="text-xs font-semibold text-[#0f172a] block">
                    {isProcessing ? 'Parsing spreadsheet...' : 'Upload another CSV / XLSX file'}
                  </span>
                  <span className="text-[11px] text-[#64748b] font-mono">
                    Current: {fileName}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#2563eb] shrink-0">
                Browse file
              </span>
            </>
          ) : (
            <div className="max-w-md mx-auto space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-blue-50 text-[#2563eb] flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-semibold text-[#0f172a]">
                  Click to upload or drag & drop spreadsheet
                </span>
                <p className="text-xs text-[#64748b] mt-0.5">
                  Supports <strong className="text-[#334155]">.CSV</strong>,{' '}
                  <strong className="text-[#334155]">.XLSX</strong>, or{' '}
                  <strong className="text-[#334155]">.XLS</strong> (including multi-section sheets)
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {summary && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#64748b]">
                Parsed: <strong className="text-[#0f172a] font-mono">{summary.total}</strong> rows
              </span>
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-mono text-[11px] font-semibold">
                {summary.emailReady} Email-Ready
              </span>
              <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-mono text-[11px] font-semibold">
                {summary.socialOnly} Social / DM
              </span>
              {summary.invalid > 0 && (
                <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded font-mono text-[11px] font-semibold">
                  {summary.invalid} Invalid
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSocialOnly}
                  onChange={(e) => setIncludeSocialOnly(e.target.checked)}
                  className="rounded border-[#cbd5e1] text-[#2563eb] focus:ring-0 cursor-pointer"
                />
                <span>Include Social / DM leads</span>
              </label>

              <button
                type="button"
                onClick={handleCommit}
                disabled={leadsToCommit.length === 0}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] disabled:bg-slate-300 text-white text-xs font-semibold shadow-xs transition-all"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Commit {leadsToCommit.length} Leads to Pipeline</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[480px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] sticky top-0 z-10 font-semibold">
                  <tr>
                    <th className="py-2 px-3">Business & Contact</th>
                    <th className="py-2 px-3">Email / Phone / Web</th>
                    <th className="py-2 px-3">Locality & Category</th>
                    <th className="py-2 px-3">Signal & Offer</th>
                    <th className="py-2 px-3 text-right">Channel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {results.map((res, i) => (
                    <tr key={i} className="hover:bg-[#f8fafc] transition-colors">
                      <td className="py-2 px-3 max-w-[220px]">
                        <div className="font-semibold text-[#0f172a] truncate">
                          {res.clean.companyName}
                        </div>
                        <div className="text-[11px] text-[#475569] truncate">
                          {res.clean.founderName}
                          {res.original.cin ? (
                            <span className="font-mono text-[10px] text-[#94a3b8] ml-1.5">
                              • {res.original.cin}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-2 px-3 max-w-[240px] space-y-0.5">
                        {res.clean.email ? (
                          <div className="font-mono text-[11px] text-[#0f172a] flex items-center gap-1 truncate">
                            <Mail className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span className="truncate">{res.clean.email}</span>
                          </div>
                        ) : null}
                        {res.clean.phone ? (
                          <div className="font-mono text-[10px] text-[#475569] flex items-center gap-1 truncate">
                            <Phone className="w-3 h-3 text-blue-600 shrink-0" />
                            <span className="truncate">{res.clean.phone}</span>
                          </div>
                        ) : null}
                        {res.clean.website ? (
                          <div className="font-mono text-[10px] text-[#64748b] flex items-center gap-1 truncate">
                            <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{res.clean.domain}</span>
                          </div>
                        ) : null}
                      </td>

                      <td className="py-2 px-3 max-w-[180px]">
                        <div className="text-[11px] font-medium text-[#0f172a] truncate">
                          {res.clean.locality || '—'}
                        </div>
                        <span className="inline-block bg-[#f1f5f9] text-[#334155] border border-[#e2e8f0] px-1.5 py-0.5 rounded text-[10px] font-medium mt-0.5 truncate max-w-full">
                          {res.clean.rawCategory || res.clean.industry}
                        </span>
                      </td>

                      <td className="py-2 px-3 max-w-[230px]">
                        {res.clean.signalGap ? (
                          <div className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded truncate">
                            {res.clean.signalGap}
                          </div>
                        ) : null}
                        {res.clean.recommendedOffer ? (
                          <div className="text-[10px] text-[#64748b] truncate mt-0.5">
                            {res.clean.recommendedOffer}
                          </div>
                        ) : (
                          <div className="font-mono text-[11px] text-[#0f172a]">
                            ₹{(res.clean.capital / 100000).toFixed(1)}L
                          </div>
                        )}
                      </td>

                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {!res.isValid ? (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] text-rose-600 font-semibold"
                            title={res.warnings.join(', ')}
                          >
                            <AlertTriangle className="w-3.5 h-3.5" /> Invalid
                          </span>
                        ) : res.clean.contactChannel === 'email_ready' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Email Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-semibold">
                            Social / DM
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
