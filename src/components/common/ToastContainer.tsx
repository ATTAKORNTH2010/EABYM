import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useTrading } from '../../context/TradingContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useTrading();

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-3 bottom-20 left-3 z-50 flex flex-col gap-2 md:right-5 md:bottom-5 md:left-auto md:w-96">
      {toasts.map((toast) => {
        const meta = {
          success: {
            icon: CheckCircle2,
            border: 'border-emerald-500/35',
            accent: 'text-emerald-500',
          },
          info: {
            icon: Info,
            border: 'border-sky-500/35',
            accent: 'text-sky-500',
          },
          warning: {
            icon: AlertTriangle,
            border: 'border-amber-500/35',
            accent: 'text-amber-500',
          },
          danger: {
            icon: XCircle,
            border: 'border-rose-500/35',
            accent: 'text-rose-500',
          },
        }[toast.type];

        const Icon = meta.icon;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white/95 p-3 shadow-xl backdrop-blur-md dark:bg-[#141c2e]/95 ${meta.border}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.accent}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 sm:text-sm dark:text-white">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
