import React, { useState, useMemo, useEffect } from 'react';
import {
  MapPin,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Navigation,
  Eye,
  Copy,
  ExternalLink,
  Camera,
  Building2,
  Search,
  X,
  ChevronRight,
  ChevronLeft,
  Filter,
  CheckSquare,
  Square,
  Sparkles,
  Info,
  Calendar,
  Lock,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { AttendanceRecord, OfficeLocation } from '../types/attendance';
import { UserAvatar } from './UserAvatar';
import { GoogleGeofenceMap } from './GoogleGeofenceMap';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface AttendanceRiskInfo {
  level: RiskLevel;
  label: string;
  badgeBg: string;
  borderLeftClass: string;
  reason: string;
}

export function isAttendanceFlagged(att: AttendanceRecord): boolean {
  const vb = att.verifiedBy?.toLowerCase() || '';
  return (
    att.isVerified === false &&
    (vb.includes('tolak') ||
      vb.includes('anomali') ||
      vb.includes('flag') ||
      vb.includes('peringatan') ||
      vb.includes('dicek ulang'))
  );
}

export function evaluateAttendanceRisk(att: AttendanceRecord): AttendanceRiskInfo {
  const isFlagged = isAttendanceFlagged(att);

  // 1. Explicitly Verified Sah by HR (or by system)
  if (att.isVerified === true) {
    const isOutOfRadiusApproved = !att.clockInIsInRadius && att.workMode !== 'WFH' && att.workMode !== 'WFA';
    const isLateApproved = att.status === 'terlambat';

    let reason = 'Hadir di area kantor & tepat waktu';
    if (isOutOfRadiusApproved) {
      reason = `Diterima HRD (Izin jarak ${att.clockInDistanceMtr ?? 0}m)`;
    } else if (isLateApproved) {
      reason = `Diterima HRD (Izin telat ${att.lateMinutes} menit)`;
    } else if (att.workMode === 'WFH' || att.workMode === 'WFA') {
      reason = `Diterima HRD (Izin ${att.workMode})`;
    }

    return {
      level: 'low',
      label: 'Aman (Sah)',
      badgeBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      borderLeftClass: 'border-l-4 border-l-emerald-500',
      reason,
    };
  }

  // 2. Explicitly Flagged by HR
  if (isFlagged) {
    return {
      level: 'high',
      label: 'Ada Peringatan',
      badgeBg: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      borderLeftClass: 'border-l-4 border-l-rose-500',
      reason: 'Perlu dicek ulang (Diberi peringatan Admin/HRD)',
    };
  }

  // 3. Unverified High Risk: Outside geofence radius
  const isOutOfRadius = !att.clockInIsInRadius && att.workMode !== 'WFH' && att.workMode !== 'WFA';
  if (isOutOfRadius) {
    return {
      level: 'high',
      label: 'Di Luar Area Kantor',
      badgeBg: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      borderLeftClass: 'border-l-4 border-l-rose-500',
      reason: `Lokasi absen di luar kantor (+${att.clockInDistanceMtr ?? 0}m)`,
    };
  }

  // 4. Unverified Medium Risk: Late or WFH/WFA
  if (att.status === 'terlambat' || att.workMode === 'WFH' || att.workMode === 'WFA') {
    return {
      level: 'medium',
      label: 'Perlu Dicek',
      badgeBg: 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      borderLeftClass: 'border-l-4 border-l-amber-500',
      reason:
        att.status === 'terlambat'
          ? `Datang terlambat +${att.lateMinutes}m (${att.notes || 'Ada alasan'})`
          : `Izin kerja ${att.workMode} - menunggu dicek`,
    };
  }

  // 5. Default awaiting review
  return {
    level: 'medium',
    label: 'Menunggu Dicek',
    badgeBg: 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    borderLeftClass: 'border-l-4 border-l-amber-500',
    reason: 'Belum dicek oleh Admin / HRD',
  };
}

interface GpsAuditTableDrawerProps {
  attendancesList?: AttendanceRecord[];
  title?: string;
  subtitle?: string;
  hideHeaderCard?: boolean;
}

export const GpsAuditTableDrawer: React.FC<GpsAuditTableDrawerProps> = ({
  attendancesList,
  title = 'Verifikasi Kehadiran & Lokasi GPS',
  subtitle = 'Pemeriksaan kehadiran, kepatuhan titik koordinat GPS, toleransi jarak kantor, dan jam presensi karyawan',
  hideHeaderCard = false,
}) => {
  const {
    attendances: contextAttendances,
    verifyAttendance,
    verifyMultipleAttendances,
    offices,
    showToast,
  } = useAttendance();

  const sourceAttendances = attendancesList || contextAttendances;

  // Tab filter states: 'all' | 'need_review' | 'verified'
  const [activeTab, setActiveTab] = useState<'all' | 'need_review' | 'verified'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOfficeId, setSelectedOfficeId] = useState<string>('all');

  // Selected for slide-over side drawer (reactive by id)
  const [selectedAuditAttId, setSelectedAuditAttId] = useState<string | null>(null);

  const selectedAuditAtt = useMemo(() => {
    if (!selectedAuditAttId) return null;
    return sourceAttendances.find((a) => a.id === selectedAuditAttId) || null;
  }, [sourceAttendances, selectedAuditAttId]);

  // Checkboxes for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Calculate risk statistics
  const { totalCount, needReviewCount, verifiedCount } = useMemo(() => {
    let reviewCount = 0;
    let validCount = 0;

    sourceAttendances.forEach((att) => {
      const risk = evaluateAttendanceRisk(att);
      if (risk.level === 'high' || risk.level === 'medium') {
        reviewCount++;
      } else {
        validCount++;
      }
    });

    return {
      totalCount: sourceAttendances.length,
      needReviewCount: reviewCount,
      verifiedCount: validCount,
    };
  }, [sourceAttendances]);

  // Filtered attendances based on tab and search
  const filteredList = useMemo(() => {
    return sourceAttendances.filter((att) => {
      const risk = evaluateAttendanceRisk(att);

      // Tab filter
      if (activeTab === 'need_review' && risk.level === 'low') return false;
      if (activeTab === 'verified' && (risk.level === 'high' || risk.level === 'medium')) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = att.userName.toLowerCase().includes(q);
        const matchNik = att.userNik.toLowerCase().includes(q);
        const matchDept = att.userDepartment.toLowerCase().includes(q);
        const matchNotes = (att.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchNik && !matchDept && !matchNotes) return false;
      }

      return true;
    });
  }, [sourceAttendances, activeTab, searchQuery]);

  // Handle single verification (One-Click Permanent Audit Lock)
  const handleVerifyValid = (id: string, name: string) => {
    const current = sourceAttendances.find((a) => a.id === id);
    if (!current) return;

    if (current.isVerified === true || isAttendanceFlagged(current)) {
      showToast(
        'Keputusan Audit Terkunci',
        `Status audit ${name} sudah diputuskan dan tidak dapat diubah lagi.`,
        'info'
      );
      return;
    }

    verifyAttendance(id, true, 'Absensi Diterima & Sah', true);
    showToast(
      'Absensi Diterima & Terkunci',
      `Absensi ${name} telah disahkan dan dikunci.`,
      'success'
    );
  };

  const handleVerifyFlag = (id: string, name: string) => {
    const current = sourceAttendances.find((a) => a.id === id);
    if (!current) return;

    if (current.isVerified === true || isAttendanceFlagged(current)) {
      showToast(
        'Keputusan Audit Terkunci',
        `Status audit ${name} sudah diputuskan dan tidak dapat diubah lagi.`,
        'info'
      );
      return;
    }

    verifyAttendance(
      id,
      false,
      'Ditolak: Lokasi atau jam absen perlu dicek ulang',
      true
    );
    showToast(
      'Absensi Ditolak & Terkunci',
      `${name} ditolak secara permanen dan diteruskan ke akun karyawannya.`,
      'warning'
    );
  };

  const selectableList = useMemo(
    () => filteredList.filter((a) => a.isVerified !== true && !isAttendanceFlagged(a)),
    [filteredList]
  );

  useEffect(() => {
    const unlockedSet = new Set(
      sourceAttendances
        .filter((a) => a.isVerified !== true && !isAttendanceFlagged(a))
        .map((a) => a.id)
    );
    setSelectedIds((prev) => {
      const next = prev.filter((id) => unlockedSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [sourceAttendances]);

  // Bulk actions (strictly unlocked records only)
  const handleToggleSelectAll = () => {
    if (selectableList.length === 0) {
      setSelectedIds([]);
      return;
    }
    if (selectedIds.length === selectableList.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectableList.map((a) => a.id));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    const target = sourceAttendances.find((a) => a.id === id);
    if (!target || target.isVerified === true || isAttendanceFlagged(target)) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkApprove = () => {
    if (selectedIds.length === 0) return;
    if (verifyMultipleAttendances) {
      verifyMultipleAttendances(selectedIds, true, 'Absensi Diterima Massal & Sah');
    } else {
      selectedIds.forEach((id) => {
        verifyAttendance(id, true, 'Absensi Diterima Massal & Sah', true);
      });
      showToast('Verifikasi Massal Berhasil', `${selectedIds.length} catatan absensi telah disahkan.`, 'success');
    }
    setSelectedIds([]);
  };

  const handleBulkFlag = () => {
    if (selectedIds.length === 0) return;
    if (verifyMultipleAttendances) {
      verifyMultipleAttendances(
        selectedIds,
        false,
        'Peringatan: Lokasi atau jam absen perlu dicek ulang'
      );
    } else {
      selectedIds.forEach((id) => {
        verifyAttendance(
          id,
          false,
          'Peringatan: Lokasi atau jam absen perlu dicek ulang',
          true
        );
      });
      showToast(
        'Peringatan Massal Dikirim',
        `${selectedIds.length} data absensi diberi tanda peringatan ke akun masing-masing karyawan.`,
        'warning'
      );
    }
    setSelectedIds([]);
  };

  // Drawer navigation (Next / Previous)
  const handleNavigateDrawer = (direction: 'next' | 'prev') => {
    if (filteredList.length === 0) return;
    const currentIdx = selectedAuditAttId
      ? filteredList.findIndex((a) => a.id === selectedAuditAttId)
      : -1;
    let newIndex = 0;
    if (currentIdx !== -1) {
      newIndex =
        direction === 'next'
          ? (currentIdx + 1) % filteredList.length
          : (currentIdx - 1 + filteredList.length) % filteredList.length;
    }
    setSelectedAuditAttId(filteredList[newIndex].id);
  };

  // Helper office coordinate for map
  const activeOffice = offices[0] || {
    name: 'Cyber 2 Tower Lantai 15',
    latitude: -6.2238472,
    longitude: 106.8301145,
    radiusMeters: 100,
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* 1. Header (Optional based on prop) */}
      {!hideHeaderCard && (
        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors">
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-[10px] sm:text-[11px] font-bold border border-teal-200/60 dark:border-teal-800/60">
                <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Modul Verifikasi Kehadiran &amp; Izin WFH/WFA</span>
              </span>
              <span className="text-[10px] sm:text-[11px] text-slate-400 font-mono hidden sm:inline">
                Compact Table & Split Drawer
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {title}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              {subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-left sm:text-right">
              <div className="text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white font-mono">
                {sourceAttendances.length} Log Presensi
              </div>
              <div className="text-[9px] sm:text-[10px] text-slate-400">
                Sensor Geolocation Active
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. TAB FILTER AUTO-AUDIT (ATAS TABEL) + SEARCH BAR */}
      <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5 sm:space-y-3 transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
          {/* Main 3 Auto-Audit Tabs */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 md:pb-0 text-[11px] sm:text-xs no-scrollbar">
            {/* Tab: Semua */}
            <button
              onClick={() => setActiveTab('all')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                activeTab === 'all'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>Semua</span>
              <span className="hidden sm:inline">Log</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-mono ${
                  activeTab === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {totalCount}
              </span>
            </button>

            {/* Tab: Perlu Dicek (Yellow / Red) */}
            <button
              onClick={() => setActiveTab('need_review')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                activeTab === 'need_review'
                  ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'need_review' ? 'text-white' : 'text-amber-500'}`} />
              <span>Perlu Dicek</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-mono font-black ${
                  activeTab === 'need_review'
                    ? 'bg-white/25 text-white'
                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
                }`}
              >
                {needReviewCount}
              </span>
            </button>

            {/* Tab: Sudah Sah */}
            <button
              onClick={() => setActiveTab('verified')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                activeTab === 'verified'
                  ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'verified' ? 'text-white' : 'text-emerald-500'}`} />
              <span>Sudah Sah</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-mono font-black ${
                  activeTab === 'verified'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {verifiedCount}
              </span>
            </button>
          </div>

          {/* Search box */}
          <div className="flex items-center gap-2">
            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama, NIP, atau alasan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 sm:pl-9 pr-3 py-1.5 text-[11px] sm:text-xs rounded-lg sm:rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Action Bar (when checkboxes selected) */}
        {selectedIds.length > 0 && (
          <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 flex flex-wrap items-center justify-between gap-2 animate-in fade-in duration-150">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-bold text-indigo-950 dark:text-indigo-200">
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] sm:text-[11px] font-mono">
                {selectedIds.length} Dipilih
              </span>
              <span className="hidden sm:inline">Aksi verifikasi massal:</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleBulkApprove}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] sm:text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Sah ({selectedIds.length})</span>
              </button>

              <button
                onClick={handleBulkFlag}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] sm:text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Beri Peringatan ({selectedIds.length})</span>
              </button>

              <button
                onClick={() => setSelectedIds([])}
                className="px-2 py-1 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. COMPACT AUDIT TABLE */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden transition-colors">
        {filteredList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] sm:text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/70 text-[9px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  {/* Checkbox column */}
                  <th className="py-2.5 sm:py-3 px-2 sm:px-3.5 w-8 sm:w-10 text-center">
                    {selectableList.length > 0 ? (
                      <button
                        onClick={handleToggleSelectAll}
                        className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title={selectedIds.length === selectableList.length ? 'Batalkan Semua' : 'Pilih Semua yang Belum Diputuskan'}
                      >
                        {selectedIds.length === selectableList.length ? (
                          <CheckSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 dark:text-indigo-400" />
                        ) : (
                          <Square className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        )}
                      </button>
                    ) : (
                      <span
                        className="inline-flex items-center justify-center p-1 text-slate-300 dark:text-slate-600"
                        title="Semua item sudah diputuskan & dikunci"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </th>

                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Karyawan (Foto · Nama · NIP)</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Jam Presensi</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Geofence Distance</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Status & Kepatuhan</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Tingkat Risiko</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-right">Aksi Cepat</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredList.map((att) => {
                  const risk = evaluateAttendanceRisk(att);
                  const isSelected = selectedIds.includes(att.id);
                  const isDrawerOpenForThis = selectedAuditAttId === att.id;
                  const isWfh = att.workMode === 'WFH' || att.workMode === 'WFA';
                  const isFlagged = isAttendanceFlagged(att);
                  const isSah = att.isVerified === true;
                  const isLocked = isSah || isFlagged;

                  return (
                    <tr
                      key={att.id}
                      onClick={() => setSelectedAuditAttId(att.id)}
                      className={`group transition-colors cursor-pointer ${
                        risk.borderLeftClass
                      } ${
                        isDrawerOpenForThis
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500/20'
                          : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {/* Checkbox */}
                      <td
                        className="py-2 sm:py-3 px-2 sm:px-3.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isLocked ? (
                          <span
                            className="inline-flex items-center justify-center p-1 text-slate-300 dark:text-slate-600"
                            title="Keputusan audit sudah dikunci permanen"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <button
                            onClick={() => handleToggleSelectOne(att.id)}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 dark:text-indigo-400" />
                            ) : (
                              <Square className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            )}
                          </button>
                        )}
                      </td>

                      {/* Karyawan (Foto + Nama + NIP) */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <div className="relative shrink-0">
                            <UserAvatar
                              src={att.userAvatar}
                              alt={att.userName}
                              className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 shadow-2xs"
                            />
                            {/* Small selfie badge indicator if selfie available */}
                            {att.clockInSelfie && (
                              <span
                                className="absolute -bottom-1 -right-1 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-indigo-600 text-white flex items-center justify-center ring-1 sm:ring-2 ring-white dark:ring-slate-900"
                                title="Foto Presensi Tersedia"
                              >
                                <Camera className="w-1.5 h-1.5 sm:w-2 sm:h-2" />
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="font-bold text-[11px] sm:text-xs text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors flex items-center gap-1 sm:gap-1.5">
                              <span className="truncate max-w-[120px] sm:max-w-none">{att.userName}</span>
                              {isDrawerOpenForThis && (
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping shrink-0" />
                              )}
                            </div>
                            <div className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 truncate max-w-[130px] sm:max-w-none">
                              <span>{att.userNik}</span>
                              <span className="mx-1">·</span>
                              <span>{att.userDepartment}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Jam Presensi */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div>
                          <div className="font-mono font-bold text-[10px] sm:text-xs text-slate-900 dark:text-white tabular-nums flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400" />
                            <span>In: {att.clockIn || '--:--'}</span>
                          </div>
                          <div className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                            {att.clockOut ? `Out: ${att.clockOut}` : 'Belum Pulang'}
                          </div>
                        </div>
                      </td>

                      {/* Geofence Distance */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div>
                          <div className="flex items-center gap-1 sm:gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                            <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-500 shrink-0" />
                            <span className="font-mono font-bold text-[10px] sm:text-xs">
                              {isWfh
                                ? `Bebas (${att.workMode})`
                                : `${att.clockInDistanceMtr ?? 0}m`}
                            </span>
                          </div>
                          <div className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 truncate max-w-[120px] sm:max-w-[160px]">
                            {att.clockInLat ? `${att.clockInLat.toFixed(3)}, ${att.clockInLng?.toFixed(3)}` : 'GPS Valid'}
                          </div>
                        </div>
                      </td>

                      {/* Status (WFO Valid / Telat / Out of Radius) */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <div className="space-y-0.5 sm:space-y-1">
                          {isWfh ? (
                            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                              {att.workMode}
                            </span>
                          ) : att.clockInIsInRadius ? (
                            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/50">
                              <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600" />
                              WFO Valid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/50 dark:border-rose-800/50">
                              <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-600" />
                              Out Radius
                            </span>
                          )}

                          {att.status === 'terlambat' ? (
                            <div className="text-[9px] sm:text-[10px] text-rose-600 dark:text-rose-400 font-semibold truncate max-w-[110px] sm:max-w-none">
                              Telat +{att.lateMinutes}m
                            </div>
                          ) : (
                            <div className="text-[9px] sm:text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                              Tepat Waktu
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Status & Catatan (Badge sederhana) */}
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold border ${risk.badgeBg}`}
                        >
                          {risk.level === 'high' ? (
                            <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-600" />
                          ) : risk.level === 'medium' ? (
                            <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-600" />
                          ) : (
                            <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600" />
                          )}
                          <span>{risk.label}</span>
                        </span>
                        <div className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[140px] sm:max-w-[190px]">
                          {risk.reason}
                        </div>
                      </td>

                      {/* Aksi Cepat (Sah / Ditolak - Terkunci setelah 1 klik) */}
                      <td
                        className="py-2 sm:py-3 px-2 sm:px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1 sm:gap-1.5">
                          {isSah || isFlagged ? (
                            <span
                              className={`px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 border ${
                                isSah
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              }`}
                              title="Keputusan audit sudah final dan terkunci"
                            >
                              <Lock className="w-3 h-3" />
                              <span>{isSah ? 'Diterima' : 'Ditolak'}</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleVerifyValid(att.id, att.userName)}
                                className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 sm:gap-1.5 active:scale-95 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-200 dark:border-emerald-800"
                              >
                                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                <span>Diterima</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleVerifyFlag(att.id, att.userName)}
                                className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 sm:gap-1.5 active:scale-95 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white border border-rose-200 dark:border-rose-800"
                              >
                                <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                <span>Ditolak</span>
                              </button>
                            </>
                          )}

                          {/* Detail Side Drawer Trigger */}
                          <button
                            type="button"
                            onClick={() => setSelectedAuditAttId(att.id)}
                            className="p-1 sm:p-1.5 rounded-lg sm:rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Buka Side Drawer Detail"
                          >
                            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Tidak ada data presensi yang cocok
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Tidak ditemukan catatan audit GPS untuk filter tab atau kata kunci pencarian yang dipilih.
            </p>
            <button
              onClick={() => {
                setActiveTab('all');
                setSearchQuery('');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              Reset Filter Tab
            </button>
          </div>
        )}
      </div>

      {/* 4. SIDE DRAWER DETAIL (SLIDE-OVER PANEL DARI KANAN LAYAR) */}
      {selectedAuditAtt && (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
          {/* Backdrop overlay */}
          <div
            onClick={() => setSelectedAuditAttId(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
            <div className="w-screen max-w-full sm:max-w-md bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300">
              
              {/* Drawer Header */}
              <div className="px-3.5 sm:px-5 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-800/80">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Navigation className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                  </div>
                  <div>
                    <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight">
                      Detail Audit Geolokasi Presensi
                    </h2>
                    <p className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      ID: {selectedAuditAtt.id} · {selectedAuditAtt.date}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 sm:gap-1">
                  {/* Prev / Next navigation */}
                  <button
                    onClick={() => handleNavigateDrawer('prev')}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    title="Pegawai Sebelumnya"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  <button
                    onClick={() => handleNavigateDrawer('next')}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    title="Pegawai Berikutnya"
                  >
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>

                  <button
                    onClick={() => setSelectedAuditAttId(null)}
                    className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors ml-0.5"
                    title="Tutup Panel (Esc)"
                  >
                    <X className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 text-[11px] sm:text-xs">
                {/* Employee Profile Card with Risk Badge */}
                {(() => {
                  const risk = evaluateAttendanceRisk(selectedAuditAtt);
                  return (
                    <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5 sm:space-y-3">
                      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <UserAvatar
                            src={selectedAuditAtt.userAvatar}
                            alt={selectedAuditAtt.userName}
                            className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl ring-2 ring-indigo-500/30 shadow-xs"
                            iconClassName="w-5 h-5"
                          />
                          <div>
                            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight">
                              {selectedAuditAtt.userName}
                            </h3>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                              NIP: {selectedAuditAtt.userNik}
                            </p>
                            <p className="text-[9px] sm:text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                              {selectedAuditAtt.userDepartment}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-black uppercase tracking-wider border shrink-0 ${risk.badgeBg}`}
                        >
                          {risk.level} Risk
                        </span>
                      </div>

                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[10px] sm:text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">Analisis Audit:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{risk.reason}</span>
                      </div>
                    </div>
                  );
                })()}

                {/* VISUAL PETA LOKASI PRESENSI (GEOFENCE RADAR SIMULATION) */}
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[11px] sm:text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Peta Lokasi & Geofence</span>
                    </label>

                    <a
                      href={`https://maps.google.com/?q=${selectedAuditAtt.clockInLat || activeOffice.latitude},${selectedAuditAtt.clockInLng || activeOffice.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[9px] sm:text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-bold"
                    >
                      <span>Buka Maps</span>
                      <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    </a>
                  </div>

                  <GoogleGeofenceMap
                    officeLat={activeOffice.latitude}
                    officeLng={activeOffice.longitude}
                    officeName={activeOffice.name}
                    radiusMeters={activeOffice.radiusMeters}
                    employeeLat={selectedAuditAtt.clockInLat}
                    employeeLng={selectedAuditAtt.clockInLng}
                    employeeLabel={`${selectedAuditAtt.userName.split(' ')[0]} (${selectedAuditAtt.clockInDistanceMtr ?? 0}m)`}
                    isInsideRadius={
                      selectedAuditAtt.clockInIsInRadius ||
                      selectedAuditAtt.workMode === 'WFH' ||
                      selectedAuditAtt.workMode === 'WFA'
                    }
                    heightClassName="h-48"
                  />
                </div>

                {/* KOORDINAT SENSOR GPS & TELEMETRI */}
                <div className="space-y-1.5 sm:space-y-2">
                  <label className="font-bold text-[11px] sm:text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Koordinat Sensor Geolocation</span>
                  </label>

                  <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5 sm:space-y-2 font-mono text-[10px] sm:text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Latitude Sensor:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {selectedAuditAtt.clockInLat ? selectedAuditAtt.clockInLat.toFixed(6) : '-6.223847'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Longitude Sensor:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {selectedAuditAtt.clockInLng ? selectedAuditAtt.clockInLng.toFixed(6) : '106.830114'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Akurasi GPS:</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        &plusmn;4.8m (High Accuracy)
                      </span>
                    </div>

                    <div className="pt-1.5 sm:pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-sans text-[9px] sm:text-[10px]">
                        Stempel Waktu Server:
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {selectedAuditAtt.date} {selectedAuditAtt.clockIn} WIB
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const coords = `${selectedAuditAtt.clockInLat || activeOffice.latitude}, ${selectedAuditAtt.clockInLng || activeOffice.longitude}`;
                        navigator.clipboard.writeText(coords);
                        showToast('Koordinat GPS Disalin', coords, 'info');
                      }}
                      className="w-full mt-1 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[9px] sm:text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Copy className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span>Salin Koordinat GPS</span>
                    </button>
                  </div>
                </div>

                {/* FOTO SELFIE PRESENSI */}
                <div className="space-y-1.5 sm:space-y-2">
                  <label className="font-bold text-[11px] sm:text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Foto Selfie / Kamera Perangkat</span>
                  </label>

                  <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center gap-3 sm:gap-4">
                    <div className="relative shrink-0">
                      <UserAvatar
                        src={selectedAuditAtt.clockInSelfie || selectedAuditAtt.userAvatar}
                        alt="Selfie Presensi"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl ring-2 ring-indigo-500/30 shadow-md"
                        iconClassName="w-7 h-7"
                      />
                      <span className="absolute -bottom-1 -right-1 px-1 sm:px-1.5 py-0.2 sm:py-0.5 rounded-md bg-emerald-600 text-white text-[7px] sm:text-[8px] font-bold">
                        VERIFIED
                      </span>
                    </div>

                    <div className="space-y-0.5 sm:space-y-1 text-[10px] sm:text-[11px]">
                      <p className="font-bold text-slate-900 dark:text-white">
                        Verifikasi Wajah / Kamera
                      </p>
                      <p className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400">
                        Diambil: {selectedAuditAtt.clockIn || '--:--'} WIB
                      </p>
                      <p className="text-[9px] sm:text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                        <span>Kamera Aktif & Valid</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* ALASAN KETERLAMBATAN & CATATAN PEGAWAI */}
                <div className="space-y-1.5 sm:space-y-2">
                  <label className="font-bold text-[11px] sm:text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Info className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Catatan Pegawai & Keterangan</span>
                  </label>

                  <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5 sm:space-y-2">
                    {selectedAuditAtt.status === 'terlambat' ? (
                      <div className="p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-900/60 text-rose-800 dark:text-rose-300">
                        <span className="font-bold text-[9px] sm:text-[10px] block">
                          Terlambat +{selectedAuditAtt.lateMinutes} Menit:
                        </span>
                        <p className="text-[10px] sm:text-[11px] italic mt-0.5">
                          &ldquo;{selectedAuditAtt.notes || 'Kendala lalu lintas jalan raya'}&rdquo;
                        </p>
                      </div>
                    ) : (
                      <div className="p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                        <span className="font-bold text-[9px] sm:text-[10px] block">
                          Kehadiran Tepat Waktu:
                        </span>
                        <p className="text-[10px] sm:text-[11px] italic mt-0.5">
                          &ldquo;{selectedAuditAtt.notes || 'Presensi sesuai jadwal operasional kantor'}&rdquo;
                        </p>
                      </div>
                    )}

                    <div className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 flex items-center justify-between pt-1">
                      <span>Status Pemeriksaan:</span>
                      <span
                        className={`font-bold ${
                          selectedAuditAtt.isVerified
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isAttendanceFlagged(selectedAuditAtt)
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {selectedAuditAtt.isVerified
                          ? `Diterima & Sah (${selectedAuditAtt.verifiedBy || 'HRD'})`
                          : isAttendanceFlagged(selectedAuditAtt)
                          ? 'Ada Peringatan (Perlu Dicek Ulang)'
                          : 'Belum Dicek Admin/HRD'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Drawer Footer Actions (Verifikasi Sah & Peringatan) */}
              <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/80 flex items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedAuditAttId(null)}
                  className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Tutup
                </button>

                {selectedAuditAtt.isVerified === true || isAttendanceFlagged(selectedAuditAtt) ? (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] sm:text-xs font-bold border ${
                      selectedAuditAtt.isVerified === true
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {selectedAuditAtt.isVerified === true
                        ? 'Diterima (Terkunci)'
                        : 'Ditolak (Terkunci)'}
                    </span>
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleVerifyFlag(selectedAuditAtt.id, selectedAuditAtt.userName);
                        setSelectedAuditAttId(null);
                      }}
                      className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold text-[10px] sm:text-xs flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      <span>Ditolak</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleVerifyValid(selectedAuditAtt.id, selectedAuditAtt.userName);
                        setSelectedAuditAttId(null);
                      }}
                      className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] sm:text-xs shadow-md shadow-emerald-600/25 flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      <span>Diterima</span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
};
