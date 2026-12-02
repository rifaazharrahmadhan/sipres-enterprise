import React, { useState } from 'react';
import { Outlet, useNavigate, Link } from 'react-router-dom';
import {
  Shield,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { Header } from '../components/Header';
import { Sidebar } from '../components/Sidebar';
import { ClockInOutModal } from '../components/ClockInOutModal';
import { PDFViewerModal } from '../components/PDFViewerModal';
import { CalendarSyncModal } from '../components/CalendarSyncModal';
import { NotificationDrawer } from '../components/NotificationDrawer';
import { FirebaseSetupModal } from '../components/FirebaseSetupModal';
import { ToastContainer } from '../components/ToastContainer';
import { LeaveRequest } from '../types/attendance';

export const AdminLayout: React.FC = () => {
  const {
    isAdminAuthenticated,
    loginAdmin,
  } = useAttendance();
  const navigate = useNavigate();

  const [adminIdInput, setAdminIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const [isClockInModalOpen, setIsClockInModalOpen] = useState(false);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [selectedPDFReq, setSelectedPDFReq] = useState<LeaveRequest | null>(null);

  const handleVerifyAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const cleanId = adminIdInput.trim();
    const cleanPass = passwordInput.trim();
    if (!cleanId || !cleanPass) {
      setLoginError('ID Admin dan Password wajib diisi.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await loginAdmin(cleanId, cleanPass);
      if (res.success) {
        setAdminIdInput('');
        setPasswordInput('');
        setShowPassword(false);
      } else {
        setLoginError(res.message || 'ID Admin atau Password salah.');
      }
    } catch {
      setLoginError('ID Admin atau Password salah.');
    } finally {
      setIsVerifying(false);
    }
  };

  // If Admin is not authenticated yet, present ID Admin + Password login screen (Firestore admin_users)
  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between font-sans antialiased selection:bg-indigo-600 selection:text-white p-3 sm:p-6">
        {/* Top Navbar */}
        <div className="max-w-md w-full mx-auto flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white py-2 px-3 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Beranda Utama</span>
          </Link>
          <span className="text-[10px] font-mono uppercase font-bold text-indigo-400 bg-indigo-950/80 px-2.5 py-1 rounded-md border border-indigo-800">
            Akses Terbatas
          </span>
        </div>

        {/* Lock Card */}
        <div className="max-w-md w-full mx-auto my-auto py-6 sm:py-8">
          <div className="bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl p-5 sm:p-8 space-y-5">
            <div className="text-center space-y-2.5">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center mx-auto shadow-lg shadow-indigo-600/20">
                <Shield className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  Login Dashboard Admin
                </h1>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Masukkan ID Admin dan Password yang terdaftar pada koleksi Firestore admin_users untuk mengakses Konsol Admin &amp; HRD.
                </p>
              </div>
            </div>

            <form onSubmit={handleVerifyAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  ID Admin:
                </label>
                <div className="relative">
                  <Shield className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminIdInput}
                    onChange={(e) => {
                      setAdminIdInput(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Masukkan ID Admin"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all font-bold"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Password:
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Masukkan Password"
                    className="w-full pl-10 pr-11 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all font-bold"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-800/80 text-xs text-rose-300 flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying}
                className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-all cursor-pointer disabled:opacity-50"
              >
                <span>{isVerifying ? 'Memverifikasi...' : 'Masuk Dashboard Admin'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        <div className="max-w-md w-full mx-auto text-center">
          <p className="text-[11px] text-slate-500">
            SIPRES Enterprise — Sistem Informasi Presensi Karyawan
          </p>
        </div>

        <ToastContainer />
      </div>
    );
  }

  // Full Admin Layout with Header and Dedicated Admin Sidebar
  return (
    <div className="h-screen max-h-screen w-screen max-w-full overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased selection:bg-indigo-600 selection:text-white transition-colors duration-200 print:h-auto print:max-h-none print:overflow-visible print:block print:bg-white">
      {/* Top Admin Header */}
      <Header
        onOpenNotifications={() => setIsNotificationDrawerOpen(true)}
        onOpenCalendarSync={() => setIsCalendarModalOpen(true)}
        onOpenFirebaseModal={() => setIsFirebaseModalOpen(true)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        onOpenClockIn={() => setIsClockInModalOpen(true)}
      />

      {/* Main Admin Workspace: Sidebar + Outlet */}
      <div className="flex-1 flex overflow-hidden min-h-0 w-full print:overflow-visible print:block print:h-auto">
        {/* Admin Dedicated Sidebar */}
        <Sidebar
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onOpenClockIn={() => setIsClockInModalOpen(true)}
        />

        {/* Admin Content Canvas */}
        <main
          id="admin-main-scroll"
          className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 min-w-0 overscroll-contain print:overflow-visible print:h-auto"
        >
          <div className="px-3 sm:px-8 py-4 sm:py-6 max-w-7xl w-full mx-auto print:p-0 print:max-w-none">
            <Outlet context={{ onOpenPDF: (req: LeaveRequest) => setSelectedPDFReq(req) }} />
          </div>
        </main>
      </div>

      {/* Interactive Admin Modals */}
      <ClockInOutModal
        isOpen={isClockInModalOpen}
        onClose={() => setIsClockInModalOpen(false)}
      />

      <PDFViewerModal
        isOpen={Boolean(selectedPDFReq)}
        onClose={() => setSelectedPDFReq(null)}
        leaveRequest={selectedPDFReq}
      />

      <CalendarSyncModal
        isOpen={isCalendarModalOpen}
        onClose={() => setIsCalendarModalOpen(false)}
      />

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
      />

      <FirebaseSetupModal
        isOpen={isFirebaseModalOpen}
        onClose={() => setIsFirebaseModalOpen(false)}
      />

      <ToastContainer />
    </div>
  );
};
