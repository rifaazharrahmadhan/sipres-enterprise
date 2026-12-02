import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  LogOut,
  Sun,
  Moon,
  UserCheck,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { ToastContainer } from '../components/ToastContainer';
import { isAttendanceFlagged } from '../components/GpsAuditTableDrawer';
import { UserAvatar } from '../components/UserAvatar';

export const EmployeeLayout: React.FC = () => {
  const {
    currentUser,
    attendances,
    notifications,
    companyProfile,
    isEmployeeAuthenticated,
    logoutEmployee,
    isDarkMode,
    toggleDarkMode,
    showToast,
  } = useAttendance();
  const navigate = useNavigate();

  const employeeWarningCount = React.useMemo(() => {
    const flaggedCount = attendances.filter(
      (a) => a.userId === currentUser.id && isAttendanceFlagged(a)
    ).length;
    const notifCount = notifications.filter(
      (n) => n.userId === currentUser.id && !n.isRead
    ).length;
    return Math.max(flaggedCount, notifCount);
  }, [attendances, notifications, currentUser.id]);

  // Strict route protection: redirect unauthenticated users to employee login
  React.useEffect(() => {
    if (!isEmployeeAuthenticated) {
      navigate('/employee/login', { replace: true });
    }
  }, [isEmployeeAuthenticated, navigate]);

  const handleLogout = () => {
    logoutEmployee();
    navigate('/employee/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased selection:bg-emerald-600 selection:text-white transition-colors duration-200">
      {/* Sederhana & Bersih: Header Mobile-First Tanpa Sidebar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Logo & Portal Identifier */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">
                  SIPRES
                </span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-600 text-white whitespace-nowrap">
                  Pegawai
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block truncate">
                Akses Mandiri Karyawan
              </p>
            </div>
          </div>

          {/* Right Header: Peringatan Absensi, Identitas Singkat, Dark Mode, & Tombol Logout */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {employeeWarningCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/employee/portal')}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold shadow-sm animate-pulse cursor-pointer"
                title="Ada catatan absensi yang perlu dicek ulang bersama Admin/HRD"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{employeeWarningCount} Peringatan Absen</span>
                <span className="sm:hidden">{employeeWarningCount}</span>
              </button>
            )}

            {/* User Profile Pill */}
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700">
              <UserAvatar
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-6 h-6 rounded-full ring-1 ring-emerald-500"
                iconClassName="w-3.5 h-3.5"
              />
              <div className="text-left text-[11px] leading-tight">
                <p className="font-bold text-slate-900 dark:text-white truncate max-w-[120px]">
                  {currentUser.name}
                </p>
                <p className="text-[9px] font-mono text-slate-400">
                  {currentUser.nik}
                </p>
              </div>
            </div>

            {/* Toggle Dark Mode */}
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={isDarkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              aria-label="Toggle Dark Mode"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            {/* Tombol Kembali ke Beranda / Keluar */}
            <button
              onClick={() => {
                logoutEmployee();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-xs font-bold transition-colors cursor-pointer"
              title="Kembali ke Beranda / Keluar"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Kembali ke Beranda / Keluar</span>
              <span className="sm:hidden">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Konten Portal Karyawan (Mobile-First, Centered, Tanpa Sidebar) */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 overflow-y-auto overflow-x-hidden">
        <Outlet />
      </main>

      {/* Footer Bersih */}
      <footer className="w-full border-t border-slate-200/60 dark:border-slate-800/80 py-4 text-center text-xs text-slate-400">
        <p>
          {companyProfile.appBrandName} &bull; {companyProfile.companyName} ({companyProfile.website})
        </p>
      </footer>

      <ToastContainer />
    </div>
  );
};
