import React, { useState } from 'react';
import {
  Clock,
  Moon,
  Sun,
  AlertCircle,
  CheckCircle2,
  Plus,
  Edit2,
  X,
  Sparkles,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { Shift } from '../types/attendance';

const calculateShiftDurationLabel = (startTime: string, endTime: string): string => {
  if (!startTime || !endTime || !startTime.includes(':') || !endTime.includes(':')) {
    return '-';
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return '-';

  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  let diff = endMins - startMins;
  if (diff <= 0) diff += 24 * 60;

  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  return mins > 0 ? `${hours} Jam ${mins} Menit Kerja` : `${hours} Jam Kerja`;
};

export const ShiftManagementView: React.FC = () => {
  const { shifts, addShift, updateShift, deleteShift, refreshRealtimeData } = useAttendance();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [deletingShift, setDeletingShift] = useState<Shift | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // Form states
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:00');
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState(15);
  const [isNightShift, setIsNightShift] = useState(false);

  const handleOpenAdd = () => {
    setEditingShiftId(null);
    setName('');
    setCode('');
    setStartTime('08:00');
    setEndTime('17:00');
    setGracePeriodMinutes(15);
    setIsNightShift(false);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (shift: Shift) => {
    setEditingShiftId(shift.id);
    setName(shift.name);
    setCode(shift.code);
    setStartTime(shift.startTime);
    setEndTime(shift.endTime);
    setGracePeriodMinutes(shift.gracePeriodMinutes);
    setIsNightShift(shift.isNightShift);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    if (editingShiftId) {
      updateShift(editingShiftId, {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        startTime,
        endTime,
        gracePeriodMinutes,
        isNightShift,
        color: isNightShift ? 'purple' : 'indigo',
      });
    } else {
      addShift({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        startTime,
        endTime,
        gracePeriodMinutes,
        isNightShift,
        color: isNightShift ? 'purple' : 'indigo',
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Pengaturan Jam Shift Kerja & Toleransi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Konfigurasi Jam Masuk, Jam Pulang, Shift Malam, dan Batas Toleransi Keterlambatan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
            title="Muat ulang data shift"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Shift Baru</span>
          </button>
        </div>
      </div>

      {/* Shifts Grid (4-column balanced layout for Reguler, Pagi, Siang, Malam) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {shifts.map((s) => {
          const lowerName = (s.name || '').toLowerCase();
          const isMalam = s.isNightShift || s.id === 'shift-03' || lowerName.includes('malam');
          const isSiang = !isMalam && (s.id === 'shift-02' || lowerName.includes('siang'));
          const isPagi = !isMalam && !isSiang && (s.id === 'shift-pagi' || lowerName.includes('pagi'));

          const badgeLabel = isMalam
            ? 'Shift Malam'
            : isSiang
            ? 'Shift Siang'
            : isPagi
            ? 'Shift Pagi'
            : 'Reguler';

          const badgeClass = isMalam
            ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300'
            : isSiang
            ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
            : isPagi
            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300';

          const iconWrapClass = isMalam
            ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
            : isSiang
            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
            : isPagi
            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
            : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400';

          return (
          <div
            key={s.id}
            className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold shrink-0 ${iconWrapClass}`}>
                    {isMalam ? (
                      <Moon className="w-5 h-5" />
                    ) : isSiang || isPagi ? (
                      <Sun className="w-5 h-5" />
                    ) : (
                      <Clock className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.name}</h3>
                    <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500 font-semibold truncate">{s.code}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${badgeClass}`}>
                    {badgeLabel}
                  </span>
                  <button
                    onClick={() => handleOpenEdit(s)}
                    title="Ubah Konfigurasi Shift"
                    className="p-1.5 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeletingShift(s)}
                    title="Hapus Shift Kerja"
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Time display */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Jam Kerja Aktif
                </p>
                <p className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {s.startTime} - {s.endTime} WIB
                </p>
              </div>

              {/* Grace period info */}
              <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs flex items-center justify-between text-amber-950 dark:text-amber-300">
                <span className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Batas Toleransi:
                </span>
                <span className="font-bold font-mono">{s.gracePeriodMinutes} Menit</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Aktif Digunakan
              </span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                {calculateShiftDurationLabel(s.startTime, s.endTime)}
              </span>
            </div>
          </div>
          );
        })}
      </div>

      {/* Add / Edit Shift Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  {editingShiftId ? 'Edit Pengaturan Shift Kerja' : 'Tambah Shift Kerja Baru'}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Shift:
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Shift Reguler Pagi"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kode Shift:
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="S-PAGI"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Jam Masuk:
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Jam Pulang:
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="px-3 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-indigo-900 dark:text-indigo-300">
                  Total Durasi Kerja Shift:
                </span>
                <span className="font-black text-indigo-700 dark:text-indigo-400">
                  {calculateShiftDurationLabel(startTime, endTime)}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Toleransi Keterlambatan: {gracePeriodMinutes} Menit
                </label>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={gracePeriodMinutes}
                  onChange={(e) => setGracePeriodMinutes(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="nightShiftCheck"
                  checked={isNightShift}
                  onChange={(e) => setIsNightShift(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 accent-indigo-600 cursor-pointer"
                />
                <label
                  htmlFor="nightShiftCheck"
                  className="font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Tandai sebagai Shift Malam (Night Shift)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md cursor-pointer"
                >
                  {editingShiftId ? 'Simpan Perubahan' : 'Tambah Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirm Delete Shift */}
      {deletingShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Hapus Shift Kerja?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Apakah Anda yakin ingin menghapus shift <strong>{deletingShift.name}</strong> ({deletingShift.code} • {deletingShift.startTime} - {deletingShift.endTime})? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingShift(null)}
                className="flex-1 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteShift(deletingShift.id);
                  setDeletingShift(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-md"
              >
                Hapus Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
