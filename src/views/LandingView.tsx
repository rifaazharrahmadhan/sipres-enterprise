import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  UserCheck,
  UserPlus,
  QrCode,
  Building,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  MapPin,
  KeyRound,
  Lock,
  AlertCircle,
  Mail,
  Upload,
  Info,
  Camera,
  Trash2,
  History,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAttendance, findDuplicateNikUser, normalizeNikValue } from '../context/AttendanceContext';
import { processFormalPhotoFile } from '../utils/imageUtils';
import {
  EMPLOYEE_NIK_HISTORY_KEY,
  NIK_HISTORY_UPDATED_EVENT,
  NikHistoryEntry,
  loadNikHistory,
  saveNikToHistory,
  removeNikFromHistory,
} from '../utils/nikHistoryUtils';

interface LandingViewProps {
  onEnterDashboard?: (role: 'admin' | 'employee' | 'kiosk') => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ onEnterDashboard }) => {
  const {
    users,
    offices,
    shifts,
    loginAdmin,
    logoutAdmin,
    loginEmployee,
    registerEmployee,
    showToast,
  } = useAttendance();
  const navigate = useNavigate();
  const hqOffice = offices[0] || { name: 'Cyber 2 Tower Jakarta' };

  // 1. Admin Login Modal State (ID Admin + Password -> Firestore admin_users)
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);
  const [adminIdInput, setAdminIdInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminPinError, setAdminPinError] = useState('');
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState(false);

  // 1b. Kiosk Scanner Admin Auth Modal State
  const [isKioskCodeModalOpen, setIsKioskCodeModalOpen] = useState(false);
  const [kioskAdminIdInput, setKioskAdminIdInput] = useState('');
  const [kioskPasswordInput, setKioskPasswordInput] = useState('');
  const [showKioskPassword, setShowKioskPassword] = useState(false);
  const [kioskCodeError, setKioskCodeError] = useState('');
  const [isVerifyingKiosk, setIsVerifyingKiosk] = useState(false);

  // 2. Employee Login Modal State
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [employeeInput, setEmployeeInput] = useState('');
  const [employeePinInput, setEmployeePinInput] = useState('');
  const [employeeError, setEmployeeError] = useState('');
  const [isVerifyingEmployee, setIsVerifyingEmployee] = useState(false);
  const employeePinRef = useRef<HTMLInputElement | null>(null);
  const [nikHistory, setNikHistory] = useState<NikHistoryEntry[]>(() => loadNikHistory(users));

  // 3. Employee Registration Modal State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [regNik, setRegNik] = useState('');
  const [regNikWarning, setRegNikWarning] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regConfirmPin, setRegConfirmPin] = useState('');
  const [regDepartment, setRegDepartment] = useState('Teknologi Informasi & Sistem');
  const [regShiftId, setRegShiftId] = useState(() => shifts[0]?.id || 'shift-01');
  const [regAvatar, setRegAvatar] = useState('');
  const [showPhotoRules, setShowPhotoRules] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [regError, setRegError] = useState('');
  const [isSubmittingReg, setIsSubmittingReg] = useState(false);

  useEffect(() => {
    setNikHistory(loadNikHistory(users));
  }, [users]);

  useEffect(() => {
    const syncHistory = () => setNikHistory(loadNikHistory(users));
    const handleStorage = (e: StorageEvent) => {
      if (e.key === EMPLOYEE_NIK_HISTORY_KEY || e.key === 'sipres_employee_nik') {
        syncHistory();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener(NIK_HISTORY_UPDATED_EVENT, syncHistory);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(NIK_HISTORY_UPDATED_EVENT, syncHistory);
    };
  }, [users]);

  React.useEffect(() => {
    if (shifts.length > 0 && !shifts.some((s) => s.id === regShiftId)) {
      setRegShiftId(shifts[0].id);
    }
  }, [shifts, regShiftId]);

  const duplicateNikUser = useMemo(
    () => findDuplicateNikUser(users, regNik),
    [users, regNik]
  );

  const handleSelectHistoryNik = (nik: string) => {
    setEmployeeInput(nik);
    setEmployeeError('');
    setTimeout(() => {
      employeePinRef.current?.focus();
    }, 30);
  };

  // Demo Employees for quick-select
  const demoEmployees = users.filter((u) => u.role === 'employee').slice(0, 4);

  // Handle Admin Login via Firestore admin_users (ID Admin + Password)
  const handleVerifyAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPinError('');

    const cleanId = adminIdInput.trim();
    const cleanPass = adminPasswordInput.trim();
    if (!cleanId || !cleanPass) {
      setAdminPinError('ID Admin dan Password wajib diisi.');
      return;
    }

    setIsVerifyingAdmin(true);
    try {
      const res = await loginAdmin(cleanId, cleanPass);
      if (res.success) {
        setIsAdminPinModalOpen(false);
        setAdminIdInput('');
        setAdminPasswordInput('');
        setShowAdminPassword(false);
        if (onEnterDashboard) onEnterDashboard('admin');
        navigate('/admin');
      } else {
        setAdminPinError(res.message || 'ID Admin atau Password salah.');
      }
    } catch {
      setAdminPinError('ID Admin atau Password salah.');
    } finally {
      setIsVerifyingAdmin(false);
    }
  };

  // Handle Employee Login with NIK and PIN
  const handleVerifyEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmployeeError('');

    const query = employeeInput.trim();
    if (!query) {
      setEmployeeError('Silakan masukkan NIK atau ID Karyawan Anda.');
      return;
    }

    setIsVerifyingEmployee(true);
    try {
      const res = await loginEmployee(query, employeePinInput);
      if (res.success) {
        setNikHistory(saveNikToHistory(res.user?.nik || query, res.user?.name, users));
        setIsEmployeeModalOpen(false);
        setEmployeeInput('');
        setEmployeePinInput('');
        if (onEnterDashboard) onEnterDashboard('employee');
        navigate('/employee/portal');
      } else {
        setEmployeeError(res.message || 'NIK atau PIN tidak sesuai.');
      }
    } catch (err: any) {
      console.warn('handleVerifyEmployee error:', err);
      setEmployeeError(err?.message || String(err) || 'Gagal memverifikasi akun karyawan.');
    } finally {
      setIsVerifyingEmployee(false);
    }
  };

  // Handle Employee Registration
  const handleRegisterEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    const cleanNik = regNik.trim();
    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim();
    const cleanPin = regPin.trim();

    if (!cleanNik || !cleanName || !cleanPin) {
      setRegError('NIK, Nama Lengkap, dan PIN wajib diisi.');
      return;
    }

    if (!/^\d+$/.test(cleanNik)) {
      setRegError('Wajib angka! NIK wajib diisi menggunakan angka saja (0-9). Huruf atau simbol tidak diperbolehkan.');
      return;
    }

    if (!normalizeNikValue(cleanNik)) {
      setRegError('Wajib angka! NIK harus berisi angka yang valid.');
      return;
    }

    if (duplicateNikUser) {
      setRegError(`NIK "${cleanNik}" sudah terdaftar! Tidak diperbolehkan mendaftar dengan NIK yang sama.`);
      return;
    }

    if (cleanPin.length < 4) {
      setRegError('PIN minimal 4 angka / karakter.');
      return;
    }

    if (cleanPin !== regConfirmPin.trim()) {
      setRegError('Konfirmasi PIN tidak cocok dengan PIN yang dibuat.');
      return;
    }

    if (!regAvatar) {
      setRegError('Silakan unggah pas foto diri Anda terlebih dahulu.');
      return;
    }

    setIsSubmittingReg(true);
    try {
      const res = await registerEmployee({
        nik: cleanNik,
        name: cleanName,
        email: cleanEmail,
        pin: cleanPin,
        department: regDepartment,
        shiftId: regShiftId,
        avatar: regAvatar,
      });

      if (res.success) {
        setNikHistory(saveNikToHistory(cleanNik, cleanName, users));
        setIsRegisterModalOpen(false);
        // Pre-fill login modal with newly created account
        setEmployeeInput(cleanNik);
        setEmployeePinInput(cleanPin);
        setIsEmployeeModalOpen(true);
        // Reset registration fields
        setRegNik('');
        setRegNikWarning('');
        setRegName('');
        setRegEmail('');
        setRegPin('');
        setRegConfirmPin('');
        setRegShiftId(shifts[0]?.id || 'shift-01');
        setRegAvatar('');
        setShowPhotoRules(false);
      } else {
        setRegError(res.message || 'Registrasi gagal.');
      }
    } catch (err: any) {
      setRegError(err?.message || String(err) || 'Terjadi kendala saat registrasi.');
    } finally {
      setIsSubmittingReg(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRegError('');
    setIsProcessingPhoto(true);
    try {
      const processed = await processFormalPhotoFile(file);
      setRegAvatar(processed);
    } catch (err: any) {
      setRegError(err?.message || 'Gagal memproses foto.');
    } finally {
      setIsProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleKioskEnter = () => {
    setKioskAdminIdInput('');
    setKioskPasswordInput('');
    setShowKioskPassword(false);
    setKioskCodeError('');
    setIsKioskCodeModalOpen(true);
  };

  const handleVerifyKioskCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setKioskCodeError('');

    const cleanId = kioskAdminIdInput.trim();
    const cleanPass = kioskPasswordInput.trim();
    if (!cleanId || !cleanPass) {
      setKioskCodeError('ID Admin dan Password wajib diisi.');
      return;
    }

    setIsVerifyingKiosk(true);
    try {
      const res = await loginAdmin(cleanId, cleanPass);
      if (res.success && res.role === 'admin') {
        setIsKioskCodeModalOpen(false);
        setKioskAdminIdInput('');
        setKioskPasswordInput('');
        setShowKioskPassword(false);
        if (onEnterDashboard) onEnterDashboard('kiosk');
        navigate('/kiosk');
      } else {
        if (res.success && res.role === 'hrd') {
          logoutAdmin();
          setKioskCodeError(
            'Akses ditolak! Kiosk Scanner hanya dapat dibuka oleh akun Admin.'
          );
        } else {
          setKioskCodeError(res.message || 'ID Admin atau Password salah.');
        }
      }
    } catch {
      setKioskCodeError('ID Admin atau Password salah.');
    } finally {
      setIsVerifyingKiosk(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between selection:bg-indigo-600 selection:text-white overflow-y-auto overflow-x-hidden">
      {/* Top Navbar */}
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black shadow-md shadow-indigo-500/20 shrink-0">
              <Building className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-black text-sm sm:text-base tracking-tight text-slate-900 dark:text-white truncate">
                  SIPRES <span className="text-indigo-600 dark:text-indigo-400">Enterprise</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                Sistem Informasi Presensi & HR Suite
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 text-xs shrink-0">
            <button
              onClick={handleKioskEnter}
              className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold px-2.5 sm:px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">Kiosk Scanner</span>
              <span className="xs:hidden sm:hidden">Kiosk</span>
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-semibold border border-emerald-200/60 dark:border-emerald-800/60">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Sistem Siap Digunakan</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Hero & Portals Section */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 flex flex-col justify-center space-y-12">
        
        {/* Hero Title */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold border border-indigo-200/80 dark:border-indigo-800/80">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Presensi & HR Suite Enterprise</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
            Presensi Modern & <span className="bg-gradient-to-r from-indigo-600 to-teal-500 bg-clip-text text-transparent">HR Terintegrasi</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
            Platform presensi digital dengan verifikasi GPS geofence presisi, pemindai QR Code lobby, dan manajemen kehadiran karyawan real-time.
          </p>
        </div>

        {/* 3 Main Role Gateways */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Card 1: Dashboard Admin */}
          <div className="p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl hover:shadow-2xl hover:border-indigo-400 dark:hover:border-indigo-600 transition-all group flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Konsol HR & Manajemen
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                  Dashboard Admin
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  Pantau kehadiran real-time, audit geofence GPS, persetujuan dispensasi cuti, kelola pegawai, dan rekap payroll.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsAdminPinModalOpen(true)}
              className="mt-6 w-full py-3.5 px-4 rounded-2xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all group-hover:gap-3 cursor-pointer"
            >
              <span>Masuk Dashboard Admin</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Card 2: Layanan Mandiri Karyawan */}
          <div className="p-7 rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/50 dark:border-emerald-500/40 shadow-xl hover:shadow-2xl hover:border-emerald-500 transition-all group flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase">
              Verifikasi NIK
            </div>

            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Akses Mandiri Pegawai
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                  Layanan Mandiri Karyawan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  Presensi mandiri GPS, kartu identitas digital dengan QR Code resmi, pengajuan cuti/izin, dan riwayat absensi.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              <button
                onClick={() => setIsEmployeeModalOpen(true)}
                className="flex-1 py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/25 transition-all cursor-pointer"
              >
                <span>Buka Layanan Karyawan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(true)}
                className="py-3 px-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                title="Registrasi akun pegawai baru"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Daftar Akun Karyawan</span>
              </button>
            </div>
          </div>

          {/* Card 3: Kiosk Scanner */}
          <div className="p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl hover:shadow-2xl hover:border-amber-400 dark:hover:border-amber-600 transition-all group flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Khusus Admin • Lobby Kantor
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                  Kiosk Scanner
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  Terminal pemindai QR Code di resepsionis kantor untuk absen masuk &amp; pulang WFO. Terkunci dan hanya dapat diakses Admin.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <button
                onClick={handleKioskEnter}
                className="w-full py-3.5 px-4 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all group-hover:gap-3 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Buka Kiosk Scanner</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* System Highlights Banner */}
        <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex flex-col md:flex-row items-center justify-between gap-4 border border-slate-800 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-400/20 text-indigo-300 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-white">
                Sentral Geofence: {hqOffice.name}
              </p>
              <p className="text-xs text-slate-300">
                Radius proteksi 100 meter aktif (-6.22384, 106.83011).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-medium text-emerald-400 text-xs shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Presensi GPS Terverifikasi</span>
          </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-200/80 dark:border-slate-800 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
        <p>SIPRES Enterprise - Sistem Informasi Presensi & HR Suite &copy; 2026 Rifa Azhar Rahmadhan. Hak Cipta Dilindungi.</p>
      </footer>

      {/* ========================================================================= */}
      {/* 1. MODAL LOGIN DASHBOARD ADMIN (ID ADMIN + PASSWORD -> FIRESTORE) */}
      {/* ========================================================================= */}
      {isAdminPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 max-w-sm w-full max-h-[92vh] overflow-y-auto space-y-5 animate-in zoom-in-95 duration-150">
            
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Login Dashboard Admin
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">
                    Verifikasi Akun Manajemen (Firestore)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAdminPinModalOpen(false);
                  setAdminIdInput('');
                  setAdminPasswordInput('');
                  setShowAdminPassword(false);
                  setAdminPinError('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Form ID Admin & Password */}
            <form onSubmit={handleVerifyAdminPin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  ID Admin:
                </label>
                <div className="relative">
                  <Shield className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminIdInput}
                    onChange={(e) => {
                      setAdminIdInput(e.target.value);
                      if (adminPinError) setAdminPinError('');
                    }}
                    placeholder="Masukkan ID Admin"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Password:
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminPasswordInput}
                    onChange={(e) => {
                      setAdminPasswordInput(e.target.value);
                      if (adminPinError) setAdminPinError('');
                    }}
                    placeholder="Masukkan Password"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Masuk menggunakan ID Admin dan Password yang terdaftar pada koleksi admin_users.
                </p>
              </div>

              {/* Error message */}
              {adminPinError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{adminPinError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdminPinModalOpen(false);
                    setAdminIdInput('');
                    setAdminPasswordInput('');
                    setShowAdminPassword(false);
                    setAdminPinError('');
                  }}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingAdmin}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white font-bold text-xs transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isVerifyingAdmin ? 'Memverifikasi...' : 'Masuk Dashboard'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MODAL VERIFIKASI NIK KARYAWAN (PORTAL MANDIRI) */}
      {/* ========================================================================= */}
      {isEmployeeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 max-w-md w-full max-h-[92vh] overflow-y-auto space-y-5 animate-in zoom-in-95 duration-150">
            
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Masuk Layanan Mandiri Karyawan
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Akses Presensi & ID Digital Pegawai
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsEmployeeModalOpen(false);
                  setEmployeeInput('');
                  setEmployeePinInput('');
                  setEmployeeError('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Form NIK & PIN */}
            <form onSubmit={handleVerifyEmployee} className="space-y-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    NIK KTP / Kartu Keluarga:
                  </label>
                  <span className="text-[10px] text-slate-400">16 Digit NIK KTP/KK</span>
                </div>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={employeeInput}
                    onChange={(e) => {
                      setEmployeeInput(e.target.value);
                      if (employeeError) setEmployeeError('');
                    }}
                    placeholder="Contoh: 3171012304950001"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    autoFocus
                  />
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                  Gunakan nomor NIK masing-masing yang ada di KTP atau Kartu Keluarga.
                </p>

                {nikHistory.length > 0 && (
                  <div className="mt-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <History className="w-3 h-3 text-emerald-500" />
                        <span>Riwayat NIK Tersimpan</span>
                      </span>
                      <span className="text-[10px] text-slate-400">Klik untuk isi otomatis</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {nikHistory.map((item) => {
                        const isSelected =
                          normalizeNikValue(employeeInput) === normalizeNikValue(item.nik);
                        return (
                          <div
                            key={item.nik}
                            className={`inline-flex items-center rounded-xl border text-[11px] transition-all ${
                              isSelected
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectHistoryNik(item.nik)}
                              className="px-2.5 py-1 flex items-center gap-1.5 text-left cursor-pointer"
                              title={`Gunakan NIK ${item.nik} (${item.name})`}
                            >
                              <span className="font-mono font-bold">{item.nik}</span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-400 truncate max-w-[95px]">
                                • {item.name}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setNikHistory(removeNikFromHistory(item.nik))}
                              className="pr-2 pl-0.5 py-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                              title="Hapus dari riwayat NIK"
                              aria-label={`Hapus riwayat NIK ${item.nik}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Password / PIN Keamanan:
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={employeePinRef}
                    type="password"
                    value={employeePinInput}
                    onChange={(e) => {
                      setEmployeePinInput(e.target.value);
                      if (employeeError) setEmployeeError('');
                    }}
                    placeholder="Masukkan PIN / Password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-center tracking-widest text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Error message */}
              {employeeError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 flex items-start gap-1.5 text-xs">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="break-words min-w-0">{employeeError}</span>
                </div>
              )}

              {/* Link to Registration */}
              <div className="pt-2 text-center text-xs">
                <span className="text-slate-500 dark:text-slate-400">Belum punya akun pegawai? </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsEmployeeModalOpen(false);
                    setIsRegisterModalOpen(true);
                    setEmployeeError('');
                  }}
                  className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Daftar Akun di sini
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsEmployeeModalOpen(false);
                    setEmployeeInput('');
                    setEmployeePinInput('');
                    setEmployeeError('');
                  }}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingEmployee}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all shadow-md cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {isVerifyingEmployee ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    <span>Masuk ke Layanan Karyawan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MODAL REGISTRASI AKUN KARYAWAN MANDIRI */}
      {/* ========================================================================= */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 max-w-md w-full max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150">
            
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Registrasi Akun Karyawan
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Buat NIK & PIN untuk Akses Mandiri
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsRegisterModalOpen(false);
                  setRegError('');
                  setRegNikWarning('');
                  setRegEmail('');
                  setRegAvatar('');
                  setShowPhotoRules(false);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Form Registrasi */}
            <form onSubmit={handleRegisterEmployee} className="space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    NIK KTP / Kartu Keluarga: *
                  </label>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                    16 Karakter · Wajib Angka
                  </span>
                </div>
                <div className="relative">
                  <UserCheck className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${duplicateNikUser || regNikWarning ? 'text-rose-500' : 'text-slate-400'}`} />
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={16}
                    value={regNik}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const digitsOnly = raw.replace(/\D/g, '');
                      if (raw !== digitsOnly) {
                        setRegNikWarning(
                          'Wajib angka! NIK hanya boleh diisi angka (0-9). Huruf atau simbol tidak diperbolehkan.'
                        );
                      } else {
                        setRegNikWarning('');
                      }
                      setRegNik(digitsOnly);
                      if (regError) setRegError('');
                    }}
                    placeholder="Masukkan 16 Digit Angka NIK"
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-slate-900 dark:text-white font-mono font-bold focus:outline-hidden focus:ring-2 ${
                      duplicateNikUser || regNikWarning
                        ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/30 focus:ring-rose-500/20 focus:border-rose-500'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-emerald-500/20 focus:border-emerald-500'
                    }`}
                    required
                  />
                </div>
                {regNikWarning && (
                  <p className="mt-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>{regNikWarning}</span>
                  </p>
                )}
                {duplicateNikUser ? (
                  <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>NIK sudah terdaftar! Tidak diperbolehkan mendaftar dengan NIK yang sama.</span>
                  </p>
                ) : (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    Gunakan nomor NIK asli Anda (hanya angka 0-9) sesuai KTP atau KK.
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap Karyawan: *
                </label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => {
                    setRegName(e.target.value);
                    if (regError) setRegError('');
                  }}
                  placeholder="Nama lengkap sesuai KTP / Kontrak"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Email / Akun Gmail:
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      if (regError) setRegError('');
                    }}
                    placeholder="nama.karyawan@gmail.com"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                  Masukkan akun Gmail aktif untuk tanda pengenal dan pengiriman slip gaji digital.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Departemen / Divisi:
                </label>
                <select
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="Teknologi Informasi & Sistem">Teknologi Informasi & Sistem</option>
                  <option value="Operasional & Layanan">Operasional & Layanan</option>
                  <option value="Human Resources & GA">Human Resources & GA</option>
                  <option value="Keuangan & Akuntansi">Keuangan & Akuntansi</option>
                  <option value="Pemasaran & Bisnis">Pemasaran & Bisnis</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Jadwal Shift Kerja: *
                </label>
                <select
                  value={regShiftId}
                  onChange={(e) => setRegShiftId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  required
                >
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.startTime} - {s.endTime} WIB)
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                  Pilih shift kerja yang ditetapkan untuk Anda. Tampilan presensi otomatis dibersihkan setelah jam shift selesai.
                </p>
              </div>

              {/* Upload Foto Profil + Tombol Ketentuan Foto */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Pas Foto Karyawan: *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPhotoRules((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold transition-colors cursor-pointer"
                  >
                    <Info className="w-3 h-3" />
                    <span>Ketentuan Foto</span>
                  </button>
                </div>

                {showPhotoRules && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-[11px] text-rose-800 dark:text-rose-200 space-y-1 animate-in fade-in duration-150">
                    <p className="font-bold flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>Ketentuan Foto Resmi Karyawan:</span>
                    </p>
                    <p className="leading-relaxed">
                      Unggah <strong>foto formal ukuran 3x4 dengan latar belakang merah</strong>, berpakaian rapi/resmi, dan wajah terlihat jelas menghadap ke depan.
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <div className="w-14 h-[74px] rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                    {regAvatar ? (
                      <img
                        src={regAvatar}
                        alt="Pratinjau Pas Foto"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Camera className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {isProcessingPhoto
                            ? 'Memproses...'
                            : regAvatar
                            ? 'Ganti Foto'
                            : 'Upload Foto'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoFileChange}
                          className="hidden"
                        />
                      </label>

                      {regAvatar && (
                        <button
                          type="button"
                          onClick={() => setRegAvatar('')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 font-bold text-[10px] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">
                      {regAvatar
                        ? 'Foto siap digunakan sebagai avatar profil.'
                        : 'Klik tombol "Ketentuan Foto" di atas untuk melihat syarat foto.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Buat PIN (min 4 digit): *
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      maxLength={8}
                      value={regPin}
                      onChange={(e) => {
                        setRegPin(e.target.value);
                        if (regError) setRegError('');
                      }}
                      placeholder="PIN Baru"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-center tracking-widest font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Konfirmasi PIN: *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      maxLength={8}
                      value={regConfirmPin}
                      onChange={(e) => {
                        setRegConfirmPin(e.target.value);
                        if (regError) setRegError('');
                      }}
                      placeholder="Ulangi PIN"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-center tracking-widest font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Error message */}
              {regError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 flex items-start gap-1.5 text-xs">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="break-words min-w-0">{regError}</span>
                </div>
              )}

              {/* Link to Login */}
              <div className="pt-1 text-center text-xs">
                <span className="text-slate-500 dark:text-slate-400">Sudah punya akun? </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterModalOpen(false);
                    setIsEmployeeModalOpen(true);
                    setRegError('');
                  }}
                  className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Masuk di sini
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterModalOpen(false);
                    setRegError('');
                    setRegEmail('');
                    setRegAvatar('');
                    setShowPhotoRules(false);
                  }}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReg || Boolean(duplicateNikUser)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isSubmittingReg ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Mendaftarkan...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Daftar Akun Karyawan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL LOGIN KIOSK SCANNER (KHUSUS ADMIN - FIRESTORE) */}
      {/* ========================================================================= */}
      {isKioskCodeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 max-w-sm w-full max-h-[92vh] overflow-y-auto space-y-5 animate-in zoom-in-95 duration-150">
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-200 dark:border-amber-800">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Akses Kiosk Scanner
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">
                    Khusus Petugas / Admin Resepsionis
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsKioskCodeModalOpen(false);
                  setKioskAdminIdInput('');
                  setKioskPasswordInput('');
                  setShowKioskPassword(false);
                  setKioskCodeError('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleVerifyKioskCode} className="space-y-4">
              <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                Karyawan tidak diperbolehkan membuka Kiosk Scanner secara mandiri. Masuk dengan <strong>ID Admin &amp; Password</strong> untuk mengaktifkan terminal pemindai.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  ID Admin:
                </label>
                <div className="relative">
                  <Shield className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={kioskAdminIdInput}
                    onChange={(e) => {
                      setKioskAdminIdInput(e.target.value);
                      if (kioskCodeError) setKioskCodeError('');
                    }}
                    placeholder="Masukkan ID Admin"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Password:
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showKioskPassword ? 'text' : 'password'}
                    value={kioskPasswordInput}
                    onChange={(e) => {
                      setKioskPasswordInput(e.target.value);
                      if (kioskCodeError) setKioskCodeError('');
                    }}
                    placeholder="Masukkan Password Admin"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowKioskPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                    aria-label="Toggle kiosk password visibility"
                  >
                    {showKioskPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {kioskCodeError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{kioskCodeError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsKioskCodeModalOpen(false);
                    setKioskAdminIdInput('');
                    setKioskPasswordInput('');
                    setShowKioskPassword(false);
                    setKioskCodeError('');
                  }}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingKiosk}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-700 text-white font-bold text-xs transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{isVerifyingKiosk ? 'Memverifikasi...' : 'Buka Kiosk'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
