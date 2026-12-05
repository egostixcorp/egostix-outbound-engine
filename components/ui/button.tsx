import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'icon';
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  default: 'bg-[#0f172a] text-white hover:bg-[#1e293b] shadow-xs',
  outline: 'border border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-[#f8fafc]',
  secondary: 'bg-[#f1f5f9] text-[#0f172a] hover:bg-[#e2e8f0]',
  ghost: 'text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a]',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  default: 'h-8 px-3 py-1.5 text-xs',
  sm: 'h-7 px-2.5 text-[11px]',
  icon: 'h-8 w-8 p-0',
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button };
