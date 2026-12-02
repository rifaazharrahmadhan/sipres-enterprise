import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Bell,
  ChevronDown,
  Building2,
  Shield,
  Menu,
  LogOut,
  Sun,
  Moon,
  Lightbulb,
  Settings,
  QrCode,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { DemoGuideModal } from './DemoGuideModal';
import { CompanyProfileModal } from './CompanyProfileModal';
import { AccountSettingsModal } from './AccountSettingsModal';
import { UserAvatar } from './UserAvatar';

interface HeaderProps {
  onOpenNotifications: () => void;
  onOpenCalendarSync: () => void;
  onOpenFirebaseModal?: () => void;
  onOpenMobileSidebar: () => void;
  onOpenClockIn: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNotifications,
  onOpenMobileSidebar,
}) => {
  const {
    currentUser,
    switchRole,
    unreadNotificationsCount,
    todayAttendance,
    setActiveView,
    logout,
    logoutAdmin,
    isDarkMode,
    toggleDarkMode,
    isAdminAuthenticated,
    companyProfile,
  } = useAttendance();
  const navigate = useNavigate();

  const [currentTime, setCurrentTime] = useState<string>('');
  const [currentDate, setCurrentDate] = useState<string>('');
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [isDemoGuideOpen, setIsDemoGuideOpen] = useState(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
      setCurrentDate(
        now.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200 print:hidden">
      <div className="w-full px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left Side: Logo & Judul SIPRES */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-none md:w-64">
          <button
            onClick={onOpenMobileSidebar}
            className="md:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-hidden shrink-0"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div
            onClick={() => {
              setActiveView('landing');
              navigate('/');
            }}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group select-none min-w-0"
            title="Ke Halaman Utama (Landing / Login)"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
              <Building2 className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  SIPRES
                </span>
                <span className="px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-black tracking-wider uppercase bg-indigo-600 text-white shadow-xs">
                  Enterprise
                </span>
              </div>
              <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block truncate max-w-[180px]">
                {companyProfile.companyName}
              </p>
            </div>
          </div>
        </div>

        {/* Center: Live Digital Clock & Shift Status (Desktop) */}
        <div className="hidden lg:flex items-center gap-3 px-4 py-1.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm tracking-wide">
              {currentTime || '08:00:00'} WIB
            </span>
          </div>
          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{currentDate}</span>
          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <div className="text-xs">
            {todayAttendance?.clockIn ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                Sudah Masuk ({todayAttendance.clockIn})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md">
                Belum Clock-In
              </span>
            )}
          </div>
        </div>

        {/* Right Side: Bersih & Rapi ([Ikon Dark Mode, Notifikasi] -> [1 Profil User dengan Dropdown]) */}
        <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
          {/* Utility Icons (Dark Mode, Notifikasi) */}
          <div className="flex items-center gap-0.5 sm:gap-2">
            {/* Dark / Light Mode Toggle Button */}
            <button
              onClick={toggleDarkMode}
              title={isDarkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Malam (Dark Mode)'}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
              )}
            </button>

            {/* Notifications Bell */}
            <button
              onClick={onOpenNotifications}
              title="Pusat Notifikasi Otomatis"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors relative"
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-xs animate-bounce">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
          </div>

          <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

          {/* TUNGGAL: 1 Profil User dengan Dropdown Lengkap di Posisi Paling Kanan */}
          <div className="relative">
            <button
              onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
              className="flex items-center gap-1.5 sm:gap-2.5 p-1 sm:px-3 sm:py-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all group"
              title="Menu Profil & Pengaturan Akun"
            >
              <UserAvatar
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-8 h-8 rounded-xl ring-2 ring-indigo-500/20 shadow-xs"
              />
              <div className="text-left hidden sm:block">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate max-w-[130px]">
                    {currentUser.name}
                  </p>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  {currentUser.role === 'admin'
                    ? 'Admin Sistem'
                    : currentUser.role === 'manager'
                    ? 'Manajer HRD'
                    : 'Karyawan'}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 sm:hidden" />
            </button>

            {/* Dropdown Menu for Profile, Role Switch, Petunjuk Demo, and Logout */}
            {isRoleDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsRoleDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-72 max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-50 p-2 text-xs space-y-2 animate-in fade-in zoom-in-95 duration-100">
                  {/* Current Active User Info */}
                  <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Profil Masuk Saat Ini
                      </span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                    <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {currentUser.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {currentUser.position} • {currentUser.department}
                    </p>
                  </div>

                  {/* Actions & Utilities */}
                  <div className="pt-1 space-y-0.5">
                    {isAdminAuthenticated && (
                      <>
                        <button
                          onClick={() => {
                            setIsCompanyModalOpen(true);
                            setIsRoleDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Building2 className="w-4 h-4 text-emerald-500" />
                          <span>Edit Nama PT &amp; Website</span>
                        </button>
                        <button
                          onClick={() => {
                            setIsSettingsModalOpen(true);
                            setIsRoleDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Settings className="w-4 h-4 text-rose-500" />
                          <span>Ganti Password Admin</span>
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => {
                        setIsDemoGuideOpen(true);
                        setIsRoleDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Lightbulb className="w-4 h-4 text-amber-500" />
                      <span>Panduan Penggunaan Sistem</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsRoleDropdownOpen(false);
                        navigate('/kiosk');
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 text-amber-500" />
                      <span>Ke Halaman Kiosk</span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveView('landing');
                        setIsRoleDropdownOpen(false);
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-indigo-500" />
                      <span>Ke Halaman Utama</span>
                    </button>

                    <button
                      onClick={() => {
                        logoutAdmin();
                        logout();
                        setActiveView('landing');
                        setIsRoleDropdownOpen(false);
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar Akun</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Demo Guide Modal */}
      <DemoGuideModal
        isOpen={isDemoGuideOpen}
        onClose={() => setIsDemoGuideOpen(false)}
        onSwitchToEmployee={() => {
          navigate('/employee/login');
        }}
        onSwitchToAdmin={() => {
          navigate('/admin');
        }}
      />

      {/* Company Profile Modal */}
      <CompanyProfileModal
        isOpen={isCompanyModalOpen}
        onClose={() => setIsCompanyModalOpen(false)}
      />

      {/* Account Security / Password Settings Modal */}
      <AccountSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />
    </header>
  );
};
