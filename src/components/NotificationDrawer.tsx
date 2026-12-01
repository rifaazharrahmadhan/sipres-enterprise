import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Clock,
  AlertTriangle,
  CheckCircle,
  MessageSquare,
  DollarSign,
  X,
  CheckCheck,
  Sparkles,
  LogIn,
  LogOut,
  ArrowRight,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { NotificationItem } from '../types/attendance';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ isOpen, onClose }) => {
  const {
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    triggerSampleNotification,
    setActiveView,
  } = useAttendance();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredNotifs = notifications.filter((n) =>
    filter === 'unread' ? !n.isRead : true
  );

  const getVisualMeta = (type: NotificationItem['type']) => {
    switch (type) {
      case 'shift_reminder':
        return {
          icon: <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
          badge: 'JADWAL SHIFT',
          medallion:
            'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200/80 dark:border-indigo-800/70',
          rail: 'bg-indigo-500',
        };
      case 'late_warning':
        return {
          icon: <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
          badge: 'PERINGATAN',
          medallion:
            'bg-rose-50 dark:bg-rose-950/70 border-rose-200/80 dark:border-rose-800/70',
          rail: 'bg-rose-500',
        };
      case 'clock_out_reminder':
        return {
          icon: <LogOut className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
          badge: 'JAM PULANG',
          medallion:
            'bg-amber-50 dark:bg-amber-950/70 border-amber-200/80 dark:border-amber-800/70',
          rail: 'bg-amber-500',
        };
      case 'leave_update':
        return {
          icon: <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
          badge: 'PERIZINAN',
          medallion:
            'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200/80 dark:border-emerald-800/70',
          rail: 'bg-emerald-500',
        };
      case 'helpdesk_reply':
        return {
          icon: <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
          badge: 'PUSAT BANTUAN',
          medallion:
            'bg-sky-50 dark:bg-sky-950/70 border-sky-200/80 dark:border-sky-800/70',
          rail: 'bg-sky-500',
        };
      case 'payroll_ready':
        return {
          icon: <DollarSign className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
          badge: 'REKAPITULASI',
          medallion:
            'bg-violet-50 dark:bg-violet-950/70 border-violet-200/80 dark:border-violet-800/70',
          rail: 'bg-violet-500',
        };
    }
  };

  const handleClickItem = (n: NotificationItem) => {
    markNotificationAsRead(n.id);
    if (n.linkView) {
      setActiveView(n.linkView);

      const routeMap: Record<string, string> = {
        dashboard: '/admin',
        users: '/admin/users',
        leaves: '/admin/leaves',
        payroll: '/admin/payroll',
        helpdesk: '/admin/helpdesk',
        calendar: '/admin/calendar',
        history: '/admin/history',
        offices: '/admin/offices',
        shifts: '/admin/shifts',
        'hr-verification': '/admin/hr-verification',
        'employee-portal': '/employee/portal',
      };

      if (routeMap[n.linkView]) {
        navigate(routeMap[n.linkView]);
      }
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col animate-in slide-in-from-right duration-200">
          {/* Header with Architectural Gradient Depth */}
          <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 text-indigo-300 flex items-center justify-center shadow-inner relative">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-slate-900" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-black text-white tracking-tight">
                    Pusat Notifikasi
                  </h2>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black tabular-nums">
                      {unreadCount} Baru
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Pembaruan Shift, Verifikasi &amp; Status Presensi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Tutup panel notifikasi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Simulation Testing Toolbar */}
          <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/50">
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 mb-2">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Simulasi Pop-up Notifikasi</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => triggerSampleNotification('shift_reminder')}
                className="py-1.5 px-2 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 font-bold hover:bg-indigo-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <LogIn className="w-3 h-3" />
                <span>Masuk Shift</span>
              </button>
              <button
                type="button"
                onClick={() => triggerSampleNotification('late_warning')}
                className="py-1.5 px-2 rounded-xl bg-white dark:bg-slate-800 border border-rose-200/80 dark:border-rose-900 text-rose-800 dark:text-rose-300 font-bold hover:bg-rose-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Terlambat</span>
              </button>
              <button
                type="button"
                onClick={() => triggerSampleNotification('clock_out_reminder')}
                className="py-1.5 px-2 rounded-xl bg-white dark:bg-slate-800 border border-amber-200/80 dark:border-amber-900 text-amber-800 dark:text-amber-300 font-bold hover:bg-amber-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <LogOut className="w-3 h-3" />
                <span>Jam Pulang</span>
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs bg-slate-50/50 dark:bg-slate-900/50">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer tabular-nums ${
                  filter === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Semua ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer tabular-nums ${
                  filter === 'unread'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Belum Dibaca ({unreadCount})
              </button>
            </div>

            <button
              type="button"
              onClick={markAllNotificationsAsRead}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Tandai Dibaca</span>
            </button>
          </div>

          {/* List of Notifications */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {filteredNotifs.length === 0 ? (
              <div className="text-center py-16 text-slate-400 dark:text-slate-500 space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  <Bell className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                </div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Tidak ada notifikasi saat ini
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  Semua pembaruan sistem dan presensi sudah terbaca.
                </p>
              </div>
            ) : (
              filteredNotifs.map((n) => {
                const meta = getVisualMeta(n.type);
                return (
                  <div
                    key={n.id}
                    onClick={() => handleClickItem(n)}
                    className={`relative overflow-hidden p-3.5 rounded-2xl cursor-pointer transition-all border ${
                      !n.isRead
                        ? 'bg-indigo-50/40 dark:bg-indigo-950/30 hover:bg-indigo-50/80 dark:hover:bg-indigo-900/40 border-indigo-200/70 dark:border-indigo-800/60 shadow-2xs'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    {!n.isRead && (
                      <div className={`absolute left-0 top-0 bottom-0 w-1 ${meta.rail}`} />
                    )}

                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-xl border shrink-0 shadow-2xs mt-0.5 ${meta.medallion}`}
                      >
                        {meta.icon}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {meta.badge}
                          </span>
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0" />
                          )}
                        </div>

                        <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {n.title}
                        </h4>

                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed line-clamp-2">
                          {n.message}
                        </p>

                        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 font-medium tabular-nums">
                          <span>{n.timestamp}</span>
                          {n.linkView && (
                            <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-bold hover:underline">
                              <span>Buka Menu</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
