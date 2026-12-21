'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SelectContextValue {
  value: string;
  onValueChange: (val: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  disabled?: boolean;
  labels: Record<string, string>;
  registerLabel: (val: string, label: string) => void;
}

const SelectContext = createContext<SelectContextValue | null>(null);

export function Select({
  value,
  onValueChange,
  disabled,
  children,
}: {
  value: string;
  onValueChange: (val: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const rootRef = useRef<HTMLDivElement | null>(null);

  const registerLabel = (val: string, label: string) => {
    setLabels((prev) => (prev[val] === label ? prev : { ...prev, [val]: label }));
  };

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <SelectContext.Provider
      value={{ value, onValueChange, open, setOpen, disabled, labels, registerLabel }}
    >
      <div ref={rootRef} className="relative w-full">
        {children}
      </div>
    </SelectContext.Provider>
  );
}

export function SelectTrigger({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = useContext(SelectContext);
  if (!ctx) return null;
  return (
    <button
      type="button"
      disabled={ctx.disabled}
      onClick={() => !ctx.disabled && ctx.setOpen(!ctx.open)}
      aria-expanded={ctx.open}
      className={cn(
        'flex h-9 w-full items-center justify-between rounded-md border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-medium text-[#0f172a] shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
    >
      <span className="truncate">{children}</span>
      <ChevronDown className="h-3.5 w-3.5 text-[#64748b] shrink-0 ml-2" />
    </button>
  );
}

export function SelectValue({ placeholder }: { placeholder?: string }) {
  const ctx = useContext(SelectContext);
  if (!ctx) return null;
  return <span>{ctx.labels[ctx.value] || ctx.value || placeholder || 'Select...'}</span>;
}

export function SelectContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = useContext(SelectContext);
  if (!ctx || !ctx.open) return null;
  return (
    <div
      className={cn(
        'absolute left-0 top-full mt-1 z-50 w-full min-w-[180px] rounded-lg border border-[#e2e8f0] bg-white p-1 shadow-lg max-h-60 overflow-y-auto',
        className
      )}
    >
      {children}
    </div>
  );
}

export function SelectItem({
  value,
  children,
  disabled,
}: {
  value: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const ctx = useContext(SelectContext);
  useEffect(() => {
    if (ctx && typeof children === 'string') {
      ctx.registerLabel(value, children);
    }
  }, [value, children]);

  if (!ctx) return null;
  const selected = ctx.value === value;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        ctx.onValueChange(value);
        ctx.setOpen(false);
      }}
      className={cn(
        'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors',
        selected ? 'bg-slate-100 font-semibold text-[#0f172a]' : 'text-[#334155] hover:bg-slate-50',
        disabled && 'opacity-50 cursor-not-allowed'
      )}
    >
      <span className="truncate">{children}</span>
      {selected && <Check className="h-3.5 w-3.5 text-[#2563eb] shrink-0 ml-2" />}
    </button>
  );
}
