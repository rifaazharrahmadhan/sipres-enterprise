import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileText,
  CheckCircle2,
  MapPin,
  Clock,
  FileSpreadsheet,
  Building,
  X,
  Headphones,
  DoorOpen,
  Calendar,
  QrCode,
  ChevronDown,
  Settings,
  Building2,
  History,
  KeyRound,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { CompanyProfileModal } from './CompanyProfileModal';
import { AccountSettingsModal } from './AccountSettingsModal';

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenClockIn: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isMobileOpen,
  onCloseMobile,
}) => {
  const {
    currentUser,
    users,
    attendances,
    leaveRequests,
    remoteWorkRequests,
    helpdeskTickets,
    offices,
    isHRD,
    todayDate,
    employeeProfileChangesCount,
    clearEmployeeProfileChanges,
  } = useAttendance();

  const navigate = useNavigate();
  const location = useLocation();

  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const pendingLeavesCount = leaveRequests.filter((r) => r.status === 'pending').length;
  const pendingRemoteTodayCount = remoteWorkRequests.filter(
    (r) => r.date === todayDate && r.status === 'pending'
  ).length;
  const remoteKeys = new Set(remoteWorkRequests.map((r) => `${r.userId}_${r.date}`));
  const needReviewAttendancesCount = attendances.filter((a) => {
    const isKiosk =
      (a.notes || '').toLowerCase().includes('kiosk') ||
      (a.verifiedBy || '').toLowerCase().includes('kiosk');
    if (isKiosk) return false;
    if (a.workMode === 'WFO' && a.clockInIsInRadius) return false;
    if (remoteKeys.has(`${a.userId}_${a.date}`)) return false;
    const vb = (a.verifiedBy || '').toLowerCase();
    const isFlagged =
      a.isVerified === false &&
      (vb.includes('tolak') ||
        vb.includes('anomali') ||
        vb.includes('flag') ||
        vb.includes('peringatan') ||
        vb.includes('dicek ulang'));
    if (a.isVerified === true || isFlagged) return false;
    return true;
  }).length;
  const pendingVerificationCount = pendingRemoteTodayCount + needReviewAttendancesCount;
  const openTicketsCount = helpdeskTickets.filter((t) => t.status !== 'resolved').length;
  const todayAttendances = attendances.filter((a) => a.date === todayDate);
  const todayScannedCount = todayAttendances.length;
  const dashboardIncomingCount =
    todayAttendances.length +
    pendingLeavesCount +
    pendingVerificationCount +
    openTicketsCount +
    employeeProfileChangesCount;
  const currentOffice = offices.find((o) => o.id === currentUser.officeId) || offices[0];

  const menuSignatures = React.useMemo(
    () => ({
      dashboard:
        dashboardIncomingCount > 0
          ? `${todayAttendances.length}:${pendingLeavesCount}:${pendingVerificationCount}:${openTicketsCount}:${employeeProfileChangesCount}:${todayAttendances.map((a) => `${a.id}-${a.clockOut || ''}`).join(',')}`
          : '',
      users:
        employeeProfileChangesCount > 0 ? `emp:${employeeProfileChangesCount}` : '',
      leaves:
        pendingLeavesCount > 0
          ? `leaves:${leaveRequests.filter((r) => r.status === 'pending').map((r) => r.id).join(',')}`
          : '',
      barcode:
        todayScannedCount > 0
          ? `barcode:${todayDate}:${todayAttendances.map((a) => `${a.id}-${a.clockOut || ''}-${a.overtimeMinutes || 0}-${a.isOvertimeActive ? 1 : 0}`).join(',')}`
          : '',
      helpdesk:
        openTicketsCount > 0
          ? `tickets:${helpdeskTickets.filter((t) => t.status !== 'resolved').map((t) => `${t.id}-${t.updatedAt}`).join(',')}`
          : '',
    }),
    [
      dashboardIncomingCount,
      todayAttendances,
      pendingLeavesCount,
      pendingVerificationCount,
      openTicketsCount,
      employeeProfileChangesCount,
      leaveRequests,
      todayScannedCount,
      todayDate,
      helpdeskTickets,
    ]
  );

  const [seenMenuSignatures, setSeenMenuSignatures] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('sipres_sidebar_seen_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  const markMenuAsSeen = React.useCallback(
    (menuKey: keyof typeof menuSignatures, sig: string) => {
      setSeenMenuSignatures((prev) => {
        if (prev[menuKey] === sig) return prev;
        const next = { ...prev, [menuKey]: sig };
        try {
          localStorage.setItem('sipres_sidebar_seen_v1', JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  useEffect(() => {
    if (location.pathname === '/admin' || location.pathname === '/admin/') {
      if (menuSignatures.dashboard) markMenuAsSeen('dashboard', menuSignatures.dashboard);
    } else if (location.pathname.startsWith('/admin/users')) {
      if (employeeProfileChangesCount > 0) clearEmployeeProfileChanges();
      if (menuSignatures.users) markMenuAsSeen('users', menuSignatures.users);
    } else if (location.pathname.startsWith('/admin/leaves')) {
      if (menuSignatures.leaves) markMenuAsSeen('leaves', menuSignatures.leaves);
    } else if (location.pathname.startsWith('/admin/barcode-attendance')) {
      if (menuSignatures.barcode) markMenuAsSeen('barcode', menuSignatures.barcode);
    } else if (location.pathname.startsWith('/admin/helpdesk')) {
      if (menuSignatures.helpdesk) markMenuAsSeen('helpdesk', menuSignatures.helpdesk);
    }
  }, [
    location.pathname,
    menuSignatures,
    employeeProfileChangesCount,
    clearEmployeeProfileChanges,
    markMenuAsSeen,
  ]);

  const showDashboardDot =
    Boolean(menuSignatures.dashboard) &&
    seenMenuSignatures.dashboard !== menuSignatures.dashboard &&
    !(location.pathname === '/admin' || location.pathname === '/admin/');
  const showUsersDot =
    Boolean(menuSignatures.users) &&
    seenMenuSignatures.users !== menuSignatures.users &&
    !location.pathname.startsWith('/admin/users');
  const showLeavesDot =
    Boolean(menuSignatures.leaves) &&
    seenMenuSignatures.leaves !== menuSignatures.leaves &&
    !location.pathname.startsWith('/admin/leaves');
  const showBarcodeDot =
    Boolean(menuSignatures.barcode) &&
    seenMenuSignatures.barcode !== menuSignatures.barcode &&
    !location.pathname.startsWith('/admin/barcode-attendance');
  const showHelpdeskDot =
    Boolean(menuSignatures.helpdesk) &&
    seenMenuSignatures.helpdesk !== menuSignatures.helpdesk &&
    !location.pathname.startsWith('/admin/helpdesk');

  const handleNavClick = (path: string) => {
    if (path === '/admin' && menuSignatures.dashboard) {
      markMenuAsSeen('dashboard', menuSignatures.dashboard);
    }
    if (path === '/admin/users') {
      if (employeeProfileChangesCount > 0) clearEmployeeProfileChanges();
      if (menuSignatures.users) markMenuAsSeen('users', menuSignatures.users);
    }
    if (path === '/admin/leaves' && menuSignatures.leaves) {
      markMenuAsSeen('leaves', menuSignatures.leaves);
    }
    if (path === '/admin/barcode-attendance' && menuSignatures.barcode) {
      markMenuAsSeen('barcode', menuSignatures.barcode);
    }
    if (path === '/admin/helpdesk' && menuSignatures.helpdesk) {
      markMenuAsSeen('helpdesk', menuSignatures.helpdesk);
    }
    navigate(path);
    onCloseMobile();
  };

  const isActive = (path: string) => {
    if (path === '/admin') {
      return location.pathname === '/admin' || location.pathname === '/admin/';
    }
    return location.pathname.startsWith(path);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 w-64 h-full shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col transition-transform duration-300 ease-in-out md:translate-x-0 select-none print:hidden ${
          isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Mobile Header in Sidebar */}
        <div className="md:hidden shrink-0 flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Building className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span className="font-black text-slate-900 dark:text-white">SIPRES Enterprise</span>
          </div>
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Compact Workspace Status + Dropdown (Edit Nama Perusahaan & Settings Password) */}
        <div className="shrink-0 p-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 relative">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {isHRD ? 'Workspace HRD' : 'Workspace Admin'}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200/50 dark:border-emerald-800/50">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Online
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsWorkspaceMenuOpen((prev) => !prev)}
            className="mt-2 w-full flex items-center gap-2 p-1.5 -mx-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors text-left cursor-pointer group"
            title="Klik untuk Edit Nama Perusahaan atau Settings Password"
          >
            <div className="w-7 h-7 rounded-lg bg-indigo-600/10 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Building className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {currentOffice.name.split(' - ')[0]}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                Radius Geofence: {currentOffice.radiusMeters}m
              </p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform shrink-0 ${
                isWorkspaceMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isWorkspaceMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsWorkspaceMenuOpen(false)}
              />
              <div className="absolute left-3 right-3 top-full mt-1 z-50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 space-y-1 text-xs animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsWorkspaceMenuOpen(false);
                    setIsCompanyModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer"
                >
                  <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Edit Nama Perusahaan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsWorkspaceMenuOpen(false);
                    setIsSettingsModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>Ganti Password Admin</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Navigation list: KHUSUS MENU ADMIN (Tanpa Portal Karyawan & Kiosk Scanner) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-4">
          
          {/* GRUP 1: UTAMA & MANAJEMEN HR */}
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Menu Utama Admin
            </div>

            {/* Dashboard Admin (Realtime) */}
            <button
              onClick={() => handleNavClick('/admin')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 group ${
                isActive('/admin') && location.pathname === '/admin'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-white/10'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <LayoutDashboard
                  className={`w-4 h-4 shrink-0 ${
                    isActive('/admin') && location.pathname === '/admin'
                      ? 'text-indigo-300'
                      : 'text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform'
                  }`}
                />
                <span className="truncate">Dashboard Monitoring</span>
              </div>
              {showDashboardDot && (
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" aria-label="Ada pembaruan" />
              )}
            </button>

            {/* Kelola Pegawai / Karyawan */}
            <button
              onClick={() => handleNavClick('/admin/users')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/users')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-purple-500" />
                <span>Kelola Pegawai</span>
              </div>
              {showUsersDot && (
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" aria-label="Ada pembaruan" />
              )}
            </button>

            {/* Persetujuan Cuti & Izin (Realtime) */}
            <button
              onClick={() => handleNavClick('/admin/leaves')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/leaves')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-amber-500" />
                <span>Pengajuan Cuti (PDF)</span>
              </div>
              {showLeavesDot && (
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" aria-label="Ada pembaruan" />
              )}
            </button>

            {/* Presensi Barcode Karyawan (Realtime per Shift + Histori Tanggal) */}
            <button
              onClick={() => handleNavClick('/admin/barcode-attendance')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/barcode-attendance')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="truncate">Presensi Barcode Karyawan</span>
              </div>
              {showBarcodeDot && (
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" aria-label="Ada pembaruan" />
              )}
            </button>

            {/* Verifikasi Kehadiran & Izin WFH/WFA (Realtime) */}
            <button
              onClick={() => handleNavClick('/admin/hr-verification')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/hr-verification')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
                <span className="truncate">Verifikasi &amp; Izin WFH/WFA</span>
              </div>
              {pendingVerificationCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-600 text-white shrink-0 font-mono tabular-nums">
                  {pendingVerificationCount}
                </span>
              )}
            </button>
          </div>

          <div className="h-px bg-slate-100 dark:bg-slate-800 my-2" />

          {/* GRUP 2: PENGATURAN OPERASIONAL & PERUSAHAAN */}
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Pengaturan Kantor & Shift
            </div>

            {/* Kantor & Geofence GPS */}
            <button
              onClick={() => handleNavClick('/admin/offices')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/offices')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-rose-500" />
                <span>Kantor & Geofence</span>
              </div>
            </button>

            {/* Kelola Shift Kerja */}
            <button
              onClick={() => handleNavClick('/admin/shifts')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/shifts')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-blue-500" />
                <span>Kelola Shift Kerja</span>
              </div>
            </button>

            {/* Laporan Rekap Payroll */}
            <button
              onClick={() => handleNavClick('/admin/payroll')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/payroll')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                <span>{isHRD ? 'Laporan Payroll' : 'Laporan Rekap Presensi'}</span>
              </div>
            </button>

            {/* Riwayat Kehadiran */}
            <button
              onClick={() => handleNavClick('/admin/history')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/history')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <History className="w-4 h-4 text-slate-500" />
                <span>Riwayat Kehadiran</span>
              </div>
            </button>

            {/* Kalender */}
            <button
              onClick={() => handleNavClick('/admin/calendar')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/calendar')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-amber-500" />
                <span>Kalender</span>
              </div>
            </button>

            {/* Helpdesk (Realtime) */}
            <button
              onClick={() => handleNavClick('/admin/helpdesk')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive('/admin/helpdesk')
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Headphones className="w-4 h-4 text-indigo-500" />
                <span>Pusat Bantuan HRD</span>
              </div>
              {showHelpdeskDot && (
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" aria-label="Ada pembaruan" />
              )}
            </button>

            {/* Ganti Password Admin (Firestore admin_users) */}
            <button
              type="button"
              onClick={() => {
                setIsSettingsModalOpen(true);
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-rose-500" />
                <span>Ganti Password Admin</span>
              </div>
            </button>
          </div>
        </div>

        {/* Office Geofence & System Status Footer */}
        <div className="shrink-0 p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
          {/* Active Geofence Indicator */}
          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-2xs">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 dark:text-slate-200">
              <MapPin className="w-3.5 h-3.5 text-rose-500" />
              <span className="truncate">{currentOffice.name}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500 dark:text-slate-400">
              <span>Radius Aman:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{currentOffice.radiusMeters} Meter</span>
            </div>
          </div>

          {/* Return to Landing Button */}
          <button
            onClick={() => {
              navigate('/');
              onCloseMobile();
            }}
            className="w-full py-1.5 px-2 rounded-lg text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors border border-dashed border-slate-300 dark:border-slate-700"
          >
            <DoorOpen className="w-3 h-3 text-slate-500" />
            <span>Ke Halaman Utama</span>
          </button>
        </div>
      </aside>

      {/* Modals opened from Workspace Admin Ava Dropdown */}
      <CompanyProfileModal
        isOpen={isCompanyModalOpen}
        onClose={() => setIsCompanyModalOpen(false)}
      />
      <AccountSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />
    </>
  );
};
