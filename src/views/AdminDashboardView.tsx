import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Building2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Filter,
  Download,
  MapPin,
  Eye,
  FileText,
  Flame,
  Shield,
  RefreshCw,
  Calendar,
  Radio,
  Check,
  X,
  UserCheck,
  ChevronRight,
  ExternalLink,
  Camera,
  Layers,
  ArrowRight,
  Copy,
  Plus,
  HeartPulse,
  Printer,
  FileCheck2,
  Sliders,
  Edit3,
  QrCode,
  KeyRound,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { AttendanceRecord, LeaveRequest, OfficeLocation } from '../types/attendance';
import { Tooltip } from '../components/Tooltip';
import { DigitalPermitFormModal } from '../components/DigitalPermitFormModal';
import { AccountSettingsModal } from '../components/AccountSettingsModal';
import { UserAvatar } from '../components/UserAvatar';
import { ExportDropdownButton } from '../components/ExportDropdownButton';
import { ExportFormat, runExportFormat } from '../utils/exportUtils';

interface AdminDashboardViewProps {
  onOpenPDF?: (req: LeaveRequest) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onOpenPDF,
}) => {
  const {
    users,
    offices,
    shifts,
    attendances,
    leaveRequests,
    reviewLeaveRequest,
    deleteLeaveRequest,
    verifyAttendance,
    setActiveView,
    updateOffice,
    showToast,
    isFirebaseConfigured,
    todayDate,
    companyProfile,
    barcodeCycleToken,
    barcodeCycleUpdatedAt,
    barcodeResetTime,
    regenerateAllBarcodes,
    updateBarcodeResetTime,
    refreshRealtimeData,
    isHRD,
  } = useAttendance();
  const navigate = useNavigate();

  // Filter States
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [selectedOffice, setSelectedOffice] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'tepat_waktu' | 'terlambat' | 'wfh' | 'outside'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isBarcodeConfirmOpen, setIsBarcodeConfirmOpen] = useState(false);
  const [isEditBarcodeTimeOpen, setIsEditBarcodeTimeOpen] = useState(false);
  const [editBarcodeTimeValue, setEditBarcodeTimeValue] = useState(barcodeResetTime || '05:30');
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  // Modal inspection state
  const [selectedAttendance, setSelectedAttendance] = useState<AttendanceRecord | null>(null);

  // Leave reject note modal
  const [rejectingLeave, setRejectingLeave] = useState<LeaveRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Digital Permit (Surat Izin, Sakit, Cuti) Management States
  const [isCreatePermitModalOpen, setIsCreatePermitModalOpen] = useState(false);
  const [selectedLetterTab, setSelectedLetterTab] = useState<'all' | 'izin' | 'sakit' | 'cuti' | 'pending' | 'approved'>('all');
  const [letterSearchQuery, setLetterSearchQuery] = useState('');

  // Edit Kantor & Geofence State & Handler
  const [isEditOfficeModalOpen, setIsEditOfficeModalOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<OfficeLocation | null>(null);
  const [editOfficeName, setEditOfficeName] = useState('');
  const [editOfficeLat, setEditOfficeLat] = useState('');
  const [editOfficeLng, setEditOfficeLng] = useState('');
  const [editOfficeRadius, setEditOfficeRadius] = useState<number>(100);

  const handleOpenEditOffice = (office?: OfficeLocation) => {
    const target = office || offices[0];
    if (!target) return;
    setEditingOffice(target);
    setEditOfficeName(target.name);
    setEditOfficeLat(target.latitude.toString());
    setEditOfficeLng(target.longitude.toString());
    setEditOfficeRadius(target.radiusMeters);
    setIsEditOfficeModalOpen(true);
  };

  const handleSaveEditOffice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOffice) return;
    const lat = parseFloat(editOfficeLat);
    const lng = parseFloat(editOfficeLng);
    const radius = Number(editOfficeRadius);

    if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
      showToast('Input Tidak Valid', 'Pastikan Latitude, Longitude, dan Radius berupa angka valid.', 'warning');
      return;
    }

    updateOffice(editingOffice.id, {
      name: editOfficeName.trim() || editingOffice.name,
      latitude: lat,
      longitude: lng,
      radiusMeters: radius,
    });

    setIsEditOfficeModalOpen(false);
    showToast(
      'Pengaturan Kantor Diperbarui',
      `Konfigurasi geofence ${editOfficeName} (Radius: ${radius}m) berhasil disimpan.`,
      'success'
    );
  };

  const contextTodayStr = todayDate || '2026-09-28';
  const todayStr = contextTodayStr;
  const realDateStr = useMemo(() => new Date().toISOString().substring(0, 10), []);
  const isMatchToday = (recordDate: string) => recordDate === contextTodayStr || recordDate === realDateStr;

  // Filtered attendances calculation (Instant updates via onSnapshot / context)
  const filteredAttendances = useMemo(() => {
    return attendances.filter((att) => {
      // Date filter
      if (selectedPeriod === 'today' && !isMatchToday(att.date)) return false;

      // Office filter
      if (selectedOffice !== 'all') {
        const user = users.find((u) => u.id === att.userId);
        if (user && user.officeId !== selectedOffice) return false;
      }

      // Status filter
      if (statusFilter === 'tepat_waktu' && att.status !== 'tepat_waktu') return false;
      if (statusFilter === 'terlambat' && att.status !== 'terlambat') return false;
      if (statusFilter === 'wfh' && att.workMode !== 'WFH' && att.workMode !== 'WFA') return false;
      if (statusFilter === 'outside' && (att.clockInIsInRadius || att.workMode === 'WFH' || att.workMode === 'WFA')) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchName = att.userName.toLowerCase().includes(query);
        const matchNik = att.userNik.toLowerCase().includes(query);
        const matchDept = att.userDepartment.toLowerCase().includes(query);
        return matchName || matchNik || matchDept;
      }

      return true;
    });
  }, [attendances, selectedPeriod, selectedOffice, statusFilter, searchQuery, contextTodayStr, realDateStr, users]);

  // Executive Metric Counts (Live updating from attendances & monitored employees synced via Firestore onSnapshot)
  const monitoredEmployees = useMemo(() => users.filter((u) => u.role === 'employee'), [users]);
  const totalEmployees = monitoredEmployees.length;
  const todayRecords = useMemo(() => attendances.filter((a) => isMatchToday(a.date)), [attendances, contextTodayStr, realDateStr]);
  const presentCount = todayRecords.length;
  const onTimeCount = todayRecords.filter((a) => a.status === 'tepat_waktu').length;
  const lateCount = todayRecords.filter((a) => a.status === 'terlambat').length;
  const wfhCount = todayRecords.filter((a) => a.workMode === 'WFH' || a.workMode === 'WFA').length;
  const inRadiusCount = todayRecords.filter((a) => a.clockInIsInRadius).length;
  const outsideRadiusCount = todayRecords.filter((a) => !a.clockInIsInRadius && a.workMode !== 'WFH' && a.workMode !== 'WFA').length;
  const attendanceRate = totalEmployees > 0 ? Math.min(100, Math.round((presentCount / totalEmployees) * 100)) : 0;

  // Pending Leave Approvals
  const pendingLeaves = useMemo(() => leaveRequests.filter((r) => r.status === 'pending'), [leaveRequests]);

  // Digital Permit (Surat Izin, Sakit, Cuti) Metrics & Filtered List
  const totalLettersCount = leaveRequests.length;
  const totalIzinCount = useMemo(
    () =>
      leaveRequests.filter(
        (r) =>
          r.categoryKind === 'izin' ||
          (r.type !== 'sakit' &&
            r.categoryKind !== 'sakit' &&
            r.type !== 'cuti_tahunan' &&
            r.type !== 'cuti_khusus' &&
            r.categoryKind !== 'cuti')
      ).length,
    [leaveRequests]
  );
  const totalSakitCount = useMemo(
    () => leaveRequests.filter((r) => r.type === 'sakit' || r.categoryKind === 'sakit').length,
    [leaveRequests]
  );
  const totalCutiCount = useMemo(
    () =>
      leaveRequests.filter(
        (r) =>
          r.type === 'cuti_tahunan' ||
          r.type === 'cuti_khusus' ||
          r.categoryKind === 'cuti'
      ).length,
    [leaveRequests]
  );
  const totalApprovedLettersCount = useMemo(
    () => leaveRequests.filter((r) => r.status === 'approved').length,
    [leaveRequests]
  );

  const filteredLetters = useMemo(() => {
    return leaveRequests.filter((req) => {
      const isMedical = req.type === 'sakit' || req.categoryKind === 'sakit';
      const isCuti =
        req.type === 'cuti_tahunan' ||
        req.type === 'cuti_khusus' ||
        req.categoryKind === 'cuti';
      const isIzin = !isMedical && !isCuti;

      // Category tab filter
      if (selectedLetterTab === 'izin' && !isIzin) return false;
      if (selectedLetterTab === 'sakit' && !isMedical) return false;
      if (selectedLetterTab === 'cuti' && !isCuti) return false;
      if (selectedLetterTab === 'pending' && req.status !== 'pending') return false;
      if (selectedLetterTab === 'approved' && req.status !== 'approved') return false;

      // Search query filter
      if (letterSearchQuery.trim()) {
        const query = letterSearchQuery.toLowerCase();
        const matchName = req.userName.toLowerCase().includes(query);
        const matchNik = (req.userNik || '').toLowerCase().includes(query);
        const matchDept = req.userDepartment.toLowerCase().includes(query);
        const matchLetterNo = (req.letterNumber || '').toLowerCase().includes(query);
        const matchReason = req.reason.toLowerCase().includes(query);
        if (!matchName && !matchNik && !matchDept && !matchLetterNo && !matchReason) {
          return false;
        }
      }

      return true;
    });
  }, [leaveRequests, selectedLetterTab, letterSearchQuery]);

  // Handle Multi-Format Export (PDF / Word / Excel)
  const handleExportData = (format: ExportFormat) => {
    try {
      const headers = [
        'ID Presensi',
        'Tanggal',
        'NIK',
        'Nama Pegawai',
        'Departemen',
        'Jam Masuk',
        'Jam Keluar',
        'Mode Kerja',
        'Status Kehadiran',
        'Menit Telat',
        'Jarak Geofence (m)',
        'Validitas Geofence',
        'Status Verifikasi',
      ];

      const rows = filteredAttendances.map((att) => [
        att.id,
        att.date,
        att.userNik || '-',
        att.userName,
        att.userDepartment || '-',
        att.clockIn || '-',
        att.clockOut || '-',
        att.workMode,
        att.status === 'tepat_waktu' ? 'Tepat Waktu' : 'Terlambat',
        att.lateMinutes || 0,
        att.clockInDistanceMtr || 0,
        att.clockInIsInRadius ? 'Dalam Radius' : 'Luar Radius',
        att.isVerified ? `Terverifikasi (${att.verifiedBy || 'Sistem'})` : 'Menunggu Verifikasi',
      ]);

      runExportFormat(format, {
        filenameBase: `Rekap_Presensi_SIPRES_${new Date().toISOString().substring(0, 10)}`,
        title: 'Rekapitulasi Log Presensi Karyawan',
        subtitle: `Total ${filteredAttendances.length} data presensi terfilter`,
        headers,
        rows,
        companyProfile,
        orientation: 'landscape',
      });

      const fmtLabel = format === 'pdf' ? 'PDF' : format === 'word' ? 'Word' : 'Excel';
      showToast(
        'Ekspor Berhasil',
        `${filteredAttendances.length} baris log presensi telah diunduh sebagai dokumen ${fmtLabel}.`,
        'success'
      );
    } catch {
      showToast('Gagal Mengekspor', 'Terjadi kesalahan saat memproses ekspor data.', 'warning');
    }
  };

  // Refresh Real-time Firestore & Local Sync
  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData(true);
    setTimeout(() => {
      setIsRefreshing(false);
      showToast('Data Disinkronkan', 'Data presensi, karyawan, dan izin real-time telah diperbarui.', 'info');
    }, 600);
  };

  // Quick Approve Leave
  const handleApproveLeave = (id: string, name: string) => {
    reviewLeaveRequest(id, 'approved', 'Disetujui langsung oleh Administrator Sistem');
    showToast('Permohonan Disetujui', `Pengajuan cuti atas nama ${name} berhasil disetujui.`, 'success');
  };

  // Confirm Reject Leave
  const handleConfirmReject = () => {
    if (!rejectingLeave) return;
    reviewLeaveRequest(rejectingLeave.id, 'rejected', rejectReason || 'Ditolak oleh Administrator');
    setRejectingLeave(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 pb-12">
      {/* 1. Header & Top Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-slate-900 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200">
        <div>
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 text-[10px] sm:text-[11px] font-bold border border-indigo-200 dark:border-indigo-800">
              <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Dashboard Manajemen</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Firestore</span>
              <Tooltip
                title="Live Firestore Active"
                content="Koneksi real-time persistent ke database NoSQL Google Cloud Firestore (attendance_records). Setiap presensi baru karyawan langsung memperbarui metrik secara instan."
              />
            </span>
          </div>
          <h1 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Dashboard Operasional & Presensi
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Monitoring kehadiran harian, validasi geofence GPS, dan persetujuan izin secara terpusat.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
            title="Muat ulang sinkronisasi Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sinkronisasi</span>
          </button>

          <ExportDropdownButton
            label="Ekspor Data"
            onSelectFormat={handleExportData}
            buttonClassName="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
          />

          <button
            onClick={() => setIsChangePasswordOpen(true)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/70 transition-colors cursor-pointer"
            title="Ubah password login Dashboard Admin di Firestore"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Ganti Password</span>
          </button>

          <button
            onClick={() => {
              setActiveView('admin-users');
              navigate('/admin/users');
            }}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 shadow-xs transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Kelola Pegawai</span>
          </button>
        </div>
      </div>

      {/* 1b. Fitur Ubah Barcode Semua Karyawan Otomatis Harian (Anti-Titip Absen) */}
      <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-200 dark:border-amber-900/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                Siklus Token Barcode Dinamis Karyawan
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 font-mono">
                Otomatis Jam {barcodeResetTime} WIB
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Barcode semua karyawan otomatis berganti setiap hari pukul <strong>{barcodeResetTime} WIB</strong> meski Admin belum login. Barcode hari sebelumnya otomatis hangus dan tidak dapat dideteksi.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2 font-mono text-[10px]">
              <span className="text-slate-500 dark:text-slate-400">Token Barcode Aktif:</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 font-bold border border-amber-200 dark:border-amber-800">
                {barcodeCycleToken || 'CYC-20261020-AUTO-0530'}
              </span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-500 dark:text-slate-400">{barcodeCycleUpdatedAt}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditBarcodeTimeValue(barcodeResetTime || '05:30');
              setIsEditBarcodeTimeOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 font-bold text-xs shadow-2xs transition-all cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Edit Jam ({barcodeResetTime})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBarcodeConfirmOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl sm:rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-98 text-white font-bold text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Ubah Barcode Semua Karyawan</span>
          </button>
        </div>
      </div>

      {/* 2. Executive KPI Cards (Single Elevation, Tabular Numerals) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
        {/* Total Pegawai */}
        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1 transition-colors duration-200">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
            <span>Total Pegawai</span>
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
              {totalEmployees}
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">aktif</span>
          </div>
          <div className="text-[9px] sm:text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-800 truncate">
            <span>{offices.length} Cabang</span>
            <span>·</span>
            <span>{shifts.length} Shift</span>
          </div>
        </div>

        {/* Rasio Kehadiran */}
        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1 transition-colors duration-200">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
            <span>Tingkat Kehadiran</span>
            <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
              {attendanceRate}%
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">hari ini</span>
          </div>
          <div className="text-[9px] sm:text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-800 truncate">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{presentCount} Hadir</span>
            <span>/</span>
            <span>{Math.max(0, totalEmployees - presentCount)} Belum</span>
          </div>
        </div>

        {/* Tepat Waktu vs Terlambat */}
        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1 transition-colors duration-200">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
            <span>Ketepatan Waktu</span>
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
              {onTimeCount}
            </span>
            <span className="text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">Tepat Waktu</span>
          </div>
          <div className="text-[9px] sm:text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-800 truncate">
            <span className={lateCount > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-slate-500 dark:text-slate-400'}>
              {lateCount} Telat
            </span>
            <span>·</span>
            <span className="text-slate-500 dark:text-slate-400">Tol. 15m</span>
          </div>
        </div>

        {/* Geofence & Mode Kerja */}
        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1 transition-colors duration-200">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <span>Geofence</span>
              <Tooltip
                title="Kepatuhan Geofence"
                content="Validasi presensi berdasarkan radius geofence kantor cabang (&le; 100m dari koordinat sentral) untuk memastikan kehadiran fisik karyawan di kantor."
              />
            </span>
            <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
              {inRadiusCount}
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">WFO</span>
          </div>
          <div className="text-[9px] sm:text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-800 truncate">
            <span>{wfhCount} WFH/WFA</span>
            <span>·</span>
            <span className={outsideRadiusCount > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}>
              {outsideRadiusCount} Luar
            </span>
          </div>
        </div>

        {/* Antrean Persetujuan Cuti */}
        <div className="col-span-2 sm:col-span-1 lg:col-span-1 p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1 transition-colors duration-200">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
            <span>Persetujuan Tertunda</span>
            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-500" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className={`text-xl sm:text-2xl font-black font-mono tabular-nums ${pendingLeaves.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'}`}>
              {pendingLeaves.length}
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">permohonan</span>
          </div>
          <div className="text-[9px] sm:text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-800 truncate">
            <span>Surat Izin, Sakit & Cuti Digital</span>
          </div>
        </div>
      </div>

      {/* 3. E-Surat Digital: Pengajuan Izin, Sakit & Permintaan Cuti (Format PDF Resmi) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 sm:p-6 space-y-4 sm:space-y-5 transition-colors duration-200">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] sm:text-[11px] font-bold border border-indigo-200/60 dark:border-indigo-800/60">
                <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>E-Surat Digital</span>
              </span>
              {pendingLeaves.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] sm:text-[11px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                  <span>{pendingLeaves.length} Perlu Respon</span>
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Surat Pengajuan Izin, Sakit & Cuti Pegawai
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Karyawan mengisi secara digital; Admin dapat meninjau, menyetujui, mencetak, serta mengunduh dokumen PDF resmi.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              onClick={() => setIsCreatePermitModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Buat Surat Digital (+)</span>
            </button>

            <button
              onClick={() => {
                setActiveView('leaves');
                navigate('/admin/leaves');
              }}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <span>Kelola di Modul Cuti</span>
              <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        </div>

        {/* Quick Stat Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
          <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
            <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Total Surat</span>
            <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white font-mono mt-0.5">
              {totalLettersCount}
            </div>
            <span className="text-[9px] sm:text-[10px] text-slate-400">Berkas Terbit</span>
          </div>

          <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-800 dark:text-emerald-300">Surat Izin</span>
              <FileCheck2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600" />
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
              {totalIzinCount}
            </div>
            <span className="text-[9px] sm:text-[10px] text-emerald-600 dark:text-emerald-400">Dispensasi</span>
          </div>

          <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-rose-800 dark:text-rose-300">Surat Sakit</span>
              <HeartPulse className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-600" />
            </div>
            <div className="text-lg sm:text-xl font-black text-rose-700 dark:text-rose-300 font-mono mt-0.5">
              {totalSakitCount}
            </div>
            <span className="text-[9px] sm:text-[10px] text-rose-600 dark:text-rose-400">SKD / Dokter</span>
          </div>

          <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-indigo-800 dark:text-indigo-300">Cuti</span>
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600" />
            </div>
            <div className="text-lg sm:text-xl font-black text-indigo-700 dark:text-indigo-300 font-mono mt-0.5">
              {totalCutiCount}
            </div>
            <span className="text-[9px] sm:text-[10px] text-indigo-600 dark:text-indigo-400">Hak Cuti</span>
          </div>

          <div className="col-span-2 sm:col-span-1 p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold text-amber-800 dark:text-amber-300">Menunggu</span>
              <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-600" />
            </div>
            <div className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-300 font-mono mt-0.5">
              {pendingLeaves.length}
            </div>
            <span className="text-[9px] sm:text-[10px] text-amber-600 dark:text-amber-400">
              {isHRD && pendingLeaves.length > 0 ? 'Perlu Keputusan Anda' : 'Persetujuan HRD'}
            </span>
          </div>
        </div>

        {/* Filter Toolbar & Real-time Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 pt-1">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 md:pb-0 text-[11px] sm:text-xs no-scrollbar">
            <button
              onClick={() => setSelectedLetterTab('all')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedLetterTab === 'all'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Semua ({totalLettersCount})
            </button>
            <button
              onClick={() => setSelectedLetterTab('izin')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedLetterTab === 'izin'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Izin ({totalIzinCount})
            </button>
            <button
              onClick={() => setSelectedLetterTab('sakit')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedLetterTab === 'sakit'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Sakit ({totalSakitCount})
            </button>
            <button
              onClick={() => setSelectedLetterTab('cuti')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedLetterTab === 'cuti'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Cuti ({totalCutiCount})
            </button>
            <button
              onClick={() => setSelectedLetterTab('pending')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedLetterTab === 'pending'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Menunggu ({pendingLeaves.length})
            </button>
            <button
              onClick={() => setSelectedLetterTab('approved')}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedLetterTab === 'approved'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Disetujui ({totalApprovedLettersCount})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nomor, nama, NIK..."
              value={letterSearchQuery}
              onChange={(e) => setLetterSearchQuery(e.target.value)}
              className="w-full pl-8 sm:pl-9 pr-3 py-1.5 text-[11px] sm:text-xs rounded-lg sm:rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Document Table / List */}
        {filteredLetters.length > 0 ? (
          <div className="overflow-x-auto rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[9px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Nomor & Klasifikasi Surat</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Pegawai Pemohon</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Periode & Durasi</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Alasan & Keterangan</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Tanda Tangan</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Status</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredLetters.map((req) => {
                  const isMedical = req.type === 'sakit' || req.categoryKind === 'sakit';
                  const isCuti =
                    req.type === 'cuti_tahunan' ||
                    req.type === 'cuti_khusus' ||
                    req.categoryKind === 'cuti';
                  const isPending = req.status === 'pending';
                  const isApproved = req.status === 'approved';

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Nomor Surat & Klasifikasi */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider ${
                              isMedical
                                ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300'
                                : isCuti
                                ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300'
                                : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            {isMedical ? 'Surat Sakit' : isCuti ? 'Surat Cuti' : 'Surat Izin'}
                          </span>
                        </div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white text-[10px] sm:text-[11px] mt-0.5 sm:mt-1 flex items-center gap-1">
                          <span className="truncate max-w-[120px] sm:max-w-none">{req.letterNumber || `SIPRES/DOC/${req.id.substring(0, 6)}`}</span>
                          <button
                            onClick={() => {
                              if (req.letterNumber) {
                                navigator.clipboard.writeText(req.letterNumber);
                                showToast('Nomor Surat Disalin', req.letterNumber, 'info');
                              }
                            }}
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            title="Salin Nomor Surat"
                          >
                            <Copy className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                          </button>
                        </div>
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-mono">
                          {req.createdAt ? req.createdAt.substring(0, 10) : '2026-09-28'}
                        </span>
                      </td>

                      {/* Pegawai */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div className="flex items-center gap-2 sm:gap-2.5">
                          <UserAvatar
                            src={req.userAvatar}
                            alt={req.userName}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl ring-1 ring-slate-200 dark:ring-slate-700"
                          />
                          <div>
                            <div className="font-bold text-[11px] sm:text-xs text-slate-900 dark:text-white leading-tight">
                              {req.userName}
                            </div>
                            <div className="text-[9px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {req.userNik || '-'} · {req.userDepartment}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Periode */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div className="font-semibold text-[10px] sm:text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {req.startDate} s/d {req.endDate}
                        </div>
                        <div className="text-[10px] sm:text-[11px] font-bold text-indigo-600 dark:text-indigo-400 font-mono mt-0.5">
                          {req.totalDays} Hari Kerja
                        </div>
                      </td>

                      {/* Alasan & Keterangan Dokter */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4 max-w-xs">
                        <p className="line-clamp-2 text-slate-700 dark:text-slate-300 text-[10px] sm:text-xs">
                          &ldquo;{req.reason}&rdquo;
                        </p>
                        {isMedical && req.doctorClinicName && (
                          <div className="mt-0.5 text-[9px] sm:text-[10px] font-semibold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                            <HeartPulse className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                            <span className="truncate">RS: {req.doctorClinicName}</span>
                          </div>
                        )}
                      </td>

                      {/* Tanda Tangan Digital */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 sm:px-2 py-0.5 rounded-md border border-indigo-200/50 dark:border-indigo-800/50">
                          <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-600 dark:text-indigo-400" />
                          <span>TTD Sah</span>
                        </div>
                        <div className="text-[9px] sm:text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[120px]">
                          {req.employeeSignature || `${req.userName} (Signed)`}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 sm:px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-600 animate-spin" />
                            <span>Menunggu</span>
                          </span>
                        ) : isApproved ? (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 sm:px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600" />
                            <span>Disetujui</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 sm:px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-800">
                            <XCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-600" />
                            <span>Ditolak</span>
                          </span>
                        )}
                      </td>

                      {/* Tindakan */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4 text-right">
                        <div className="flex items-center justify-end gap-1 sm:gap-1.5">
                          {/* Buka PDF Resmi */}
                          <button
                            onClick={() => onOpenPDF && onOpenPDF(req)}
                            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-2xs transition-colors cursor-pointer"
                            title="Buka Pratinjau & Cetak PDF Resmi"
                          >
                            <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            <span>PDF</span>
                          </button>

                          {/* Quick Approval Controls (HRD Only) */}
                          {isPending && isHRD ? (
                            <>
                              <button
                                onClick={() => handleApproveLeave(req.id, req.userName)}
                                className="p-1 sm:p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors cursor-pointer"
                                title="Setujui Permohonan (HRD)"
                              >
                                <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                              </button>
                              <button
                                onClick={() => setRejectingLeave(req)}
                                className="p-1 sm:p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors cursor-pointer"
                                title="Tolak Permohonan (HRD)"
                              >
                                <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </>
                          ) : isPending ? (
                            <span className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[9px] sm:text-[10px] font-bold">
                              Menunggu HRD
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 px-4 text-center space-y-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Tidak ada surat pengajuan digital yang cocok
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Tidak ditemukan data surat pengajuan untuk filter kategori atau kata kunci pencarian yang dipilih.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                onClick={() => {
                  setSelectedLetterTab('all');
                  setLetterSearchQuery('');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
              >
                Reset Filter
              </button>
              <button
                onClick={() => setIsCreatePermitModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-2xs transition-colors"
              >
                Buat Surat Pengajuan (+)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Operational Overview: Cabang Geofence & Shift Work Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cabang & Geofence Radar */}
        <div className="lg:col-span-2 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 transition-colors duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Pusat Operasional Cabang & Geofence GPS
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Toleransi radius koordinat kantor dan sebaran pegawai per lokasi.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenEditOffice(offices[0])}
                className="text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer border border-slate-200 dark:border-slate-700 transition-colors"
                title="Edit Nama Kantor, Koordinat Latitude/Longitude, dan Radius Aman"
              >
                <Sliders className="w-3.5 h-3.5 text-indigo-500" />
                <span>Edit Pengaturan</span>
              </button>
              <button
                onClick={() => {
                  setActiveView('offices');
                  navigate('/admin/offices');
                }}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Kelola Kantor</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {offices.map((office) => {
              const staffCount = monitoredEmployees.filter((u) => u.officeId === office.id).length;
              const activeCount = todayRecords.filter((att) => {
                const user = monitoredEmployees.find((u) => u.id === att.userId);
                return user?.officeId === office.id;
              }).length;

              return (
                <div
                  key={office.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500">
                        {office.code}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                        {office.name.split(' - ')[0]}
                      </h4>
                    </div>
                    {office.isHeadquarters ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300">
                        Pusat
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        Cabang
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 dark:text-slate-500">Radius Geofence:</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{office.radiusMeters} meter</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 dark:text-slate-500">Pegawai Terdaftar:</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{staffCount} orang</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 dark:text-slate-500">Hadir Hari Ini:</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{activeCount} orang</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700 text-[10px]">
                    <span className="font-mono text-slate-400 dark:text-slate-500 truncate">
                      {office.latitude.toFixed(4)}, {office.longitude.toFixed(4)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenEditOffice(office)}
                      className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      title="Edit Kantor Ini"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Shift Kerja & Toleransi */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 transition-colors duration-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Shift Kerja & Toleransi
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Jam masuk & batas dispensasi keterlambatan.
              </p>
            </div>
            <button
              onClick={() => {
                setActiveView('shifts');
                navigate('/admin/shifts');
              }}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Atur Shift</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {shifts.map((shift) => {
              const assignedCount = monitoredEmployees.filter((u) => u.shiftId === shift.id).length;

              return (
                <div
                  key={shift.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
                      <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">{shift.name}</h4>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {shift.startTime} - {shift.endTime} WIB
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] font-mono font-bold text-slate-900 dark:text-white">
                      {assignedCount} Pegawai
                    </span>
                    <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                      Dispensasi {shift.gracePeriodMinutes} mnt
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 6. Modal: Rejection Reason for Leave */}
      {rejectingLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Alasan Penolakan Permohonan Cuti
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pengajuan oleh {rejectingLeave.userName} ({rejectingLeave.type.toUpperCase()})
              </p>
            </div>

            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Berikan alasan penolakan (misal: Kuota tim tidak mencukupi di tanggal terkait)..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-rose-500/20 focus:outline-hidden"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  setRejectingLeave(null);
                  setRejectReason('');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmReject}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-colors"
              >
                Konfirmasi Penolakan
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 9. Modal: Buat Surat Pengajuan Digital (Format PDF Resmi) */}
      <DigitalPermitFormModal
        isOpen={isCreatePermitModalOpen}
        onClose={() => setIsCreatePermitModalOpen(false)}
        onSuccessOpenPDF={(req) => {
          if (onOpenPDF) {
            onOpenPDF(req);
          }
        }}
      />

      {/* 10. Modal: Edit Pengaturan Kantor & Geofence GPS */}
      {isEditOfficeModalOpen && editingOffice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 max-w-lg w-full space-y-4 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Edit Pengaturan Kantor & Geofence
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Konfigurasi Nama Kantor, Koordinat Sensor GPS, dan Radius Aman Presensi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditOfficeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEditOffice} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Kantor / Cabang:
                </label>
                <input
                  type="text"
                  value={editOfficeName}
                  onChange={(e) => setEditOfficeName(e.target.value)}
                  placeholder="Nama Kantor (Contoh: Cyber 2 Tower Jakarta)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Titik Koordinat Latitude:
                  </label>
                  <input
                    type="text"
                    value={editOfficeLat}
                    onChange={(e) => setEditOfficeLat(e.target.value)}
                    placeholder="-6.2238472"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    required
                  />
                  <p className="text-[9px] text-slate-400 mt-0.5">Format desimal garis lintang</p>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Titik Koordinat Longitude:
                  </label>
                  <input
                    type="text"
                    value={editOfficeLng}
                    onChange={(e) => setEditOfficeLng(e.target.value)}
                    placeholder="106.8301145"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    required
                  />
                  <p className="text-[9px] text-slate-400 mt-0.5">Format desimal garis bujur</p>
                </div>
              </div>

              {/* Radius Geofence Slider & Presets */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Radius Aman Validasi Presensi:
                  </span>
                  <span className="font-mono font-black text-indigo-600 dark:text-indigo-400 text-sm">
                    {editOfficeRadius} Meter
                  </span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="1000"
                  step="10"
                  value={editOfficeRadius}
                  onChange={(e) => setEditOfficeRadius(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[9px] text-slate-400">Pilihan Cepat Radius:</span>
                  <div className="flex items-center gap-1.5">
                    {[50, 100, 200, 500].map((r) => (
                      <button
                        type="button"
                        key={r}
                        onClick={() => setEditOfficeRadius(r)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          editOfficeRadius === r
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {r}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditOfficeModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-all shadow-md shadow-indigo-500/25 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Simpan Pengaturan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Ubah Barcode Semua Karyawan */}
      {isBarcodeConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-w-md w-full space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800">
              <QrCode className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Konfirmasi Pembaruan Barcode Karyawan
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Apakah Anda yakin ingin memperbarui seluruh token barcode presensi karyawan sekarang?
              </p>
              <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 text-left leading-relaxed">
                Seluruh kode QR/barcode sebelumnya akan otomatis dinonaktifkan untuk mencegah penyalahgunaan (titip absen), dan token baru akan langsung diterapkan pada Kartu ID masing-masing karyawan.
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBarcodeConfirmOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  regenerateAllBarcodes();
                  setIsBarcodeConfirmOpen(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ya, Ubah Barcode</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Jam Perubahan Barcode Otomatis */}
      {isEditBarcodeTimeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Jam Perubahan Barcode Otomatis
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Rotasi harian tanpa perlu Admin login
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditBarcodeTimeOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateBarcodeResetTime(editBarcodeTimeValue);
                setIsEditBarcodeTimeOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                Setiap hari pada jam yang ditentukan (default <strong>05:30 WIB</strong>), sistem otomatis mengganti QR Code semua karyawan. Barcode kemarin otomatis hangus dan tidak dapat dipindai.
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Pilih Jam Perubahan Harian (WIB):
                </label>
                <input
                  type="time"
                  value={editBarcodeTimeValue}
                  onChange={(e) => setEditBarcodeTimeValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-base font-black focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditBarcodeTimeOpen(false)}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Simpan Jam</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Change Admin Password Modal (Firestore admin_users) */}
      <AccountSettingsModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </div>
  );
};
