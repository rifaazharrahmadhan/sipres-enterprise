import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Shield,
  Users,
  Eye,
  EyeOff,
  X,
  Save,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { users, isHRD, updateDashboardPassword } = useAttendance();

  const [targetRole, setTargetRole] = useState<'admin' | 'hrd'>(isHRD ? 'hrd' : 'admin');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTargetRole(isHRD ? 'hrd' : 'admin');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isOpen, isHRD]);

  if (!isOpen) return null;

  const adminUser = users.find((u) => u.id === 'usr-admin-1');
  const hrdUser = users.find((u) => u.id === 'usr-hrd-1');
  const selectedAccount = targetRole === 'admin' ? adminUser : hrdUser;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPin.trim() || !newPin.trim() || !confirmPin.trim()) {
      setErrorMsg('Semua kolom password wajib diisi.');
      return;
    }

    if (newPin.trim().length < 4) {
      setErrorMsg('Password/PIN baru minimal 4 karakter.');
      return;
    }

    if (newPin.trim() !== confirmPin.trim()) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }

    const res = updateDashboardPassword({
      targetRole,
      currentPin,
      newPin,
    });

    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }

    setSuccessMsg(res.message);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md">
              <KeyRound className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                Settings Keamanan Akun
              </h2>
              <p className="text-[11px] text-slate-400">
                Ubah Password / PIN Login Dashboard Admin &amp; HRD
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* Role Selector */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              Pilih Akun Dashboard:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTargetRole('admin');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  targetRole === 'admin'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>Dashboard Admin</span>
                </div>
                <p
                  className={`text-[10px] mt-0.5 truncate ${
                    targetRole === 'admin' ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {adminUser?.name || 'Admin Sistem'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTargetRole('hrd');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  targetRole === 'hrd'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Dashboard HRD</span>
                </div>
                <p
                  className={`text-[10px] mt-0.5 truncate ${
                    targetRole === 'hrd' ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {hrdUser?.name || 'Manajer HRD'}
                </p>
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
            Mengubah password akses untuk <strong>{selectedAccount?.name || targetRole.toUpperCase()}</strong> ({targetRole === 'admin' ? 'Admin Sistem & Kiosk' : 'Manajer HRD & Payroll'}).
          </div>

          {/* Current PIN */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Password / PIN Saat Ini: *
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPin}
                onChange={(e) => {
                  setCurrentPin(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Masukkan password/PIN saat ini"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                aria-label="Toggle current password visibility"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New PIN */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Password / PIN Baru (Min. 4 Karakter): *
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Masukkan password/PIN baru"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                aria-label="Toggle new password visibility"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm New PIN */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Konfirmasi Password / PIN Baru: *
            </label>
            <input
              type={showNew ? 'text' : 'password'}
              value={confirmPin}
              onChange={(e) => {
                setConfirmPin(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Ulangi password/PIN baru"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Password Baru</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
