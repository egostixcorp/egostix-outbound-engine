'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Database,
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

export default function DataImportView({
  onCommitLeads,
  onNavigateToPipeline,
}: DataImportViewProps) {
  const [results, setResults] = useState<NormalizedResult[]>([]);
  const [summary, setSummary] = useState<{ total: number; valid: number; invalid: number } | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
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

  const handleCommit = () => {
    if (results.length === 0) return;
    const validResults = results.filter((r) => r.isValid);
    const newLeads = convertNormalizedToLeads(validResults);
    onCommitLeads(newLeads);
    onNavigateToPipeline();
  };

  return (
    <div className="space-y-4">
      {/* Compact Upload Zone & Sample Trigger */}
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
                    Upload another CSV / XLSX file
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
                  <strong className="text-[#334155]">.XLS</strong>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Processed Results Comparison Table */}
      {summary && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-xs">
              <span className="text-[#64748b]">
                Parsed: <strong className="text-[#0f172a] font-mono">{summary.total}</strong> rows from{' '}
                <span className="font-mono text-[#2563eb]">{fileName}</span>
              </span>
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-mono text-[11px] font-semibold">
                {summary.valid} Valid
              </span>
              {summary.invalid > 0 && (
                <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded font-mono text-[11px] font-semibold">
                  {summary.invalid} Warnings
                </span>
              )}
            </div>

            <button
              onClick={handleCommit}
              disabled={summary.valid === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold shadow-sm transition-all"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Commit {summary.valid} Clean Leads to Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Normalization Diff Table */}
          <div className="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden shadow-sm">
            <div className="overflow-x-auto max-h-[460px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] sticky top-0 z-10 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Raw Input (Before)</th>
                    <th className="py-2.5 px-3">Normalized Output (After)</th>
                    <th className="py-2.5 px-3">Valuation / Capital Tier</th>
                    <th className="py-2.5 px-3">Vertical</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {results.map((res, i) => (
                    <tr key={i} className="hover:bg-[#f8fafc] transition-colors">
                      {/* Before (Raw) */}
                      <td className="py-2.5 px-3 max-w-[260px]">
                        <div className="font-mono text-[11px] text-[#94a3b8] line-through truncate">
                          {res.original.companyName || 'N/A'}
                        </div>
                        <div className="text-[11px] text-[#64748b] truncate">
                          {res.original.founderName || 'N/A'} • <span className="font-mono text-[#94a3b8]">{res.original.email}</span>
                        </div>
                      </td>

                      {/* After (Cleaned) */}
                      <td className="py-2.5 px-3 max-w-[280px]">
                        <div className="font-semibold text-[#0f172a] truncate">
                          {res.clean.companyName}
                        </div>
                        <div className="text-[11px] text-[#475569] flex items-center gap-1.5">
                          <span className="font-medium text-[#2563eb]">{res.clean.founderName}</span>
                          <span className="text-[#cbd5e1]">•</span>
                          <span className="font-mono text-[#0f172a] truncate">{res.clean.email}</span>
                        </div>
                      </td>

                      {/* Capital Tier */}
                      <td className="py-2.5 px-3">
                        <div className="font-mono text-xs font-semibold text-[#0f172a]">
                          ₹{(res.clean.capital / 100000).toFixed(1)}L
                        </div>
                        <span
                          className={`inline-block text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold mt-0.5 ${
                            res.clean.capitalTier === '<10L'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {res.clean.capitalTier === '<10L' ? 'Seed (<10L)' : 'Growth (≥10L)'}
                        </span>
                      </td>

                      {/* Vertical */}
                      <td className="py-2.5 px-3">
                        <span className="inline-block bg-[#f1f5f9] text-[#334155] border border-[#e2e8f0] px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap">
                          {res.clean.industry}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3 text-right">
                        {res.isValid ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Cleaned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-rose-600 font-semibold" title={res.warnings.join(', ')}>
                            <AlertTriangle className="w-3.5 h-3.5" /> Invalid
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
