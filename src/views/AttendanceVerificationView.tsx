import React, { useState, useMemo, useEffect } from 'react';
import {
  Laptop,
  Clock,
  CheckCircle2,
  XCircle,
  Check,
  X,
  AlertTriangle,
  MapPin,
  Navigation,
  Search,
  ChevronRight,
  ChevronLeft,
  CheckSquare,
  Square,
  Camera,
  Building2,
  ExternalLink,
  Copy,
  Info,
  Eye,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { AttendanceRecord, RemoteWorkRequest } from '../types/attendance';
import {
  evaluateAttendanceRisk,
  isAttendanceFlagged,
  AttendanceRiskInfo,
} from '../components/GpsAuditTableDrawer';
import { UserAvatar } from '../components/UserAvatar';
import { GoogleGeofenceMap } from '../components/GoogleGeofenceMap';

type UnifiedVerificationItem =
  | {
      kind: 'remote';
      uid: string;
      id: string;
      req: RemoteWorkRequest;
      linkedAtt?: AttendanceRecord;
      needReview: boolean;
      isApproved: boolean;
      isLocked: boolean;
      searchText: string;
      sortDate: string;
      sortTime: string;
    }
  | {
      kind: 'attendance';
      uid: string;
      id: string;
      att: AttendanceRecord;
      risk: AttendanceRiskInfo;
      needReview: boolean;
      isApproved: boolean;
      isLocked: boolean;
      searchText: string;
      sortDate: string;
      sortTime: string;
    };

export const AttendanceVerificationView: React.FC = () => {
  const {
    users,
    remoteWorkRequests,
    reviewRemoteWorkRequest,
    attendances,
    verifyAttendance,
    verifyMultipleAttendances,
    offices,
    todayDate,
    refreshRealtimeData,
    showToast,
  } = useAttendance();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'need_review' | 'verified'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [selectedDetailUid, setSelectedDetailUid] = useState<string | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const [previewRemoteProofId, setPreviewRemoteProofId] = useState<string | null>(null);
  const [rejectingRemoteReq, setRejectingRemoteReq] = useState<RemoteWorkRequest | null>(null);
  const [rejectRemoteReason, setRejectRemoteReason] = useState('');

  const previewRemoteProof = useMemo(
    () =>
      previewRemoteProofId
        ? remoteWorkRequests.find((r) => r.id === previewRemoteProofId) || null
        : null,
    [remoteWorkRequests, previewRemoteProofId]
  );

  const activeOffice = offices[0] || {
    name: 'Cyber 2 Tower Lantai 15',
    latitude: -6.2238472,
    longitude: 106.8301145,
    radiusMeters: 100,
  };

  // Unify today's WFH/WFA Permission Requests (hide past history) and Attendance GPS Verification items
  const unifiedItems = useMemo<UnifiedVerificationItem[]>(() => {
    const remoteItems: UnifiedVerificationItem[] = remoteWorkRequests
      .filter((req) => req.date === todayDate)
      .map((req) => {
        const linkedAtt = attendances.find(
          (a) => a.userId === req.userId && a.date === req.date
        );
        return {
          kind: 'remote',
          uid: `remote:${req.id}`,
          id: req.id,
          req,
          linkedAtt,
          needReview: req.status === 'pending',
          isApproved: req.status === 'approved',
          isLocked: req.status !== 'pending',
          searchText: `${req.userName} ${req.userNik} ${req.userDepartment} ${req.workMode} ${req.workLocation || ''} ${req.reason}`.toLowerCase(),
          sortDate: req.date || '',
          sortTime: req.requestedTime || '',
        };
      });

    const remoteKeys = new Set(remoteWorkRequests.map((r) => `${r.userId}_${r.date}`));

    const attItems: UnifiedVerificationItem[] = attendances
      .filter((att) => {
        // Kiosk QR scan (WFO hadir di kantor) tidak masuk antrean Verifikasi & Izin WFH/WFA
        const isKiosk =
          (att.notes || '').toLowerCase().includes('kiosk') ||
          (att.verifiedBy || '').toLowerCase().includes('kiosk');
        if (isKiosk) return false;
        // WFO normal di dalam radius kantor tidak perlu masuk antrean WFH/WFA
        if (att.workMode === 'WFO' && att.clockInIsInRadius) return false;
        // Hindari duplikasi jika sudah ada permohonan izin WFH/WFA di tanggal yang sama
        if (remoteKeys.has(`${att.userId}_${att.date}`)) return false;
        return true;
      })
      .map((att) => {
        const risk = evaluateAttendanceRisk(att);
        const isDecided = att.isVerified === true || isAttendanceFlagged(att);
        const needReview = !isDecided && (risk.level === 'high' || risk.level === 'medium');
        return {
          kind: 'attendance',
          uid: `att:${att.id}`,
          id: att.id,
          att,
          risk,
          needReview,
          isApproved: att.isVerified === true,
          isLocked: isDecided,
          searchText: `${att.userName} ${att.userNik} ${att.userDepartment} ${att.workMode} ${att.notes || ''} ${risk.reason}`.toLowerCase(),
          sortDate: att.date || '',
          sortTime: att.clockIn || '',
        };
      });

    return [...remoteItems, ...attItems].sort((a, b) => {
      if (a.needReview !== b.needReview) return a.needReview ? -1 : 1;
      const dateCmp = b.sortDate.localeCompare(a.sortDate);
      if (dateCmp !== 0) return dateCmp;
      return b.sortTime.localeCompare(a.sortTime);
    });
  }, [remoteWorkRequests, attendances, todayDate]);

  const { totalCount, needReviewCount, verifiedCount } = useMemo(() => {
    let review = 0;
    let verified = 0;
    unifiedItems.forEach((item) => {
      if (item.needReview) review++;
      if (item.isApproved) verified++;
    });
    return {
      totalCount: unifiedItems.length,
      needReviewCount: review,
      verifiedCount: verified,
    };
  }, [unifiedItems]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (activeTab === 'need_review' && !item.needReview) return false;
      if (activeTab === 'verified' && !item.isApproved) return false;
      if (q && !item.searchText.includes(q)) return false;
      return true;
    });
  }, [unifiedItems, activeTab, searchQuery]);

  const selectedDetailItem = useMemo(() => {
    if (!selectedDetailUid) return null;
    return unifiedItems.find((item) => item.uid === selectedDetailUid) || null;
  }, [unifiedItems, selectedDetailUid]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedDetailUid) {
        setSelectedDetailUid(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedDetailUid]);

  const handleNavigateDrawer = (direction: 'next' | 'prev') => {
    if (filteredList.length === 0) return;
    const currentIdx = selectedDetailUid
      ? filteredList.findIndex((item) => item.uid === selectedDetailUid)
      : -1;
    let newIndex = 0;
    if (currentIdx !== -1) {
      newIndex =
        direction === 'next'
          ? (currentIdx + 1) % filteredList.length
          : (currentIdx - 1 + filteredList.length) % filteredList.length;
    }
    setSelectedDetailUid(filteredList[newIndex].uid);
  };

  // Attendance quick verification actions (One-Click Permanent Audit Lock)
  const handleVerifyValid = (id: string, name: string) => {
    const current = attendances.find((a) => a.id === id);
    if (!current) return;

    if (current.isVerified === true || isAttendanceFlagged(current)) {
      showToast(
        'Keputusan Audit Terkunci',
        `Status audit ${name} sudah diputuskan (${
          current.isVerified === true ? 'Diterima' : 'Ditolak'
        }) dan tidak dapat diubah lagi.`,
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
    const current = attendances.find((a) => a.id === id);
    if (!current) return;

    if (current.isVerified === true || isAttendanceFlagged(current)) {
      showToast(
        'Keputusan Audit Terkunci',
        `Status audit ${name} sudah diputuskan (${
          current.isVerified === true ? 'Diterima' : 'Ditolak'
        }) dan tidak dapat diubah lagi.`,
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
      `${name} ditandai ditolak secara permanen dan diteruskan ke akun karyawannya.`,
      'warning'
    );
  };

  const selectableItems = useMemo(
    () => filteredList.filter((item) => !item.isLocked),
    [filteredList]
  );

  // Drop any item from selection once its audit decision becomes locked
  useEffect(() => {
    const unlockedSet = new Set(
      unifiedItems.filter((item) => !item.isLocked).map((item) => item.uid)
    );
    setSelectedUids((prev) => {
      const next = prev.filter((uid) => unlockedSet.has(uid));
      return next.length === prev.length ? prev : next;
    });
  }, [unifiedItems]);

  // Bulk selection handlers (strictly unlocked/pending items only)
  const handleToggleSelectAll = () => {
    if (selectableItems.length === 0) {
      setSelectedUids([]);
      return;
    }
    if (selectedUids.length === selectableItems.length) {
      setSelectedUids([]);
    } else {
      setSelectedUids(selectableItems.map((item) => item.uid));
    }
  };

  const handleToggleSelectOne = (uid: string) => {
    const target = unifiedItems.find((item) => item.uid === uid);
    if (!target || target.isLocked) return;
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((item) => item !== uid) : [...prev, uid]
    );
  };

  const handleBulkApprove = () => {
    if (selectedUids.length === 0) return;
    const selectedItems = unifiedItems.filter(
      (item) => selectedUids.includes(item.uid) && !item.isLocked
    );
    const attIds = selectedItems
      .filter(
        (item): item is Extract<UnifiedVerificationItem, { kind: 'attendance' }> =>
          item.kind === 'attendance'
      )
      .map((item) => item.id);
    const pendingRemotes = selectedItems.filter(
      (item): item is Extract<UnifiedVerificationItem, { kind: 'remote' }> =>
        item.kind === 'remote' && item.req.status === 'pending'
    );

    if (attIds.length > 0) {
      verifyMultipleAttendances(attIds, true, 'Absensi Diterima Massal & Sah');
    }
    pendingRemotes.forEach((item) => {
      reviewRemoteWorkRequest(
        item.id,
        'approved',
        `Disetujui Massal Admin untuk ${item.req.workMode}`
      );
    });

    setSelectedUids([]);
  };

  const handleBulkFlag = () => {
    if (selectedUids.length === 0) return;
    const selectedItems = unifiedItems.filter(
      (item) => selectedUids.includes(item.uid) && !item.isLocked
    );
    const attIds = selectedItems
      .filter(
        (item): item is Extract<UnifiedVerificationItem, { kind: 'attendance' }> =>
          item.kind === 'attendance'
      )
      .map((item) => item.id);
    const pendingRemotes = selectedItems.filter(
      (item): item is Extract<UnifiedVerificationItem, { kind: 'remote' }> =>
        item.kind === 'remote' && item.req.status === 'pending'
    );

    if (attIds.length > 0) {
      verifyMultipleAttendances(
        attIds,
        false,
        'Ditolak: Lokasi atau jam absen perlu dicek ulang'
      );
    }
    pendingRemotes.forEach((item) => {
      reviewRemoteWorkRequest(
        item.id,
        'rejected',
        `Ditolak Massal Admin untuk ${item.req.workMode}`
      );
    });
    if (attIds.length === 0 && pendingRemotes.length === 0) {
      showToast(
        'Semua Item Sudah Terkunci',
        'Item yang dipilih sudah memiliki keputusan audit permanen.',
        'info'
      );
    }
    setSelectedUids([]);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Unified Header + Filter Bar: Permohonan Izin WFH / WFA Karyawan & Audit Presensi */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 sm:p-6 space-y-4 transition-colors duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] sm:text-[11px] font-bold border border-indigo-200/60 dark:border-indigo-800/60">
                <Laptop className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Izin WFH / WFA &amp; Audit Geolokasi Presensi</span>
              </span>
              {needReviewCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] sm:text-[11px] font-bold font-mono tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                  <span>{needReviewCount} Cek</span>
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Permohonan Izin WFH / WFA Karyawan
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Periksa permohonan izin WFH/WFA beserta foto bukti ber-timestamp, kepatuhan radius GPS, dan Detail Audit Geolokasi Presensi dalam satu tampilan terpadu.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
              title="Muat ulang permohonan izin WFH/WFA & audit presensi"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <div className="text-left sm:text-right">
              <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                {totalCount} Total Entri
              </span>
              <p className="text-[10px] text-slate-400">Klik baris untuk Detail Audit</p>
            </div>
          </div>
        </div>

        {/* Filter Tabs (Semua, Perlu Cek, Disetujui / Sah) + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 md:pb-0 text-[11px] sm:text-xs no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                activeTab === 'all'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>Semua</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-mono tabular-nums ${
                  activeTab === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {totalCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('need_review')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                activeTab === 'need_review'
                  ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <AlertTriangle
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeTab === 'need_review' ? 'text-white' : 'text-amber-500'
                }`}
              />
              <span>Cek</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-mono font-black tabular-nums ${
                  activeTab === 'need_review'
                    ? 'bg-white/25 text-white'
                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
                }`}
              >
                {needReviewCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('verified')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                activeTab === 'verified'
                  ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeTab === 'verified' ? 'text-white' : 'text-emerald-500'
                }`}
              />
              <span>Diterima</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-mono font-black tabular-nums ${
                  activeTab === 'verified'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {verifiedCount}
              </span>
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama, NIK, divisi, atau alasan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 sm:pl-9 pr-8 py-1.5 text-[11px] sm:text-xs rounded-lg sm:rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedUids.length > 0 && (
          <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 flex flex-wrap items-center justify-between gap-2 animate-in fade-in duration-150">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-bold text-indigo-950 dark:text-indigo-200">
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] sm:text-[11px] font-mono tabular-nums">
                {selectedUids.length} Dipilih
              </span>
              <span className="hidden sm:inline">Aksi verifikasi massal:</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleBulkApprove}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] sm:text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Diterima ({selectedUids.length})</span>
              </button>

              <button
                type="button"
                onClick={handleBulkFlag}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] sm:text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Ditolak</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedUids([])}
                className="px-2 py-1 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {/* Unified Table: WFH/WFA Requests & GPS Presensi Checks */}
        {filteredList.length > 0 ? (
          <div className="overflow-x-auto rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[9px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 sm:py-3 px-2 sm:px-3.5 w-8 sm:w-10 text-center">
                    {selectableItems.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleToggleSelectAll}
                        className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title={
                          selectedUids.length === selectableItems.length
                            ? 'Batalkan Semua'
                            : 'Pilih Semua yang Belum Diputuskan'
                        }
                      >
                        {selectedUids.length === selectableItems.length ? (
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
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Pegawai &amp; Divisi</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Mode &amp; Waktu</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Foto Bukti &amp; Geolokasi</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-right">Diterima / Ditolak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredList.map((item) => {
                  const isSelected = selectedUids.includes(item.uid);
                  const isDrawerOpenForThis = selectedDetailUid === item.uid;

                  if (item.kind === 'remote') {
                    const { req } = item;
                    return (
                      <tr
                        key={item.uid}
                        onClick={() => setSelectedDetailUid(item.uid)}
                        className={`group transition-colors cursor-pointer ${
                          req.status === 'pending'
                            ? 'border-l-4 border-l-amber-500'
                            : req.status === 'approved'
                            ? 'border-l-4 border-l-emerald-500'
                            : 'border-l-4 border-l-rose-500'
                        } ${
                          isDrawerOpenForThis
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500/20'
                            : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td
                          className="py-2.5 px-2 sm:px-3.5 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.isLocked ? (
                            <span
                              className="inline-flex items-center justify-center p-1 text-slate-300 dark:text-slate-600"
                              title="Keputusan audit sudah dikunci permanen"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleSelectOne(item.uid)}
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

                        <td className="py-2.5 px-2.5 sm:px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="relative shrink-0">
                              <UserAvatar
                                src={users.find((u) => u.id === req.userId)?.avatar || req.userAvatar}
                                alt={req.userName}
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700"
                              />
                              {req.proofPhoto && (
                                <span
                                  className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-indigo-600 text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900"
                                  title="Foto Bukti Timestamp Tersedia"
                                >
                                  <Camera className="w-2 h-2" />
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-tight truncate max-w-[140px] sm:max-w-none">
                                {req.userName}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-[150px] sm:max-w-none mt-0.5">
                                {req.userNik} · {req.userDepartment}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-2.5 sm:px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              req.workMode === 'WFH'
                                ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                                : 'bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300'
                            }`}
                          >
                            Izin {req.workMode}
                          </span>
                          <div className="text-[10px] font-mono tabular-nums text-slate-700 dark:text-slate-300 font-bold mt-1">
                            Pukul {req.requestedTime} WIB
                          </div>
                        </td>

                        <td
                          className="py-2.5 px-2.5 sm:px-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {req.proofPhoto ? (
                              <button
                                type="button"
                                onClick={() => setPreviewRemoteProofId(req.id)}
                                className="inline-flex items-center gap-2 p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-indigo-500 transition-colors cursor-pointer"
                                title="Klik untuk memperbesar foto bukti"
                              >
                                <img
                                  src={req.proofPhoto}
                                  alt={`Bukti ${req.userName}`}
                                  className="w-8 h-8 rounded-lg object-cover"
                                />
                                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 pr-1.5">
                                  Foto Bukti
                                </span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400">Tidak ada foto</span>
                            )}

                            {req.status === 'pending' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>Cek</span>
                              </span>
                            ) : req.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Diterima</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                                <XCircle className="w-3 h-3 text-rose-600" />
                                <span>Ditolak</span>
                              </span>
                            )}
                          </div>

                          {req.workLocation && (
                            <p className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 mt-1 flex items-center gap-1 truncate max-w-[220px]">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{req.workLocation}</span>
                            </p>
                          )}
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1 max-w-[220px]">
                            &ldquo;{req.reason}&rdquo;
                          </p>
                        </td>

                        <td
                          className="py-2.5 px-2.5 sm:px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            {req.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    reviewRemoteWorkRequest(
                                      req.id,
                                      'approved',
                                      `Diterima Admin untuk ${req.workMode}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-2xs transition-colors cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Diterima</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingRemoteReq(req);
                                    setRejectRemoteReason('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold transition-colors cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                  <span>Ditolak</span>
                                </button>
                              </>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border ${
                                  req.status === 'approved'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                }`}
                                title="Keputusan audit sudah dikunci permanen"
                              >
                                <Lock className="w-3 h-3" />
                                <span>{req.status === 'approved' ? 'Diterima' : 'Ditolak'}</span>
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedDetailUid(item.uid)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Buka Detail Audit Geolokasi Presensi"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  // Attendance GPS audit row
                  const { att, risk } = item;
                  const isWfh = att.workMode === 'WFH' || att.workMode === 'WFA';
                  const isFlagged = isAttendanceFlagged(att);
                  const isSah = att.isVerified === true;

                  return (
                    <tr
                      key={item.uid}
                      onClick={() => setSelectedDetailUid(item.uid)}
                      className={`group transition-colors cursor-pointer ${risk.borderLeftClass} ${
                        isDrawerOpenForThis
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500/20'
                          : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td
                        className="py-2.5 px-2 sm:px-3.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.isLocked ? (
                          <span
                            className="inline-flex items-center justify-center p-1 text-slate-300 dark:text-slate-600"
                            title="Keputusan audit sudah dikunci permanen"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleSelectOne(item.uid)}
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

                      <td className="py-2.5 px-2.5 sm:px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="relative shrink-0">
                            <UserAvatar
                              src={users.find((u) => u.id === att.userId)?.avatar || att.userAvatar}
                              alt={att.userName}
                              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700"
                            />
                            {att.clockInSelfie && (
                              <span
                                className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-indigo-600 text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900"
                                title="Foto Presensi Tersedia"
                              >
                                <Camera className="w-2 h-2" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-tight truncate max-w-[140px] sm:max-w-none">
                              {att.userName}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-[150px] sm:max-w-none mt-0.5">
                              {att.userNik} · {att.userDepartment}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 sm:px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            isWfh
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                              : att.clockInIsInRadius
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {att.workMode} {att.status === 'terlambat' ? `· Telat +${att.lateMinutes}m` : ''}
                        </span>
                        <div className="text-[10px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 mt-1 flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5 text-slate-400" />
                          <span>In: {att.clockIn || '--:--'}</span>
                        </div>
                        <div className="text-[9px] font-mono tabular-nums text-slate-400">
                          {att.clockOut ? `Out: ${att.clockOut}` : att.date}
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 sm:px-4">
                        <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                          <MapPin className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="font-mono font-bold tabular-nums text-[10px] sm:text-xs">
                            {isWfh
                              ? `Bebas (${att.workMode})`
                              : `${att.clockInDistanceMtr ?? 0}m dari kantor`}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              isSah
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
                                : isFlagged
                                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800'
                                : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800'
                            }`}
                          >
                            {isSah ? 'Diterima' : isFlagged ? 'Ditolak' : 'Cek'}
                          </span>
                        </div>
                        <div className="text-[9px] sm:text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {att.clockInLat
                            ? `${att.clockInLat.toFixed(4)}, ${att.clockInLng?.toFixed(4)}`
                            : 'GPS Terverifikasi'}
                        </div>
                      </td>

                      <td
                        className="py-2.5 px-2.5 sm:px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {isSah || isFlagged ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border ${
                                isSah
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              }`}
                              title="Keputusan audit sudah dikunci permanen"
                            >
                              <Lock className="w-3 h-3" />
                              <span>{isSah ? 'Diterima' : 'Ditolak'}</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleVerifyValid(att.id, att.userName)}
                                className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-200 dark:border-emerald-800"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Diterima</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleVerifyFlag(att.id, att.userName)}
                                className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white border border-rose-200 dark:border-rose-800"
                              >
                                <XCircle className="w-3 h-3" />
                                <span>Ditolak</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedDetailUid(item.uid)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Buka Detail Audit Geolokasi Presensi"
                          >
                            <Eye className="w-4 h-4" />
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
          <div className="py-10 px-4 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
              <Search className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {activeTab === 'need_review'
                ? 'Tidak ada permohonan izin WFH/WFA atau audit presensi yang perlu dicek.'
                : 'Belum ada permohonan izin WFH/WFA atau catatan audit presensi.'}
            </p>
            {(activeTab !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('all');
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
          </div>
        )}
      </div>

      {/* SLIDE-OVER DRAWER: DETAIL AUDIT GEOLOKASI PRESENSI (Merged WFH/WFA + GPS Audit) */}
      {selectedDetailItem && (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
          <div
            onClick={() => setSelectedDetailUid(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
            <div className="w-screen max-w-full sm:max-w-md bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300">
              {/* Drawer Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight">
                      Detail Audit Geolokasi Presensi
                    </h2>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      {selectedDetailItem.kind === 'remote'
                        ? `Izin ${selectedDetailItem.req.workMode} · Pukul ${selectedDetailItem.req.requestedTime} WIB`
                        : `ID: ${selectedDetailItem.att.id} · ${selectedDetailItem.att.date}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleNavigateDrawer('prev')}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    title="Sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigateDrawer('next')}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    title="Berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDetailUid(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer ml-0.5"
                    title="Tutup Panel (Esc)"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Body */}
              {selectedDetailItem.kind === 'attendance' ? (
                (() => {
                  const att = selectedDetailItem.att;
                  const risk = selectedDetailItem.risk;
                  const dist = att.clockInDistanceMtr ?? 0;
                  const isInside =
                    att.clockInIsInRadius || att.workMode === 'WFH' || att.workMode === 'WFA';
                  const lat = att.clockInLat ?? activeOffice.latitude;
                  const lng = att.clockInLng ?? activeOffice.longitude;

                  return (
                    <>
                      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
                        {/* Employee Profile + Risk */}
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <UserAvatar
                                src={att.userAvatar}
                                alt={att.userName}
                                className="w-11 h-11 rounded-xl ring-2 ring-indigo-500/30"
                                iconClassName="w-5 h-5"
                              />
                              <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                                  {att.userName}
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                  NIK: {att.userNik}
                                </p>
                                <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                                  {att.userDepartment}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border shrink-0 ${risk.badgeBg}`}
                            >
                              {risk.level} Risk
                            </span>
                          </div>
                          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">Analisis Audit:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {risk.reason}
                            </span>
                          </div>
                        </div>

                        {/* Peta Lokasi & Geofence */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                              <span>Peta Lokasi &amp; Geofence</span>
                            </label>
                            <a
                              href={`https://maps.google.com/?q=${lat},${lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-bold"
                            >
                              <span>Buka Maps</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>

                          <GoogleGeofenceMap
                            officeLat={activeOffice.latitude}
                            officeLng={activeOffice.longitude}
                            officeName={activeOffice.name}
                            radiusMeters={activeOffice.radiusMeters}
                            employeeLat={att.clockInLat}
                            employeeLng={att.clockInLng}
                            employeeLabel={`${att.userName.split(' ')[0]} (${dist}m)`}
                            isInsideRadius={isInside}
                            heightClassName="h-52"
                          />
                        </div>

                        {/* Koordinat Sensor Geolocation */}
                        <div className="space-y-2">
                          <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Navigation className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>Koordinat Sensor Geolocation</span>
                          </label>
                          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5 font-mono text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400">Latitude:</span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {lat.toFixed(6)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400">Longitude:</span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {lng.toFixed(6)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                              <span className="text-slate-500 dark:text-slate-400 font-sans text-[10px]">
                                Waktu Tercatat:
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {att.date} {att.clockIn} WIB
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const coords = `${lat}, ${lng}`;
                                navigator.clipboard.writeText(coords);
                                showToast('Koordinat GPS Disalin', coords, 'info');
                              }}
                              className="w-full mt-1 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Salin Koordinat GPS</span>
                            </button>
                          </div>
                        </div>

                        {/* Selfie / Foto Bukti */}
                        <div className="space-y-2">
                          <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>Foto Bukti / Selfie Presensi</span>
                          </label>
                          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center gap-3.5">
                            <UserAvatar
                              src={att.clockInSelfie || att.userAvatar}
                              alt="Selfie Presensi"
                              className="w-16 h-16 rounded-xl ring-2 ring-indigo-500/30 shrink-0"
                              iconClassName="w-7 h-7"
                            />
                            <div className="space-y-1 text-[11px]">
                              <p className="font-bold text-slate-900 dark:text-white">
                                Mode Presensi: {att.workMode}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                Clock-In: {att.clockIn || '--:--'} WIB
                                {att.clockOut ? ` · Out: ${att.clockOut} WIB` : ''}
                              </p>
                              <p className="text-[10px] text-slate-600 dark:text-slate-300">
                                {att.notes || 'Presensi tercatat di sistem'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Drawer Footer for Attendance */}
                      <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailUid(null)}
                          className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Tutup
                        </button>
                        {att.isVerified === true || isAttendanceFlagged(att) ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                              att.isVerified === true
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {att.isVerified === true ? 'Diterima (Terkunci)' : 'Ditolak (Terkunci)'}
                            </span>
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                handleVerifyFlag(att.id, att.userName);
                                setSelectedDetailUid(null);
                              }}
                              className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Ditolak</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleVerifyValid(att.id, att.userName);
                                setSelectedDetailUid(null);
                              }}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Diterima</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()
              ) : (
                (() => {
                  const { req, linkedAtt } = selectedDetailItem;
                  const lat = linkedAtt?.clockInLat ?? activeOffice.latitude;
                  const lng = linkedAtt?.clockInLng ?? activeOffice.longitude;

                  return (
                    <>
                      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
                        {/* Employee Profile Card */}
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <UserAvatar
                                src={users.find((u) => u.id === req.userId)?.avatar || req.userAvatar}
                                alt={req.userName}
                                className="w-11 h-11 rounded-xl ring-2 ring-indigo-500/30"
                                iconClassName="w-5 h-5"
                              />
                              <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                                  {req.userName}
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                  NIK: {req.userNik}
                                </p>
                                <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                                  {req.userDepartment}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border shrink-0 ${
                                req.status === 'pending'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800'
                                  : req.status === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800'
                              }`}
                            >
                              {req.status === 'pending'
                                ? 'Cek'
                                : req.status === 'approved'
                                ? 'Diterima'
                                : 'Ditolak'}
                            </span>
                          </div>

                          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">Permohonan:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {req.workMode} · Pukul {req.requestedTime} WIB
                            </span>
                          </div>
                        </div>

                        {/* Foto Bukti Ber-Timestamp */}
                        <div className="space-y-2">
                          <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>Foto Bukti Ber-Timestamp ({req.workMode})</span>
                          </label>
                          {req.proofPhoto ? (
                            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                              <img
                                src={req.proofPhoto}
                                alt={`Bukti ${req.userName}`}
                                className="max-h-60 w-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-200 dark:border-slate-700 text-center text-slate-400">
                              Tidak ada foto bukti terlampir
                            </div>
                          )}
                        </div>

                        {/* Lokasi & Geofence Context */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                              <span>Status Geolokasi &amp; Area Kerja</span>
                            </label>
                            {linkedAtt?.clockInLat && (
                              <a
                                href={`https://maps.google.com/?q=${lat},${lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-bold"
                              >
                                <span>Buka Maps</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5 font-mono text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400 font-sans">Mode Kerja:</span>
                              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                {req.workMode === 'WFH' ? 'Work From Home (WFH)' : 'Work From Anywhere (WFA)'}
                              </span>
                            </div>
                            {req.workLocation && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-slate-400 font-sans shrink-0">Tempat / Lokasi:</span>
                                <span className="font-bold text-slate-900 dark:text-white font-sans text-right">
                                  {req.workLocation}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400 font-sans">Jam Pengajuan:</span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                Pukul {req.requestedTime} WIB
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400 font-sans">Toleransi Geofence:</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                Pengecualian Izin {req.workMode}
                              </span>
                            </div>
                          </div>

                          <GoogleGeofenceMap
                            officeLat={activeOffice.latitude}
                            officeLng={activeOffice.longitude}
                            officeName={activeOffice.name}
                            radiusMeters={activeOffice.radiusMeters}
                            employeeLat={linkedAtt?.clockInLat}
                            employeeLng={linkedAtt?.clockInLng}
                            employeeLabel={
                              req.workLocation
                                ? `${req.userName.split(' ')[0]} · ${req.workLocation}`
                                : `${req.userName.split(' ')[0]} (${req.workMode})`
                            }
                            isInsideRadius={true}
                            heightClassName="h-44"
                          />
                        </div>

                        {/* Alasan Karyawan */}
                        <div className="space-y-2">
                          <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Info className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>Alasan &amp; Catatan Verifikasi</span>
                          </label>
                          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
                            <p className="text-slate-700 dark:text-slate-200 italic">
                              &ldquo;{req.reason}&rdquo;
                            </p>
                            {req.reviewerNotes && (
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
                                Catatan Admin ({req.reviewedBy || 'Admin'}): {req.reviewerNotes}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Drawer Footer for Remote Work Request */}
                      <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailUid(null)}
                          className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Tutup
                        </button>
                        {req.status === 'pending' ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDetailUid(null);
                                setRejectingRemoteReq(req);
                                setRejectRemoteReason('');
                              }}
                              className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Ditolak</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                reviewRemoteWorkRequest(
                                  req.id,
                                  'approved',
                                  `Diterima Admin untuk ${req.workMode}`
                                );
                                setSelectedDetailUid(null);
                              }}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Diterima</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                              req.status === 'approved'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {req.status === 'approved' ? 'Diterima (Terkunci)' : 'Ditolak (Terkunci)'}
                            </span>
                          </span>
                        )}
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Foto Bukti WFH / WFA */}
      {previewRemoteProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 max-w-lg w-full space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Foto Bukti Izin {previewRemoteProof.workMode} — {previewRemoteProof.userName}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {previewRemoteProof.userDepartment} · Pukul {previewRemoteProof.requestedTime} WIB
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRemoteProofId(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center max-h-[55vh]">
              <img
                src={previewRemoteProof.proofPhoto}
                alt="Foto Bukti WFH/WFA"
                className="max-h-[55vh] w-auto object-contain"
              />
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              {previewRemoteProof.workLocation && (
                <p>
                  <strong>Lokasi / Tempat Kerja:</strong> {previewRemoteProof.workLocation}
                </p>
              )}
              <p>
                <strong>Alasan Karyawan:</strong> {previewRemoteProof.reason}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {previewRemoteProof.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewRemoteProof;
                      setPreviewRemoteProofId(null);
                      setRejectingRemoteReq(target);
                      setRejectRemoteReason('');
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold cursor-pointer"
                  >
                    Ditolak
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reviewRemoteWorkRequest(
                        previewRemoteProof.id,
                        'approved',
                        `Disetujui Admin untuk ${previewRemoteProof.workMode}`
                      );
                      setPreviewRemoteProofId(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    Diterima
                  </button>
                </>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
                    previewRemoteProof.status === 'approved'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {previewRemoteProof.status === 'approved'
                      ? 'Diterima (Terkunci)'
                      : 'Ditolak (Terkunci)'}
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setPreviewRemoteProofId(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Alasan Penolakan Izin WFH / WFA */}
      {rejectingRemoteReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tolak Permohonan Izin {rejectingRemoteReq.workMode}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pemohon: {rejectingRemoteReq.userName} ({rejectingRemoteReq.userDepartment})
              </p>
            </div>

            <textarea
              rows={3}
              value={rejectRemoteReason}
              onChange={(e) => setRejectRemoteReason(e.target.value)}
              placeholder="Berikan alasan penolakan (misal: Foto bukti kurang jelas atau wajib hadir di kantor)..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-rose-500/20 focus:outline-hidden"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectingRemoteReq(null);
                  setRejectRemoteReason('');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  reviewRemoteWorkRequest(
                    rejectingRemoteReq.id,
                    'rejected',
                    rejectRemoteReason || 'Ditolak oleh Admin'
                  );
                  setRejectingRemoteReq(null);
                  setRejectRemoteReason('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-colors cursor-pointer"
              >
                Konfirmasi Tolak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
