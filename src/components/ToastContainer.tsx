import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
  X,
  BellRing,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAttendance();

  if (toasts.length === 0) return null;

  const getToastTheme = (type: string) => {
    switch (type) {
      case 'success':
        return {
          rail: 'bg-emerald-500',
          bar: 'bg-emerald-500/85',
          medallion:
            'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/70',
          labelClass: 'text-emerald-700 dark:text-emerald-400',
          badge: 'BERHASIL',
          ring: 'border-emerald-200/80 dark:border-emerald-800/60',
          icon: <CheckCircle2 className="w-4.5 h-4.5" />,
        };
      case 'warning':
        return {
          rail: 'bg-amber-500',
          bar: 'bg-amber-500/85',
          medallion:
            'bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 border-amber-200/80 dark:border-amber-800/70',
          labelClass: 'text-amber-700 dark:text-amber-400',
          badge: 'PERHATIAN',
          ring: 'border-amber-200/80 dark:border-amber-800/60',
          icon: <AlertTriangle className="w-4.5 h-4.5" />,
        };
      case 'error':
        return {
          rail: 'bg-rose-600',
          bar: 'bg-rose-600/85',
          medallion:
            'bg-rose-50 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-800/70',
          labelClass: 'text-rose-700 dark:text-rose-400',
          badge: 'GALAT SISTEM',
          ring: 'border-rose-200/80 dark:border-rose-800/60',
          icon: <XCircle className="w-4.5 h-4.5" />,
        };
      default:
        return {
          rail: 'bg-indigo-600',
          bar: 'bg-indigo-600/85',
          medallion:
            'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border-indigo-200/80 dark:border-indigo-800/70',
          labelClass: 'text-indigo-700 dark:text-indigo-400',
          badge: 'INFORMASI',
          ring: 'border-indigo-200/80 dark:border-indigo-800/60',
          icon: <Info className="w-4.5 h-4.5" />,
        };
    }
  };

  return (
    <div className="fixed top-3 sm:top-5 right-3 sm:right-5 z-[9999] flex flex-col gap-2.5 w-[calc(100%-1.5rem)] sm:w-[400px] max-w-md pointer-events-none">
      {toasts.map((t) => {
        const theme = getToastTheme(t.type);
        return (
          <div
            key={t.id}
            role="status"
            aria-live="polite"
            className={`pointer-events-auto relative overflow-hidden rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border ${theme.ring} shadow-2xl shadow-slate-900/15 dark:shadow-black/50 transition-all duration-300 animate-in slide-in-from-right-4 fade-in`}
          >
            {/* Vertical Accent Rail */}
            <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${theme.rail}`} />

            <div className="pl-4.5 pr-3.5 py-3.5 flex items-start gap-3">
              {/* Structured Icon Medallion */}
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs mt-0.5 ${theme.medallion}`}
              >
                {theme.icon}
              </div>

              {/* Message Content */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.14em] ${theme.labelClass}`}
                  >
                    <BellRing className="w-2.5 h-2.5" />
                    <span>{theme.badge}</span>
                  </span>
                </div>

                <h4 className="text-xs sm:text-[13px] font-black text-slate-900 dark:text-white leading-snug">
                  {t.title}
                </h4>

                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                  {t.message}
                </p>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="p-1.5 -mr-1 -mt-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom 5-second Countdown Progress Strip */}
            <div className="h-[3px] w-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
              <div className={`h-full w-full ${theme.bar} animate-toast-countdown`} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
