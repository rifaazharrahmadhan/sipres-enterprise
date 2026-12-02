import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Shield,
  Eye,
  EyeOff,
  X,
  Save,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { firebaseService } from '../services/firebaseService';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface AdminSummaryItem {
  docId: string;
  id: string;
  name: string;
  email?: string;
  role: 'admin' | 'manager' | 'hrd';
  department?: string;
  position?: string;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { loggedAdminMeta, currentUser, updateDashboardPassword } = useAttendance();

  const [adminAccounts, setAdminAccounts] = useState<AdminSummaryItem[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [adminIdInput, setAdminIdInput] = useState<string>('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const initialId = loggedAdminMeta?.id || currentUser?.id || '';
    setSelectedDocId(loggedAdminMeta?.docId || '');
    setAdminIdInput(initialId);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setSuccessMsg('');

    setIsLoadingAccounts(true);
    firebaseService
      .getAdminUsersSummary(initialId, loggedAdminMeta?.docId)
      .then((list) => {
        if (cancelled) return;
        const resolvedList: AdminSummaryItem[] =
          list.length > 0
            ? list
            : loggedAdminMeta
            ? [
                {
                  docId: loggedAdminMeta.docId,
                  id: loggedAdminMeta.id,
                  name: loggedAdminMeta.name,
                  email: loggedAdminMeta.email,
                  role: loggedAdminMeta.role,
                  department: loggedAdminMeta.department,
                  position: loggedAdminMeta.position,
                },
              ]
            : [];
        setAdminAccounts(resolvedList);
        if (resolvedList.length > 0) {
          const matched =
            resolvedList.find(
              (a) =>
                (loggedAdminMeta?.docId && a.docId === loggedAdminMeta.docId) ||
                (initialId && a.id === initialId)
            ) || resolvedList[0];
          setSelectedDocId(matched.docId);
          setAdminIdInput(matched.id);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAccounts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, loggedAdminMeta]);

  if (!isOpen) return null;

  const activeAccount =
    adminAccounts.find((a) => a.docId === selectedDocId || a.id === adminIdInput.trim()) ||
    loggedAdminMeta;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanId = adminIdInput.trim();
    if (!cleanId) {
      setErrorMsg('ID Admin wajib diisi.');
      return;
    }

    if (!currentPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      setErrorMsg('Semua kolom password wajib diisi.');
      return;
    }

    if (newPassword.trim().length < 4) {
      setErrorMsg('Password baru minimal 4 karakter.');
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateDashboardPassword({
        docId: selectedDocId || undefined,
        adminId: cleanId,
        currentPassword,
        newPassword,
      });

      if (!res.success) {
        setErrorMsg(res.message);
        return;
      }

      setSuccessMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md shrink-0">
              <KeyRound className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                Ganti Password Admin
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Perbarui password dokumen koleksi admin_users
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs">
          {/* Account selector from Firestore admin_users */}
          {adminAccounts.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-200">
                  Pilih Akun Admin (Firestore):
                </label>
                {isLoadingAccounts && (
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-500 animate-spin" />
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {adminAccounts.map((acc) => {
                  const isSelected =
                    (selectedDocId && selectedDocId === acc.docId) ||
                    adminIdInput.trim() === acc.id;
                  return (
                    <button
                      key={acc.docId}
                      type="button"
                      onClick={() => {
                        setSelectedDocId(acc.docId);
                        setAdminIdInput(acc.id);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate font-mono">{acc.id}</span>
                      </div>
                      <p
                        className={`text-[10px] mt-0.5 truncate ${
                          isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {acc.name} • {acc.role.toUpperCase()}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ID Admin Input */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              ID Admin: *
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={adminIdInput}
                onChange={(e) => {
                  setAdminIdInput(e.target.value);
                  setSelectedDocId('');
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Masukkan ID Admin (contoh: admin01)"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
          </div>

          {activeAccount && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
              Mengubah password untuk <strong>{activeAccount.name}</strong> (ID:{' '}
              <span className="font-mono font-bold">{activeAccount.id}</span>).
            </div>
          )}

          {/* Current Password */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Password Saat Ini: *
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Masukkan password saat ini"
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

          {/* New Password */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Password Baru (Min. 4 Karakter): *
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Masukkan password baru"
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

          {/* Confirm New Password */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Konfirmasi Password Baru: *
            </label>
            <input
              type={showNew ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Ulangi password baru"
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
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Password Baru'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

