'use client';

import * as React from 'react';
import { ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';

export function ChartContainer({
  children,
  className,
}: {
  children: React.ReactElement;
  className?: string;
}) {
  return (
    <div className={cn('w-full h-[260px] text-xs', className)}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export function ChartTooltip({
  content,
  ...props
}: React.ComponentProps<typeof Tooltip>) {
  return (
    <Tooltip
      content={
        content || (
          <div className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs shadow-md" />
        )
      }
      {...props}
    />
  );
}

export function ChartTooltipContent({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-xs shadow-lg space-y-1">
      {label && <div className="font-semibold text-[#0f172a]">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#64748b]">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color || '#0f172a' }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-[#0f172a]">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}
