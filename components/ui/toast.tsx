'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
}

interface ToastContextValue {
  push: (
    variant: ToastVariant,
    title: string,
    description?: string,
    action?: ToastAction
  ) => void;
  success: (title: string, description?: string, action?: ToastAction) => void;
  error: (title: string, description?: string, action?: ToastAction) => void;
  warning: (title: string, description?: string, action?: ToastAction) => void;
  info: (title: string, description?: string, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode }
> = {
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />,
  },
  error: {
    container: 'border-red-200 bg-red-50 text-red-950',
    icon: <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />,
  },
  warning: {
    container: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />,
  },
  info: {
    container: 'border-blue-200 bg-blue-50 text-blue-950',
    icon: <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />,
  },
};

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[1100] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const style = VARIANT_STYLES[t.variant];
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-xl border p-3.5 shadow-lg flex items-start gap-2.5 transition-all ${style.container}`}
          >
            {style.icon}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold leading-snug">{t.title}</p>
              {t.description && (
                <p className="text-[11px] opacity-85 mt-0.5 leading-snug">{t.description}</p>
              )}
              {t.action && (
                <div className="mt-1.5">
                  {t.action.href ? (
                    <Link
                      href={t.action.href}
                      onClick={() => onDismiss(t.id)}
                      className="inline-flex items-center text-[11px] font-bold underline underline-offset-2 hover:opacity-80"
                    >
                      {t.action.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        t.action?.onClick?.();
                        onDismiss(t.id);
                      }}
                      className="inline-flex items-center text-[11px] font-bold underline underline-offset-2 hover:opacity-80"
                    >
                      {t.action.label}
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback(
    (
      variant: ToastVariant,
      title: string,
      description?: string,
      action?: ToastAction
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, variant, title, description, action }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action ? 6500 : 4500);
    },
    []
  );

  const value: ToastContextValue = {
    push,
    success: useCallback((t, d, a) => push('success', t, d, a), [push]),
    error: useCallback((t, d, a) => push('error', t, d, a), [push]),
    warning: useCallback((t, d, a) => push('warning', t, d, a), [push]),
    info: useCallback((t, d, a) => push('info', t, d, a), [push]),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
