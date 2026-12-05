import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'emerald' | 'teal' | 'amber' | 'blue';
}

const BADGE_VARIANTS: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-[#0f172a] text-white border-transparent',
  secondary: 'bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]',
  outline: 'bg-white text-[#334155] border-[#e2e8f0]',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
};

export function Badge({ className, variant = 'secondary', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap',
        BADGE_VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}
