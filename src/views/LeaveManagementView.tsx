import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Download,
  AlertCircle,
  ShieldCheck,
  Check,
  Filter,
  HeartPulse,
  Printer,
  Sparkles,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { LeaveType, LeaveRequest } from '../types/attendance';
import { DigitalPermitFormModal } from '../components/DigitalPermitFormModal';
import { UserAvatar } from '../components/UserAvatar';

interface LeaveManagementViewProps {
  onOpenPDF: (req: LeaveRequest) => void;
}

export const LeaveManagementView: React.FC<LeaveManagementViewProps> = ({ onOpenPDF }) => {
  const {
    currentUser,
    isHRD,
    leaveRequests,
    reviewLeaveRequest,
    deleteLeaveRequest,
    refreshRealtimeData,
    showToast,
  } = useAttendance();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const canApproveLeave = isHRD || currentUser.role === 'manager';
  const isManagementViewer = canApproveLeave || currentUser.role === 'admin';

  // Digital Permit Form Modal State
  const [isDigitalFormOpen, setIsDigitalFormOpen] = useState(false);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<'all' | 'izin' | 'sakit' | 'cuti' | 'pending' | 'approved'>('all');
  const [deletingLeave, setDeletingLeave] = useState<LeaveRequest | null>(null);

  // Review modal state for HR
  const [reviewingReq, setReviewingReq] = useState<LeaveRequest | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');

  const handleApprove = (req: LeaveRequest) => {
    reviewLeaveRequest(req.id, 'approved', reviewerNotes || 'Disetujui oleh HR Operations SIPRES Enterprise.');
    setReviewingReq(null);
    setReviewerNotes('');
  };

  const handleReject = (req: LeaveRequest) => {
    reviewLeaveRequest(req.id, 'rejected', reviewerNotes || 'Ditolak: Kuota cuti tidak mencukupi / jadwal operasional mendesak.');
    setReviewingReq(null);
    setReviewerNotes('');
  };

  const allRequests = isManagementViewer
    ? leaveRequests
    : leaveRequests.filter((r) => r.userId === currentUser.id);

  // Filter based on selectedCategoryTab
  const displayedRequests = allRequests.filter((req) => {
    const isMedical = req.type === 'sakit' || req.categoryKind === 'sakit';
    const isCuti =
      req.type === 'cuti_tahunan' ||
      req.type === 'cuti_khusus' ||
      req.categoryKind === 'cuti';
    const isIzin = !isMedical && !isCuti;

    if (selectedCategoryTab === 'all') return true;
    if (selectedCategoryTab === 'izin') return isIzin;
    if (selectedCategoryTab === 'sakit') return isMedical;
    if (selectedCategoryTab === 'cuti') return isCuti;
    if (selectedCategoryTab === 'pending') return req.status === 'pending';
    if (selectedCategoryTab === 'approved') return req.status === 'approved';
    return true;
  });

  // Calculate quick stats
  const totalLettersCount = allRequests.length;
  const totalIzinCount = allRequests.filter(
    (r) => r.type !== 'sakit' && r.type !== 'cuti_tahunan' && r.type !== 'cuti_khusus'
  ).length;
  const totalSakitCount = allRequests.filter((r) => r.type === 'sakit' || r.categoryKind === 'sakit').length;
  const totalCutiCount = allRequests.filter(
    (r) => r.type === 'cuti_tahunan' || r.type === 'cuti_khusus' || r.categoryKind === 'cuti'
  ).length;
  const totalPendingCount = allRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold border border-indigo-200/60 dark:border-indigo-800/60">
              <FileText className="w-3.5 h-3.5" />
              <span>E-Surat Digital & Generator PDF Resmi</span>
            </span>
            {totalPendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white animate-pulse">
                {totalPendingCount} Perlu Review
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Surat Pengajuan Izin, Sakit & Cuti (Format PDF)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Pengisian Surat Digital Karyawan, Tanda Tangan Elektronik Sah & Pencetakan Dokumen Resmi Berkop
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
            title="Muat ulang daftar surat pengajuan"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setIsDigitalFormOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Surat Digital Baru</span>
          </button>
        </div>
      </div>

      {/* 2. Ringkasan Kartu Statistik Surat (KPI Summary) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Total Surat */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Total Surat Masuk</span>
            <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">
            {totalLettersCount} <span className="text-xs font-normal text-slate-400">Berkas</span>
          </p>
          <p className="text-[10px] text-slate-400">Tersimpan di Cloud Firestore</p>
        </div>

        {/* Surat Izin */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Surat Izin (Dispensasi)</span>
            <span className="text-base">📄</span>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {totalIzinCount} <span className="text-xs font-normal text-slate-400">Surat</span>
          </p>
          <p className="text-[10px] text-slate-400">Urusan dinas / keperluan keluarga</p>
        </div>

        {/* Surat Sakit */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Surat Izin Sakit</span>
            <span className="text-base">🩺</span>
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400">
            {totalSakitCount} <span className="text-xs font-normal text-slate-400">Surat</span>
          </p>
          <p className="text-[10px] text-slate-400">Dilengkapi rujukan dokter/RS</p>
        </div>

        {/* Surat Cuti */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Surat Cuti Tahunan</span>
            <span className="text-base">🏖️</span>
          </div>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
            {totalCutiCount} <span className="text-xs font-normal text-slate-400">Surat</span>
          </p>
          <p className="text-[10px] text-slate-400">Pengurangan kuota otomatis</p>
        </div>

      </div>

      {/* 3. Daftar Surat & Tabel Interaktif */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        
        {/* Filter Tab Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-100 dark:border-slate-800 text-xs">
          <button
            onClick={() => setSelectedCategoryTab('all')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategoryTab === 'all'
                ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Semua Surat ({allRequests.length})
          </button>
          <button
            onClick={() => setSelectedCategoryTab('izin')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategoryTab === 'izin'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            📄 Surat Izin ({totalIzinCount})
          </button>
          <button
            onClick={() => setSelectedCategoryTab('sakit')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategoryTab === 'sakit'
                ? 'bg-rose-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            🩺 Surat Sakit ({totalSakitCount})
          </button>
          <button
            onClick={() => setSelectedCategoryTab('cuti')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategoryTab === 'cuti'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            🏖️ Surat Cuti ({totalCutiCount})
          </button>
          <button
            onClick={() => setSelectedCategoryTab('pending')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategoryTab === 'pending'
                ? 'bg-amber-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            ⏳ Menunggu Review ({totalPendingCount})
          </button>
        </div>

        {/* Table of Letters */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                <th className="p-3.5">Nomor Registrasi Surat</th>
                <th className="p-3.5">Pegawai Pemohon</th>
                <th className="p-3.5">Klasifikasi Surat</th>
                <th className="p-3.5">Periode Tanggal</th>
                <th className="p-3.5">Tanda Tangan Digital</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">Tindakan Dokumen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 whitespace-nowrap">
              {displayedRequests.length > 0 ? (
                displayedRequests.map((req) => {
                  const isMedical = req.type === 'sakit' || req.categoryKind === 'sakit';
                  const isCuti =
                    req.type === 'cuti_tahunan' ||
                    req.type === 'cuti_khusus' ||
                    req.categoryKind === 'cuti';

                  const letterNumber =
                    req.letterNumber ||
                    `SIPRES/HRD/${isMedical ? 'SAKIT' : isCuti ? 'CUTI' : 'IZIN'}/2026/09/${req.id.substring(req.id.length - 3)}`;

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Nomor Surat */}
                      <td className="p-3.5">
                        <div className="space-y-0.5">
                          <p className="font-mono font-bold text-slate-900 dark:text-white">
                            {letterNumber}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            Diterbitkan: {req.createdAt ? req.createdAt.substring(0, 10) : '2026-09-28'}
                          </p>
                        </div>
                      </td>

                      {/* Pegawai */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            src={req.userAvatar}
                            alt={req.userName}
                            className="w-8 h-8 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700"
                          />
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">
                              {req.userName}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              {req.userNik || 'EMP-2026-101'} · {req.userDepartment}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Klasifikasi */}
                      <td className="p-3.5">
                        {isMedical ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                            <span>🩺</span> Surat Sakit (Dokter)
                          </span>
                        ) : isCuti ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                            <span>🏖️</span> Surat Cuti Tahunan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            <span>📄</span> Surat Izin Dispensasi
                          </span>
                        )}
                      </td>

                      {/* Periode */}
                      <td className="p-3.5">
                        <p className="font-mono text-slate-800 dark:text-slate-200 font-bold">
                          {req.totalDays} Hari Kerja
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {req.startDate} s/d {req.endDate}
                        </p>
                      </td>

                      {/* Tanda Tangan Digital */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5 font-mono text-[11px] text-indigo-700 dark:text-indigo-300 bg-indigo-50/60 dark:bg-indigo-950/40 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800/60">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="truncate max-w-[120px]">
                            {req.employeeSignature || `${req.userName} (Valid)`}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            req.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : req.status === 'rejected'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {req.status === 'approved'
                            ? 'Disetujui HRD'
                            : req.status === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu HRD'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Tombol Lihat & Cetak Surat PDF */}
                          <button
                            onClick={() => onOpenPDF(req)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                            title="Buka Dokumen Format PDF Resmi"
                          >
                            <Printer className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>Buka PDF</span>
                          </button>

                          {/* Tombol Review HR (Hanya HRD, bila status masih pending) */}
                          {canApproveLeave && req.status === 'pending' && (
                            <button
                              onClick={() => {
                                setReviewingReq(req);
                                setReviewerNotes('');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer"
                            >
                              Review
                            </button>
                          )}

                          {/* Info Read-only untuk Admin non-HRD saat status pending */}
                          {!canApproveLeave && isManagementViewer && req.status === 'pending' && (
                            <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold">
                              Khusus HRD
                            </span>
                          )}

                          {/* Tombol Hapus Surat */}
                          {canApproveLeave && (
                            <button
                              onClick={() => setDeletingLeave(req)}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                              title="Hapus Surat Permohonan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>

                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400 text-xs">
                    Tidak ada surat pengajuan untuk kategori yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* Digital Permit Form Modal */}
      <DigitalPermitFormModal
        isOpen={isDigitalFormOpen}
        onClose={() => setIsDigitalFormOpen(false)}
        onSuccessOpenPDF={(createdReq) => onOpenPDF(createdReq)}
      />

      {/* Modal: HR Review Request */}
      {reviewingReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Persetujuan Surat Pengajuan
              </h2>
              <button
                onClick={() => setReviewingReq(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">{reviewingReq.userName}</p>
                <p className="text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                  {reviewingReq.letterNumber || 'SIPRES/HRD/2026'} • {reviewingReq.totalDays} Hari ({reviewingReq.startDate} s/d {reviewingReq.endDate})
                </p>
                <p className="text-slate-500 dark:text-slate-400 italic mt-1">&ldquo;{reviewingReq.reason}&rdquo;</p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pengesahan HRD:
                </label>
                <input
                  type="text"
                  value={reviewerNotes}
                  onChange={(e) => setReviewerNotes(e.target.value)}
                  placeholder="Contoh: Disetujui, surat dokter valid dan memenuhi syarat."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleReject(reviewingReq)}
                  className="px-4 py-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 hover:bg-rose-200 dark:hover:bg-rose-900/60 text-rose-800 dark:text-rose-300 font-bold cursor-pointer"
                >
                  Tolak Surat
                </button>
                <button
                  type="button"
                  onClick={() => handleApprove(reviewingReq)}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md cursor-pointer"
                >
                  Sahkan & Setujui
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirm Delete Leave Request */}
      {deletingLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Hapus Surat Pengajuan?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Apakah Anda yakin ingin menghapus surat <strong>{deletingLeave.letterNumber}</strong> atas nama <strong>{deletingLeave.userName}</strong>? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingLeave(null)}
                className="flex-1 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLeaveRequest(deletingLeave.id);
                  setDeletingLeave(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-md"
              >
                Hapus Surat
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
