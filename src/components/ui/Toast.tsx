import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../../types/nexora';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon =
          t.variant === 'success' ? CheckCircle2 : t.variant === 'error' ? AlertCircle : Info;
        const accent =
          t.variant === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : t.variant === 'error'
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-blue-600 dark:text-blue-400';

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#162032] border border-slate-200 dark:border-slate-700/80 shadow-xl text-sm text-slate-900 dark:text-slate-100"
          >
            <Icon className={`w-4 h-4 shrink-0 ${accent}`} />
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Meldung schließen"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
