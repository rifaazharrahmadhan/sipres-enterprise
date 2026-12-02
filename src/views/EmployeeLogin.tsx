import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2,
  UserCheck,
  UserPlus,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  ShieldCheck,
  Lock,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Upload,
  Info,
  Camera,
  Trash2,
  History,
  X,
} from 'lucide-react';
import { useAttendance, findDuplicateNikUser, normalizeNikValue } from '../context/AttendanceContext';
import { processFormalPhotoFile } from '../utils/imageUtils';
import {
  EMPLOYEE_NIK_HISTORY_KEY,
  NIK_HISTORY_UPDATED_EVENT,
  NikHistoryEntry,
  loadNikHistory,
  saveNikToHistory as persistNikToHistory,
  removeNikFromHistory as deleteNikFromHistory,
} from '../utils/nikHistoryUtils';

export const EmployeeLogin: React.FC = () => {
  const { users, shifts, loginEmployee, registerEmployee } = useAttendance();
  const navigate = useNavigate();
  const pinInputRef = useRef<HTMLInputElement | null>(null);

  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [nikHistory, setNikHistory] = useState<NikHistoryEntry[]>(() => loadNikHistory(users));

  // Registration Modal State
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [regNik, setRegNik] = useState('');
  const [regNikWarning, setRegNikWarning] = useState('');
  const [regName, setRegName] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regConfirmPin, setRegConfirmPin] = useState('');
  const [regDepartment, setRegDepartment] = useState('Teknologi Informasi & Sistem');
  const [regShiftId, setRegShiftId] = useState(() => shifts[0]?.id || 'shift-01');
  const [regAvatar, setRegAvatar] = useState('');
  const [showPhotoRules, setShowPhotoRules] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [regError, setRegError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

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

  const saveNikToHistory = (nikValue: string, nameValue?: string) => {
    setNikHistory(persistNikToHistory(nikValue, nameValue, users));
  };

  const removeNikFromHistory = (nikValue: string) => {
    setNikHistory(deleteNikFromHistory(nikValue));
  };

  React.useEffect(() => {
    if (shifts.length > 0 && !shifts.some((s) => s.id === regShiftId)) {
      setRegShiftId(shifts[0].id);
    }
  }, [shifts, regShiftId]);

  const duplicateNikUser = useMemo(
    () => findDuplicateNikUser(users, regNik),
    [users, regNik]
  );

  // Sinkronkan histori NIK dengan daftar pegawai aktif agar nama tetap akurat
  const visibleNikHistory = useMemo(() => {
    return nikHistory.map((item) => {
      const activeUser = users.find(
        (u) => u.role === 'employee' && normalizeNikValue(u.nik) === normalizeNikValue(item.nik)
      );
      return activeUser ? { ...item, name: activeUser.name } : item;
    });
  }, [nikHistory, users]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const trimmed = employeeIdInput.trim();
    if (!trimmed) {
      setErrorMessage('Silakan masukkan NIK atau ID Karyawan Anda.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await loginEmployee(trimmed, pinInput);
      if (res.success) {
        saveNikToHistory(res.user?.nik || trimmed, res.user?.name);
        navigate('/employee/portal');
      } else {
        setErrorMessage(res.message || 'NIK atau PIN tidak sesuai.');
      }
    } catch (err: any) {
      console.warn('Login error:', err);
      setErrorMessage(err?.message || String(err) || 'Gagal memverifikasi akun karyawan.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectHistoryNik = (nik: string) => {
    setEmployeeIdInput(nik);
    setErrorMessage('');
    setTimeout(() => {
      pinInputRef.current?.focus();
    }, 30);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    const cleanNik = regNik.trim();
    const cleanName = regName.trim();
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

    setIsRegistering(true);
    try {
      const res = await registerEmployee({
        nik: cleanNik,
        name: cleanName,
        pin: cleanPin,
        department: regDepartment,
        shiftId: regShiftId,
        avatar: regAvatar,
      });

      if (res.success) {
        saveNikToHistory(cleanNik, cleanName);
        setIsRegisterOpen(false);
        setEmployeeIdInput(cleanNik);
        setPinInput(cleanPin);
        setErrorMessage('');
        setRegNikWarning('');
        setRegShiftId(shifts[0]?.id || 'shift-01');
        setRegAvatar('');
        setShowPhotoRules(false);
      } else {
        setRegError(res.message || 'Registrasi gagal.');
      }
    } catch (err: any) {
      setRegError(err?.message || String(err) || 'Terjadi kesalahan saat registrasi.');
    } finally {
      setIsRegistering(false);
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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between font-sans antialiased selection:bg-emerald-600 selection:text-white p-4 sm:p-6">
      
      {/* Top Bar Navigation */}
      <div className="max-w-md w-full mx-auto flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-2 px-3 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Gerbang Utama</span>
        </Link>

        <span className="text-[10px] font-mono uppercase font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-1 rounded-md border border-emerald-200 dark:border-emerald-800">
          Pegawai Gateway
        </span>
      </div>

      {/* Main Login Card */}
      <div className="max-w-md w-full mx-auto my-auto py-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl p-7 sm:p-8 space-y-6">
          
          {/* Brand Header */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/25">
              <UserCheck className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                Layanan Mandiri Karyawan
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                SIPRES Enterprise — Sistem Informasi Presensi Karyawan
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="employee-id-input"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  NIK KTP / Kartu Keluarga:
                </label>
                <span className="text-[10px] text-slate-400 font-medium">16 Digit NIK</span>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="employee-id-input"
                  type="text"
                  value={employeeIdInput}
                  onChange={(e) => {
                    setEmployeeIdInput(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Contoh: 3171012304950001"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm font-mono font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                  autoFocus
                />
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                Gunakan nomor NIK resmi yang ada di KTP atau Kartu Keluarga Anda.
              </p>

              {visibleNikHistory.length > 0 && (
                <div className="mt-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <History className="w-3 h-3 text-emerald-500" />
                      <span>Riwayat NIK Tersimpan</span>
                    </span>
                    <span className="text-[10px] text-slate-400">Klik untuk isi otomatis</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {visibleNikHistory.map((item) => {
                      const isSelected =
                        normalizeNikValue(employeeIdInput) === normalizeNikValue(item.nik);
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
                            onClick={() => removeNikFromHistory(item.nik)}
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
              <label
                htmlFor="employee-pin-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password / PIN Keamanan:
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={pinInputRef}
                  id="employee-pin-input"
                  type="password"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Masukkan PIN / Password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm font-mono text-center tracking-widest font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words min-w-0">{errorMessage}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Memverifikasi Akun Pegawai...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Kartu ID Pegawai</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {/* Link to Register */}
            <div className="text-center pt-1 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Belum memiliki akun? </span>
              <button
                type="button"
                onClick={() => {
                  setIsRegisterOpen(true);
                  setErrorMessage('');
                }}
                className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Daftar Akun Karyawan
              </button>
            </div>
          </form>

          {/* Security Notice */}
          <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Akses terenkripsi khusus presensi mandiri dan rekap pribadi karyawan.</span>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 max-w-md w-full max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150">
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
                    Daftar NIK & PIN untuk Akses Mandiri
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsRegisterOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Nomor Induk Karyawan (NIK): *
                  </label>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    16 Karakter · Wajib Angka
                  </span>
                </div>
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
                  className={`w-full px-3 py-2 rounded-xl border text-slate-900 dark:text-white font-mono font-bold focus:outline-hidden focus:ring-2 ${
                    duplicateNikUser || regNikWarning
                      ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/30 focus:ring-rose-500/20 focus:border-rose-500'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-emerald-500/20 focus:border-emerald-500'
                  }`}
                  required
                />
                {regNikWarning && (
                  <p className="mt-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>{regNikWarning}</span>
                  </p>
                )}
                {duplicateNikUser && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>NIK sudah terdaftar! Tidak diperbolehkan menggunakan NIK yang sama.</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap: *
                </label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => {
                    setRegName(e.target.value);
                    if (regError) setRegError('');
                  }}
                  placeholder="Nama Lengkap Karyawan"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Departemen:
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
                  Pilih shift kerja yang Anda dapatkan. Dashboard otomatis dibersihkan saat shift berakhir.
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
                  <input
                    type="password"
                    maxLength={8}
                    value={regPin}
                    onChange={(e) => {
                      setRegPin(e.target.value);
                      if (regError) setRegError('');
                    }}
                    placeholder="PIN Baru"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-center tracking-widest font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Konfirmasi PIN: *
                  </label>
                  <input
                    type="password"
                    maxLength={8}
                    value={regConfirmPin}
                    onChange={(e) => {
                      setRegConfirmPin(e.target.value);
                      if (regError) setRegError('');
                    }}
                    placeholder="Ulangi PIN"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-center tracking-widest font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              {regError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 flex items-start gap-1.5 text-xs">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="break-words min-w-0">{regError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isRegistering || Boolean(duplicateNikUser)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isRegistering ? 'Mendaftarkan...' : 'Daftar Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="max-w-md w-full mx-auto text-center text-xs text-slate-400 py-2">
        SIPRES Enterprise Hybrid Attendance &copy; 2026 Rifa Azhar Rahmadhan.
      </div>
    </div>
  );
};
