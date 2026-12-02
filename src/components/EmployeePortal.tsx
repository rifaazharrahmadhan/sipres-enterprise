import React, { useState, useEffect } from 'react';
import QRCode from 'react-qr-code';
import {
  CheckCircle2,
  Clock,
  UserCheck,
  ShieldCheck,
  FileText,
  Plus,
  HeartPulse,
  X,
  AlertTriangle,
  Camera,
  Upload,
  Trash2,
  Laptop,
  Lock,
  Info,
  XCircle,
  Edit3,
  UserCog,
  MapPin,
  RefreshCw,
  LogOut,
  Timer,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Send,
  MessageSquare,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAttendance } from '../context/AttendanceContext';
import { Tooltip } from './Tooltip';
import { HelpdeskTicket, LeaveRequest, RemoteWorkMode } from '../types/attendance';
import { DigitalPermitFormModal } from './DigitalPermitFormModal';
import { PDFViewerModal } from './PDFViewerModal';
import { isAttendanceFlagged } from './GpsAuditTableDrawer';
import { UserAvatar } from './UserAvatar';
import { processProofPhotoFile } from '../utils/imageUtils';
import { getLocalDateKey, resolveEffectiveBarcodeCycle } from '../utils/barcodeUtils';
import { getElapsedMinutesSinceClockIn } from '../utils/attendanceStatusUtils';

export const EmployeePortal: React.FC = () => {
  const {
    currentUser,
    users,
    todayAttendance,
    todayDate,
    shifts,
    holidays,
    clockIn,
    confirmEmployeeClockOut,
    toggleOvertime,
    attendances,
    leaveRequests,
    remoteWorkRequests,
    submitRemoteWorkRequest,
    helpdeskTickets,
    createHelpdeskTicket,
    replyHelpdeskTicket,
    notifications,
    markNotificationAsRead,
    barcodeCycleToken,
    barcodeCycleUpdatedAt,
    barcodeResetTime,
    updateUser,
    refreshRealtimeData,
    showToast,
  } = useAttendance();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshPortal = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // Digital Live Clock
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  // Digital Permit (Surat Izin, Sakit, Cuti) Modal States
  const [isDigitalPermitModalOpen, setIsDigitalPermitModalOpen] = useState(false);
  const [selectedPDFReq, setSelectedPDFReq] = useState<LeaveRequest | null>(null);

  // WFH / WFA Permission Request Modal States
  const [isRemoteModalOpen, setIsRemoteModalOpen] = useState(false);
  const [rwMode, setRwMode] = useState<RemoteWorkMode>('WFH');
  const [rwName, setRwName] = useState(currentUser.name);
  const [rwDepartment, setRwDepartment] = useState(currentUser.department);
  const [rwTime, setRwTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [rwReason, setRwReason] = useState('');
  const [rwLocation, setRwLocation] = useState('');
  const [rwProofPhoto, setRwProofPhoto] = useState('');
  const [isProcessingProof, setIsProcessingProof] = useState(false);
  const [rwError, setRwError] = useState('');

  // Employee Calendar States (Side-by-side bottom left)
  const initialCalNow = new Date();
  const [calMonth, setCalMonth] = useState<number>(initialCalNow.getMonth());
  const [calYear, setCalYear] = useState<number>(initialCalNow.getFullYear());
  const [calSelectedDay, setCalSelectedDay] = useState<number>(initialCalNow.getDate());

  // Employee Pengaduan / Helpdesk States (Side-by-side bottom right -> syncs to Admin Pusat Bantuan HRD)
  const [complaintTab, setComplaintTab] = useState<'form' | 'history'>('form');
  const [complaintCategory, setComplaintCategory] =
    useState<HelpdeskTicket['category']>('Koreksi Absensi');
  const [complaintPriority, setComplaintPriority] =
    useState<HelpdeskTicket['priority']>('medium');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintMessage, setComplaintMessage] = useState('');
  const [activeComplaintId, setActiveComplaintId] = useState<string>('');
  const [complaintReplyText, setComplaintReplyText] = useState('');

  // Employee Self-Edit Profile Modal States
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profName, setProfName] = useState(currentUser.name);
  const [profEmail, setProfEmail] = useState(currentUser.email || '');
  const [profPhone, setProfPhone] = useState(currentUser.phone || '');
  const [profDepartment, setProfDepartment] = useState(currentUser.department || '');
  const [profPosition, setProfPosition] = useState(currentUser.position || '');
  const [profShiftId, setProfShiftId] = useState(currentUser.shiftId || shifts[0]?.id || 'shift-01');
  const [profAvatar, setProfAvatar] = useState(currentUser.avatar || '');
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const [profError, setProfError] = useState('');

  const handleOpenEditProfile = () => {
    setProfName(currentUser.name || '');
    setProfEmail(currentUser.email || '');
    setProfPhone(currentUser.phone || '');
    setProfDepartment(currentUser.department || '');
    setProfPosition(currentUser.position || '');
    setProfShiftId(currentUser.shiftId || shifts[0]?.id || 'shift-01');
    setProfAvatar(currentUser.avatar || '');
    setProfError('');
    setIsEditProfileOpen(true);
  };

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfError('');
    setIsProcessingAvatar(true);
    try {
      const compressed = await processProofPhotoFile(file);
      setProfAvatar(compressed);
    } catch (err: any) {
      setProfError(err?.message || 'Gagal memproses foto profil.');
    } finally {
      setIsProcessingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfError('');

    const cleanName = profName.trim();
    const cleanEmail = profEmail.trim();
    const cleanPhone = profPhone.trim();
    const cleanDept = profDepartment.trim();
    const cleanPos = profPosition.trim();

    if (!cleanName || !cleanDept || !cleanPos) {
      setProfError('Nama lengkap, divisi/departemen, dan jabatan wajib diisi.');
      return;
    }

    const res = updateUser(currentUser.id, {
      name: cleanName,
      email: cleanEmail || currentUser.email,
      phone: cleanPhone || currentUser.phone,
      department: cleanDept,
      position: cleanPos,
      shiftId: profShiftId,
      avatar: profAvatar,
    });

    if (!res.success) {
      setProfError(res.message || 'Gagal menyimpan perubahan profil.');
      return;
    }

    showToast(
      'Profil Berhasil Diperbarui',
      'Data profil Anda telah disimpan dan otomatis diperbarui di dashboard Admin & HRD.',
      'success'
    );
    setIsEditProfileOpen(false);
  };

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setNowDate(now);
      setCurrentTime(now.toLocaleTimeString('id-ID', { hour12: false }));
      setCurrentDate(
        now.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const userShift = shifts.find((s) => s.id === currentUser.shiftId) || shifts[0];

  // Auto-clear Employee Dashboard daily view once assigned shift ends
  const isShiftEnded = React.useMemo(() => {
    const parseMinutes = (hhmm?: string): number | null => {
      if (!hhmm) return null;
      const parts = hhmm.split(':').map(Number);
      if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
      return parts[0] * 60 + parts[1];
    };
    const startMin = parseMinutes(userShift?.startTime);
    const endMin = parseMinutes(userShift?.endTime);
    if (startMin === null || endMin === null) return false;
    const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
    if (startMin < endMin) {
      return nowMin >= endMin;
    }
    // Overnight shift (e.g. 22:00 - 06:00)
    return nowMin >= endMin && nowMin < startMin;
  }, [userShift?.startTime, userShift?.endTime, nowDate]);

  // Dynamic QR Code Generator (Auto-rotates at barcodeResetTime, default 05:30 WIB)
  const effectiveCycle = resolveEffectiveBarcodeCycle({
    now: nowDate,
    storedToken: barcodeCycleToken,
    storedUpdatedAt: barcodeCycleUpdatedAt,
    resetTime: barcodeResetTime,
  });

  const todayDateKey = getLocalDateKey(nowDate);
  const cleanEmpNik = (currentUser.nik || currentUser.id).replace(/\s+/g, '');
  const dynamicQrValue = `${cleanEmpNik}-${todayDateKey}-${effectiveCycle.token}`;
  const qrPayload = dynamicQrValue;

  const availableDivisions = React.useMemo(() => {
    const set = new Set<string>([
      'Teknologi Informasi & Operasional',
      'Finance, Accounting & Tax',
      'Marketing & Creative Digital',
      'Administrasi & Umum',
      'Customer Care & Service',
      'Operasional & Logistik',
      'Human Resources & People Ops',
      'IT & Infrastructure Security',
    ]);
    users.forEach((u) => {
      if (u.department && u.department.trim()) {
        set.add(u.department.trim());
      }
    });
    if (currentUser.department && currentUser.department.trim()) {
      set.add(currentUser.department.trim());
    }
    return Array.from(set);
  }, [users, currentUser.department]);

  const todayDateStr = todayDate || '2026-09-28';
  const myTodayRemoteRequests = remoteWorkRequests.filter(
    (r) => r.userId === currentUser.id && r.date === todayDateStr
  );
  const latestTodayRemoteReq = myTodayRemoteRequests[0];
  const approvedTodayRemoteReq = myTodayRemoteRequests.find((r) => r.status === 'approved');

  const handleOpenRemoteModal = () => {
    const now = new Date();
    const defaultTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (latestTodayRemoteReq) {
      setRwMode(latestTodayRemoteReq.workMode || 'WFH');
      setRwName(latestTodayRemoteReq.userName || currentUser.name);
      setRwDepartment(latestTodayRemoteReq.userDepartment || currentUser.department);
      setRwLocation(latestTodayRemoteReq.workLocation || '');
      setRwTime(latestTodayRemoteReq.requestedTime || defaultTime);
      setRwReason(latestTodayRemoteReq.reason || '');
      setRwProofPhoto(latestTodayRemoteReq.proofPhoto || '');
    } else {
      setRwMode('WFH');
      setRwName(currentUser.name);
      setRwDepartment(currentUser.department);
      setRwLocation('');
      setRwTime(defaultTime);
      setRwReason('');
      setRwProofPhoto('');
    }
    setRwError('');
    setIsRemoteModalOpen(true);
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRwError('');
    setIsProcessingProof(true);
    try {
      const compressed = await processProofPhotoFile(file);
      setRwProofPhoto(compressed);
    } catch (err: any) {
      setRwError(err?.message || 'Gagal memproses foto bukti.');
    } finally {
      setIsProcessingProof(false);
      e.target.value = '';
    }
  };

  const handleSubmitRemoteRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setRwError('');

    if (!rwName.trim() || !rwDepartment.trim() || !rwLocation.trim() || !rwTime.trim() || !rwReason.trim()) {
      setRwError('Nama, divisi, lokasi/tempat kerja, jam, dan alasan wajib diisi lengkap.');
      return;
    }

    if (!rwProofPhoto) {
      setRwError('Silakan unggah foto bukti terlebih dahulu.');
      return;
    }

    submitRemoteWorkRequest({
      workMode: rwMode,
      userName: rwName,
      userDepartment: rwDepartment,
      workLocation: rwLocation,
      requestedTime: rwTime,
      reason: rwReason,
      proofPhoto: rwProofPhoto,
    });

    setIsRemoteModalOpen(false);
  };

  const handleApprovedRemoteClockIn = () => {
    if (!approvedTodayRemoteReq) return;
    const res = clockIn({
      latitude: -6.22384,
      longitude: 106.83011,
      workMode: approvedTodayRemoteReq.workMode,
      officeId: currentUser.officeId || 'ofc-jkt-01',
      selfieUrl: approvedTodayRemoteReq.proofPhoto,
      notes: `Izin ${approvedTodayRemoteReq.workMode} Disetujui Admin: ${approvedTodayRemoteReq.reason}`,
    });
    if (res.success) {
      confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } });
    }
  };

  const handleConfirmClockOut = () => {
    const res = confirmEmployeeClockOut(
      `Konfirmasi Selesai Bekerja & Pulang (${todayAttendance?.workMode || 'WFO'})`
    );
    if (res.success) {
      confetti({ particleCount: 65, spread: 60, origin: { y: 0.65 } });
    }
  };

  const handleToggleOvertime = () => {
    const res = toggleOvertime();
    if (res.success && res.isOvertimeActive) {
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    }
  };

  // Filter today's attendance logs & flagged warnings for current user
  const currentUserTodayLogs = attendances.filter(
    (a) => a.userId === currentUser.id && a.date === todayDateStr
  );
  const hasClockedInToday = Boolean(todayAttendance?.clockIn);
  const shouldClearShiftView = isShiftEnded && !hasClockedInToday;
  const elapsedClockInMinutes = getElapsedMinutesSinceClockIn(
    todayAttendance?.clockIn,
    todayDateStr,
    nowDate
  );
  const showPendingVerificationNotice =
    elapsedClockInMinutes !== null && elapsedClockInMinutes < 60 && !isShiftEnded;

  const displayTodayAttendance = shouldClearShiftView ? undefined : todayAttendance;
  const displayTodayLogs = shouldClearShiftView ? [] : currentUserTodayLogs;
  const displayLatestRemoteReq = shouldClearShiftView ? undefined : latestTodayRemoteReq;
  const displayApprovedRemoteReq = shouldClearShiftView ? undefined : approvedTodayRemoteReq;
  const flaggedAttendances = attendances.filter(
    (a) => a.userId === currentUser.id && isAttendanceFlagged(a)
  );
  const unreadEmployeeWarnings = notifications.filter(
    (n) => n.userId === currentUser.id && !n.isRead
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200 pb-12">
      {/* Top Banner */}
      <div className="p-4 sm:p-7 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-2 min-w-0">
          <div className="inline-flex flex-wrap items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-[11px] sm:text-xs font-semibold backdrop-blur-xs border border-white/10 max-w-full">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span>Layanan Mandiri Aktif</span>
            <span>•</span>
            <span className="text-white font-bold truncate">{currentUser.position}</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight break-words">
            Halo, {currentUser.name}! 👋
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
            Shift kerja:{' '}
            <strong className="text-white font-bold">{userShift.name}</strong> ({userShift.startTime} - {userShift.endTime} WIB). Untuk hadir di kantor (WFO), tunjukkan QR Kartu ID Anda kepada petugas di Kiosk Scanner area resepsionis.
          </p>
        </div>

        {/* Live Digital Clock Widget */}
        <div className="p-3 sm:p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-indigo-600/60 flex items-center justify-center text-white shadow-inner shrink-0">
            <Clock className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
          </div>
          <div>
            <div className="text-xl sm:text-3xl font-black font-mono tracking-wider tabular-nums text-white">
              {currentTime || '08:00:00'}{' '}
              <span className="text-xs font-sans font-bold text-indigo-300">WIB</span>
            </div>
            <p className="text-[11px] text-slate-300 font-medium">{currentDate}</p>
          </div>
        </div>
      </div>

      {/* Peringatan Absensi dari Admin / HRD (Sederhana & Mudah Dipahami Karyawan) */}
      {(flaggedAttendances.length > 0 || unreadEmployeeWarnings.length > 0) && (
        <div className="p-5 sm:p-6 rounded-3xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider">
                  Peringatan Absensi ({flaggedAttendances.length || unreadEmployeeWarnings.length})
                </span>
                <h2 className="text-base sm:text-lg font-black text-rose-950 dark:text-rose-100">
                  Perhatian: Ada Catatan Absensi yang Perlu Dicek Ulang
                </h2>
                <p className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed max-w-2xl">
                  Admin atau HRD memberi tanda peringatan pada data absen Anda. Artinya lokasi GPS atau jam absen Anda perlu dicek kembali bersama. Jika ada kendala di lapangan atau salah titik lokasi, silakan buat surat keterangan/izin atau hubungi Admin/HRD.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsDigitalPermitModalOpen(true)}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Kirim Keterangan / Izin</span>
            </button>
          </div>

          {flaggedAttendances.length > 0 && (
            <div className="space-y-2">
              {flaggedAttendances.map((att) => (
                <div
                  key={att.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>
                        Tanggal {att.date} &bull; Masuk {att.clockIn || '--:--'} WIB ({att.workMode})
                      </span>
                    </p>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                      Pesan: Lokasi atau jam absen perlu dicek ulang.
                      {att.workMode !== 'WFH' && att.clockInDistanceMtr !== undefined
                        ? ` (Jarak tercatat ${att.clockInDistanceMtr} meter dari kantor)`
                        : ''}
                    </p>
                    {att.verifiedBy && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Diperiksa oleh: {att.verifiedBy}
                      </p>
                    )}
                  </div>
                  <span className="self-start sm:self-center px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 text-[10px] font-bold border border-rose-200 dark:border-rose-800 shrink-0">
                    Segera Konfirmasi ke HRD
                  </span>
                </div>
              ))}
            </div>
          )}

          {unreadEmployeeWarnings.length > 0 && (
            <div className="space-y-2 pt-1">
              {unreadEmployeeWarnings.map((notif) => (
                <div
                  key={notif.id}
                  className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-rose-900 dark:text-rose-200">{notif.title}</p>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5">{notif.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markNotificationAsRead(notif.id)}
                    className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold transition-colors cursor-pointer shrink-0"
                  >
                    Mengerti
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Grid: Digital ID Card with QR & Riwayat Presensi Hari Ini */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Edit Profil Button Above + Physical-Style Digital ID Card */}
        <div className="lg:col-span-5 flex flex-col items-center space-y-4">
          <div className="w-full max-w-[376px] flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Kartu ID Pegawai
            </span>
            <button
              type="button"
              onClick={handleOpenEditProfile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-slate-700 shadow-xs text-xs font-bold transition-all cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profil Saya</span>
            </button>
          </div>

          <div className="w-full max-w-[376px] pt-3 relative flex flex-col items-center">
            {/* Realistic Lanyard Metallic Clasp */}
            <div className="w-16 h-6 rounded-t-xl bg-gradient-to-b from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-700 border border-slate-400/70 dark:border-slate-500 shadow-sm flex items-center justify-center z-10 -mb-2.5">
              <div className="w-8 h-2 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600" />
            </div>

            <div className="w-full rounded-[28px] bg-white dark:bg-slate-900 border-2 border-slate-200/90 dark:border-slate-700/80 shadow-2xl overflow-hidden relative">
              {/* ID Card Punch Slot */}
              <div className="pt-4 pb-1 bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 flex justify-center">
                <div className="w-12 h-2 rounded-full bg-white/30 border border-white/20" />
              </div>

              {/* ID Card Top Header */}
              <div className="px-6 pt-2 pb-5 bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 text-white text-center relative overflow-hidden">
                <div className="relative z-10 space-y-0.5">
                  <p className="text-[9px] font-mono tracking-[0.2em] uppercase font-bold text-indigo-200">
                    KARTU IDENTITAS PEGAWAI
                  </p>
                  <h2 className="text-base font-black tracking-tight">SIPRES ENTERPRISE</h2>
                </div>
              </div>

              {/* ID Card Body */}
              <div className="px-4 sm:px-6 pt-5 sm:pt-6 pb-6 sm:pb-7 flex flex-col items-center text-center space-y-4">
                {/* Formal 3x4-inspired Portrait Photo Frame */}
                <div className="relative -mt-1">
                  <div className="p-1 rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-400 shadow-lg">
                    <UserAvatar
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-24 h-28 rounded-xl bg-white dark:bg-slate-800 object-cover"
                      iconClassName="w-10 h-10"
                    />
                  </div>
                  <span
                    className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-sm"
                    title="Pegawai Aktif"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                  </span>
                </div>

                {/* Identity Metadata */}
                <div className="space-y-1.5 w-full">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white leading-snug">
                    {currentUser.name}
                  </h3>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold">
                    {currentUser.position}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {currentUser.department}
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                      NIK: {currentUser.nik}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {currentUser.role === 'employee' ? 'Karyawan' : currentUser.role}
                    </span>
                  </div>
                </div>

                {/* Dotted Badge Divider */}
                <div className="w-full border-t border-dashed border-slate-200 dark:border-slate-700" />

                {/* Enlarged QR Code Container aligned with right column height */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col items-center gap-2.5 w-full">
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-white shadow-xs border border-slate-100 flex items-center justify-center">
                    <QRCode
                      value={qrPayload}
                      size={208}
                      level="H"
                      className="w-full h-auto max-w-[180px] sm:max-w-[208px] rounded-md"
                    />
                  </div>
                  <div className="space-y-0.5 pt-0.5">
                    <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest block">
                      Pindai QR di Kiosk Resepsionis
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block">
                      Pembaruan otomatis jam {effectiveCycle.resetTime} WIB
                    </span>
                  </div>
                </div>
              </div>

              {/* ID Card Bottom Holographic Accent Stripe */}
              <div className="h-2.5 bg-gradient-to-r from-indigo-600 via-sky-400 to-emerald-400" />
            </div>
          </div>
        </div>

        {/* Right Column: RIWAYAT ABSENSI HARI INI (DI BAWAH QR PADA FLOW KARYAWAN) */}
        <div className="lg:col-span-7 space-y-5 sm:space-y-6">
          {/* Status Box: Presensi Hari Ini */}
          <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Riwayat Presensi Hari Ini</span>
                    <Tooltip
                      title="Verifikasi QR & GPS Real-time"
                      content="Data presensi diverifikasi otomatis melalui scan QR Kiosk atau izin WFH/WFA yang disetujui Admin."
                    />
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pantau status kehadiran, jadwal shift ({userShift?.startTime || '08:00'} - {userShift?.endTime || '17:00'} WIB), &amp; izin kerja
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefreshPortal}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                title="Refresh status presensi & persetujuan Admin"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {shouldClearShiftView && (
              <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    Shift Kerja Selesai — Tampilan Dashboard Dibersihkan Otomatis
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                    Jadwal <strong>{userShift?.name || 'Shift Anda'}</strong> ({userShift?.startTime || '08:00'} - {userShift?.endTime || '17:00'} WIB) telah berakhir. Catatan presensi hari ini sudah tersimpan aman dan tampilan Anda dibersihkan otomatis untuk jadwal berikutnya.
                  </p>
                </div>
              </div>
            )}

            {/* Jam Masuk vs Jam Pulang Display */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Jam Masuk */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Jam Masuk (Clock In)</span>
                  <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                    Shift {userShift?.startTime || '08:00'} WIB
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                    {displayTodayAttendance?.clockIn || '-- : -- : --'}
                  </span>
                  <span className="text-xs text-slate-500 font-bold">WIB</span>
                </div>
                {displayTodayAttendance?.clockIn ? (
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>
                      {displayTodayAttendance.status === 'terlambat'
                        ? `Terlambat (${displayTodayAttendance.lateMinutes} menit)`
                        : 'Tepat Waktu'}
                    </span>
                  </p>
                ) : (
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-1">
                    {shouldClearShiftView
                      ? 'Shift selesai — tampilan dibersihkan otomatis'
                      : 'Belum melakukan presensi masuk'}
                  </p>
                )}
              </div>

              {/* Jam Pulang */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Jam Pulang (Clock Out)</span>
                  <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                    Shift {userShift?.endTime || '17:00'} WIB
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                    {displayTodayAttendance?.clockOut || '-- : -- : --'}
                  </span>
                  <span className="text-xs text-slate-500 font-bold">WIB</span>
                </div>
                {displayTodayAttendance?.clockOut ? (
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Presensi pulang tercatat</span>
                  </p>
                ) : (
                  <p className="text-[10px] text-slate-400 font-medium mt-1">
                    {shouldClearShiftView
                      ? 'Shift telah berakhir'
                      : isShiftEnded && displayTodayAttendance?.clockIn
                      ? 'Shift selesai — klik tombol Selesai Bekerja & Pulang'
                      : displayTodayAttendance?.clockIn
                      ? displayTodayAttendance.workMode === 'WFH' || displayTodayAttendance.workMode === 'WFA'
                        ? 'Klik tombol "Selesai Bekerja & Pulang" saat pekerjaan selesai'
                        : 'Menunggu jam selesai shift / presensi pulang'
                      : 'Menunggu clock-in'}
                  </p>
                )}
              </div>
            </div>

            {/* Attendance Details Card (1-Hour Pending Notice + Shift-End Pulang & Lembur Actions) */}
            {displayTodayAttendance?.clockIn && (() => {
              const todayFlagged = isAttendanceFlagged(displayTodayAttendance);
              if (todayFlagged) {
                return (
                  <div className="p-4 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-950 dark:text-rose-100 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                        <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        <span>Peringatan dari Admin / HRD:</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                        Perlu Dicek Ulang
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-rose-800 dark:text-rose-200">
                      Absensi Anda hari ini diberi tanda peringatan oleh Admin/HRD. Silakan cek kembali lokasi GPS atau jam masuk Anda, lalu hubungi HRD atau kirim surat keterangan jika ada kendala.
                    </p>
                    {displayTodayAttendance.verifiedBy && (
                      <p className="text-[10px] text-rose-700/80 dark:text-rose-300/80">
                        Keterangan: {displayTodayAttendance.verifiedBy}
                      </p>
                    )}
                  </div>
                );
              }
              if (displayTodayAttendance.isVerified) {
                return (
                  <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Status Absensi Hari Ini:</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                        Sudah Diterima &amp; Sah
                      </span>
                    </div>
                    <p className="text-[11px] opacity-90 leading-relaxed">
                      Catatan: {displayTodayAttendance.notes || 'Absensi Anda sudah tercatat dengan benar dan disetujui.'}
                    </p>
                  </div>
                );
              }
              if (showPendingVerificationNotice) {
                return (
                  <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-100 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>Status Absensi Hari Ini:</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/70 text-amber-800 dark:text-amber-200 text-[10px] font-bold border border-amber-300 dark:border-amber-700">
                        Menunggu Pemeriksaan Admin / HRD
                      </span>
                    </div>
                    <p className="text-[11px] opacity-90 leading-relaxed">
                      Absensi masuk sudah tercatat. Saat ini data sedang menunggu dicek oleh Admin atau HRD.
                    </p>
                  </div>
                );
              }
              return null;
            })()}

            {/* Aksi Selesai Shift / Pulang & Lembur (Tampil ketika sudah clock-in) */}
            {displayTodayAttendance?.clockIn && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <Timer className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      {isShiftEnded
                        ? 'Shift Kerja Telah Selesai — Konfirmasi Kepulangan & Lembur'
                        : 'Status Selesai Bekerja & Pencatatan Lembur'}
                    </span>
                  </div>

                  {displayTodayAttendance.isOvertimeActive ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold tabular-nums">
                      <Timer className="w-3 h-3" />
                      <span>Sedang Lembur sejak {displayTodayAttendance.overtimeStart} WIB</span>
                    </span>
                  ) : (displayTodayAttendance.overtimeMinutes || 0) > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 text-[10px] font-bold tabular-nums">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Lembur Tercatat: {displayTodayAttendance.overtimeMinutes} Menit</span>
                    </span>
                  ) : null}
                </div>

                {displayTodayAttendance.clockOut ? (
                  <div className="py-2.5 px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold text-xs flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        Sudah Pulang — Pukul {displayTodayAttendance.clockOut} WIB
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Tercatat di Presensi Barcode
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(isShiftEnded ||
                      displayTodayAttendance.workMode === 'WFH' ||
                      displayTodayAttendance.workMode === 'WFA') && (
                      <button
                        type="button"
                        onClick={handleConfirmClockOut}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20 transition-all cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Selesai Bekerja &amp; Pulang</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleToggleOvertime}
                      className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
                        displayTodayAttendance.isOvertimeActive
                          ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20'
                      } ${
                        isShiftEnded ||
                        displayTodayAttendance.workMode === 'WFH' ||
                        displayTodayAttendance.workMode === 'WFA'
                          ? ''
                          : 'sm:col-span-2'
                      }`}
                    >
                      <Timer className="w-4 h-4" />
                      <span>
                        {displayTodayAttendance.isOvertimeActive ? 'Selesai Lembur' : 'Mulai Lembur'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Tabel Log Riwayat Absensi Hari Ini */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Log Aktivitas Absensi ({displayTodayLogs.length} Entri)
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {todayDateStr}
                </span>
              </div>

              {displayTodayLogs.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                  {displayTodayLogs.map((log) => {
                    const logFlagged = isAttendanceFlagged(log);
                    return (
                      <div
                        key={log.id}
                        className={`p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 text-xs ${
                          logFlagged
                            ? 'bg-rose-50/70 dark:bg-rose-950/30'
                            : 'bg-slate-50/60 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                              logFlagged
                                ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-600'
                                : log.isVerified
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600'
                            }`}
                          >
                            {logFlagged ? (
                              <AlertTriangle className="w-4 h-4 text-rose-600" />
                            ) : log.isVerified ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Clock className="w-4 h-4 text-amber-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-slate-900 dark:text-white">
                                {log.workMode} &bull;{' '}
                                {log.status === 'tepat_waktu'
                                  ? 'Tepat Waktu'
                                  : log.status === 'terlambat'
                                  ? `Terlambat +${log.lateMinutes} menit`
                                  : log.status}
                              </p>
                              {logFlagged ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-bold">
                                  ⚠️ Perlu Dicek Ulang
                                </span>
                              ) : log.isVerified ? (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                                  ✓ Sah
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
                                  Menunggu Cek
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {logFlagged
                                ? 'Ada peringatan dari Admin/HRD — silakan konfirmasi ke HRD'
                                : log.notes || 'Presensi Karyawan'}
                            </p>
                          </div>
                        </div>

                        <div className="text-left sm:text-right shrink-0 pl-11 sm:pl-0">
                          <p className="font-mono font-bold text-slate-900 dark:text-white">
                            In: {log.clockIn} WIB
                          </p>
                          <p className="text-[10px] font-mono text-slate-400">
                            {log.clockOut ? `Out: ${log.clockOut} WIB` : 'Sedang Bekerja'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-center text-xs text-slate-400">
                  {isShiftEnded
                    ? `Shift ${userShift?.name || 'kerja'} (${userShift?.startTime || '08:00'} - ${userShift?.endTime || '17:00'} WIB) telah selesai. Log harian Anda dibersihkan otomatis dari tampilan dashboard.`
                    : 'Belum ada log presensi tercatat hari ini. Lakukan scan QR di Kiosk Resepsionis (WFO) atau ajukan izin WFH/WFA di bawah.'}
                </div>
              )}
            </div>
          </div>

          {/* Card Terpisah: Alur Kehadiran & Formulir Izin WFH / WFA */}
          <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Laptop className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Permohonan Izin WFH / WFA
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Panduan alur kerja &amp; formulir izin kerja jarak jauh
                </p>
              </div>
            </div>

            {/* 1. Hadir di Kantor (WFO) di atas, 2. Izin WFH / WFA di bawahnya */}
            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
                <p className="font-bold text-slate-900 dark:text-white">
                  1. Hadir di Kantor (WFO)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Otomatis tercatat saat Anda memindai QR Kartu ID di mesin Kiosk Resepsionis perusahaan.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50">
                <p className="font-bold text-slate-900 dark:text-white">
                  2. Izin WFH / WFA
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  Ajukan izin WFH/WFA dengan alasan, tempat kerja, jam, &amp; foto bukti wajib timestamp. Absen remote hanya terbuka setelah disetujui Admin.
                </p>
              </div>
            </div>

            {/* Status Permohonan Izin WFH / WFA Hari Ini (Jika Ada) */}
            {displayLatestRemoteReq && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-2.5 ${
                  displayLatestRemoteReq.status === 'approved'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                    : displayLatestRemoteReq.status === 'rejected'
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                    : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <Laptop className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      Permohonan Izin {displayLatestRemoteReq.workMode} ({displayLatestRemoteReq.requestedTime} WIB)
                    </span>
                  </div>
                  {displayLatestRemoteReq.status === 'approved' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Disetujui Admin</span>
                    </span>
                  ) : displayLatestRemoteReq.status === 'rejected' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold">
                      <XCircle className="w-3 h-3" />
                      <span>Ditolak Admin</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-bold">
                      <Clock className="w-3 h-3" />
                      <span>Menunggu Persetujuan Admin</span>
                    </span>
                  )}
                </div>

                <div className="flex items-start gap-3">
                  {displayLatestRemoteReq.proofPhoto && (
                    <img
                      src={displayLatestRemoteReq.proofPhoto}
                      alt="Foto Bukti"
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  )}
                  <div className="space-y-1 flex-1 min-w-0">
                    {displayLatestRemoteReq.workLocation && (
                      <p className="text-[11px] text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-indigo-500 shrink-0" />
                        <span>
                          <strong>Tempat / Lokasi:</strong> {displayLatestRemoteReq.workLocation}
                        </span>
                      </p>
                    )}
                    <p className="text-[11px] text-slate-700 dark:text-slate-300">
                      <strong>Alasan:</strong> {displayLatestRemoteReq.reason}
                    </p>
                    {displayLatestRemoteReq.reviewerNotes && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Catatan Admin ({displayLatestRemoteReq.reviewedBy || 'Admin'}): {displayLatestRemoteReq.reviewerNotes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tombol Formulir Izin WFH / WFA & Aksi Presensi Remote */}
            <div className="space-y-2.5 pt-1">
              {!isShiftEnded && displayApprovedRemoteReq && !displayTodayAttendance?.clockIn && (
                <button
                  type="button"
                  onClick={handleApprovedRemoteClockIn}
                  className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-500/25 transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Absen Masuk ({displayApprovedRemoteReq.workMode} — Disetujui Admin)</span>
                </button>
              )}

              {displayTodayAttendance?.clockIn &&
                !displayTodayAttendance?.clockOut &&
                (displayTodayAttendance.workMode === 'WFH' || displayTodayAttendance.workMode === 'WFA') && (
                  <button
                    type="button"
                    onClick={handleConfirmClockOut}
                    className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-500/25 transition-all cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Selesai Bekerja &amp; Pulang ({displayTodayAttendance.workMode})</span>
                  </button>
                )}

              {displayTodayAttendance?.clockIn && displayTodayAttendance?.clockOut && (
                <div className="py-2.5 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold text-xs flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Sudah Pulang ({displayTodayAttendance.workMode}) &bull; Masuk {displayTodayAttendance.clockIn} WIB — Pulang {displayTodayAttendance.clockOut} WIB
                  </span>
                </div>
              )}

              {isShiftEnded ? (
                <div className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>
                    Jam Shift ({userShift?.startTime || '08:00'} - {userShift?.endTime || '17:00'} WIB) Sudah Selesai
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenRemoteModal}
                  className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
                >
                  <Laptop className="w-4 h-4" />
                  <span>
                    {displayLatestRemoteReq
                      ? 'Ubah Tempat / Isi Ulang Formulir Izin WFH / WFA'
                      : 'Isi Formulir Izin WFH / WFA'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Section: Surat Pengajuan Izin, Sakit & Cuti Saya */}
      <div className="w-full p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Surat Pengajuan Izin, Sakit &amp; Cuti Saya
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Dokumen PDF Resmi Dilengkapi Tanda Tangan Digital Sah
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsDigitalPermitModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Buat Surat Baru (+)</span>
          </button>
        </div>

        {/* List of user's letters */}
        {(() => {
          const myLetters = leaveRequests.filter((r) => r.userId === currentUser.id);

          if (myLetters.length === 0) {
            return (
              <div className="py-8 text-center space-y-2 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-4">
                <FileText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Belum ada surat pengajuan digital yang dibuat
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Anda dapat mengisi formulir digital untuk izin tidak masuk, izin sakit (SKD), atau permohonan cuti kapan saja.
                </p>
                <button
                  onClick={() => setIsDigitalPermitModalOpen(true)}
                  className="mt-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  Isi Formulir Surat Sekarang
                </button>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myLetters.map((req) => {
                const isMedical = req.type === 'sakit' || req.categoryKind === 'sakit';
                const isCuti =
                  req.type === 'cuti_tahunan' ||
                  req.type === 'cuti_khusus' ||
                  req.categoryKind === 'cuti';
                const isPending = req.status === 'pending';
                const isApproved = req.status === 'approved';

                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider ${
                            isMedical
                              ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300'
                              : isCuti
                              ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {isMedical ? 'Surat Sakit' : isCuti ? 'Surat Cuti' : 'Surat Izin'}
                        </span>

                        <span className="font-mono font-bold text-slate-900 dark:text-white text-[11px]">
                          {req.letterNumber || `SIPRES/HRD/DOC/${req.id.substring(0, 6)}`}
                        </span>

                        {isPending ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Menunggu Review HR</span>
                          </span>
                        ) : isApproved ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Disetujui HRD</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                            <span>Ditolak</span>
                          </span>
                        )}
                      </div>

                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Periode: {req.startDate} s/d {req.endDate} ({req.totalDays} Hari Kerja)
                      </div>

                      <p className="text-slate-600 dark:text-slate-400 text-[11px] line-clamp-1 italic">
                        &ldquo;{req.reason}&rdquo;
                      </p>

                      {isMedical && req.doctorClinicName && (
                        <p className="text-rose-600 dark:text-rose-400 text-[10px] font-semibold flex items-center gap-1">
                          <HeartPulse className="w-3 h-3" />
                          <span>{req.doctorClinicName} (No. {req.doctorLetterNo || 'SKD'})</span>
                        </p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-700">
                      <button
                        onClick={() => setSelectedPDFReq(req)}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Lihat Surat PDF Resmi</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Bottom Side-by-Side Row: Kalender & Pengaduan Karyawan (Masuk ke Pusat Bantuan Admin/HRD) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left Card: Kalender Kerja & Hari Libur Nasional */}
        {(() => {
          const monthNames = [
            'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
          ];
          const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
          const safeCalDay = Math.min(calSelectedDay, daysInMonth);
          const firstDayIdx = new Date(calYear, calMonth, 1).getDay();
          const calGridDays: (number | null)[] = [];
          for (let i = 0; i < firstDayIdx; i++) calGridDays.push(null);
          for (let d = 1; d <= daysInMonth; d++) calGridDays.push(d);

          const getDayHolidays = (day: number) => {
            const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            return holidays.filter((h) => h.date === key);
          };

          const handleCalPrev = () => {
            if (calMonth === 0) {
              setCalMonth(11);
              setCalYear((y) => y - 1);
            } else {
              setCalMonth((m) => m - 1);
            }
          };

          const handleCalNext = () => {
            if (calMonth === 11) {
              setCalMonth(0);
              setCalYear((y) => y + 1);
            } else {
              setCalMonth((m) => m + 1);
            }
          };

          const handleCalToday = () => {
            const t = new Date();
            setCalMonth(t.getMonth());
            setCalYear(t.getFullYear());
            setCalSelectedDay(t.getDate());
          };

          const selectedDateObj = new Date(calYear, calMonth, safeCalDay);
          const selectedDayHolidays = getDayHolidays(safeCalDay);
          const selectedDow = selectedDateObj.getDay();
          const isSelectedWeekend = selectedDow === 0 || selectedDow === 6;
          const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-`;
          const monthHolidaysList = holidays
            .filter((h) => h.date.startsWith(monthPrefix))
            .sort((a, b) => a.date.localeCompare(b.date));

          return (
            <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <CalendarIcon className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        Kalender Kerja
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Jadwal kerja, akhir pekan &amp; hari libur nasional
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCalPrev}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Bulan Sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCalToday}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold border border-indigo-200/70 dark:border-indigo-800/60 hover:bg-indigo-100 cursor-pointer"
                    >
                      {monthNames[calMonth]} {calYear}
                    </button>
                    <button
                      type="button"
                      onClick={handleCalNext}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Bulan Berikutnya"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Selected Date Status Banner */}
                <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {selectedDateObj.toLocaleDateString('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                  {selectedDayHolidays.length > 0 ? (
                    <span className="font-bold text-[#188038] dark:text-emerald-400">
                      {selectedDayHolidays.map((h) => h.name).join(' · ')}
                    </span>
                  ) : isSelectedWeekend ? (
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      Akhir Pekan (Libur)
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      Hari Kerja Aktif
                    </span>
                  )}
                </div>

                {/* Days of Week Header */}
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  <span className="text-rose-600 dark:text-rose-400">Min</span>
                  <span>Sen</span>
                  <span>Sel</span>
                  <span>Rab</span>
                  <span>Kam</span>
                  <span>Jum</span>
                  <span className="text-indigo-600 dark:text-indigo-400">Sab</span>
                </div>

                {/* Compact Calendar Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calGridDays.map((day, idx) => {
                    if (!day) {
                      return (
                        <div
                          key={`emp-cal-empty-${idx}`}
                          className="h-9 sm:h-10 rounded-xl bg-slate-50/40 dark:bg-slate-800/20"
                        />
                      );
                    }
                    const dayHols = getDayHolidays(day);
                    const hasHol = dayHols.length > 0;
                    const nowCheck = new Date();
                    const isTodayCell =
                      calYear === nowCheck.getFullYear() &&
                      calMonth === nowCheck.getMonth() &&
                      day === nowCheck.getDate();
                    const isSel = day === safeCalDay;
                    const isSun = idx % 7 === 0;

                    return (
                      <button
                        type="button"
                        key={`emp-cal-day-${day}`}
                        onClick={() => setCalSelectedDay(day)}
                        title={
                          hasHol
                            ? dayHols.map((h) => h.name).join(' · ')
                            : isSun
                            ? 'Akhir Pekan'
                            : 'Hari Kerja'
                        }
                        className={`h-9 sm:h-10 rounded-xl border text-xs font-mono font-bold flex flex-col items-center justify-center relative transition-all cursor-pointer ${
                          isSel
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : isTodayCell
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-400'
                            : hasHol
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#188038] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                            : isSun
                            ? 'bg-rose-50/40 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border-slate-200/60 dark:border-slate-800'
                            : 'bg-white dark:bg-slate-800/40 text-slate-800 dark:text-slate-200 border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300'
                        }`}
                      >
                        <span>{day}</span>
                        {hasHol && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                              isSel ? 'bg-white' : 'bg-[#188038] dark:bg-emerald-400'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Footer Holidays Summary */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span className="w-2 h-2 rounded-full bg-indigo-600" />
                    Tanggal Dipilih
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span className="w-2 h-2 rounded-full bg-[#188038]" />
                    Libur Nasional / Cuti Bersama
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Akhir Pekan
                  </span>
                </div>

                {monthHolidaysList.length > 0 && (
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-1 max-h-28 overflow-y-auto">
                    {monthHolidaysList.map((h) => (
                      <div key={h.id} className="flex items-center gap-2 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-[#188038] text-white font-mono font-bold text-[10px] shrink-0">
                          {h.date.slice(8, 10)} {monthNames[calMonth].slice(0, 3)}
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {h.name}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Right Card: Pengaduan Karyawan (Terhubung Real-Time ke Pusat Bantuan Admin & HRD) */}
        {(() => {
          const myTickets = helpdeskTickets.filter((t) => t.userId === currentUser.id);
          const selectedTicket =
            myTickets.find((t) => t.id === activeComplaintId) || myTickets[0] || null;

          const handleSubmitComplaint = (e: React.FormEvent) => {
            e.preventDefault();
            if (!complaintSubject.trim() || !complaintMessage.trim()) return;
            createHelpdeskTicket(
              complaintCategory,
              complaintSubject.trim(),
              complaintMessage.trim(),
              complaintPriority
            );
            setComplaintSubject('');
            setComplaintMessage('');
            setComplaintTab('history');
          };

          const handleSendComplaintReply = (e: React.FormEvent) => {
            e.preventDefault();
            if (!selectedTicket || !complaintReplyText.trim()) return;
            replyHelpdeskTicket(selectedTicket.id, complaintReplyText.trim());
            setComplaintReplyText('');
          };

          return (
            <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                {/* Header & Mode Switch */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Headphones className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        Pengaduan &amp; Bantuan Karyawan
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Langsung masuk ke Pusat Bantuan HRD &amp; Admin
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setComplaintTab('form')}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                        complaintTab === 'form'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      Buat Aduan
                    </button>
                    <button
                      type="button"
                      onClick={() => setComplaintTab('history')}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                        complaintTab === 'history'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      <span>Riwayat</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-mono">
                        {myTickets.length}
                      </span>
                    </button>
                  </div>
                </div>

                {complaintTab === 'form' ? (
                  <form onSubmit={handleSubmitComplaint} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Kategori Pengaduan:
                        </label>
                        <select
                          value={complaintCategory}
                          onChange={(e) =>
                            setComplaintCategory(e.target.value as HelpdeskTicket['category'])
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                        >
                          <option value="Koreksi Absensi">Koreksi Absensi</option>
                          <option value="Kendala GPS / Kamera">Kendala GPS / Kamera</option>
                          <option value="Gaji & Lembur">Gaji &amp; Lembur</option>
                          <option value="Cuti & Izin">Cuti &amp; Izin</option>
                          <option value="Pertanyaan Umum">Pertanyaan Umum</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Prioritas:
                        </label>
                        <select
                          value={complaintPriority}
                          onChange={(e) =>
                            setComplaintPriority(e.target.value as HelpdeskTicket['priority'])
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                        >
                          <option value="low">Rendah (Low)</option>
                          <option value="medium">Sedang (Medium)</option>
                          <option value="high">Tinggi (Urgent)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Subjek / Judul Pengaduan: *
                      </label>
                      <input
                        type="text"
                        value={complaintSubject}
                        onChange={(e) => setComplaintSubject(e.target.value)}
                        placeholder="Contoh: Jam pulang belum tercatat / kendala scan barcode"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Isi / Kronologi Pengaduan: *
                      </label>
                      <textarea
                        rows={4}
                        value={complaintMessage}
                        onChange={(e) => setComplaintMessage(e.target.value)}
                        placeholder="Jelaskan detail kendala atau pengaduan Anda agar segera ditindaklanjuti di Pusat Bantuan Admin & HRD..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim Pengaduan ke Pusat Bantuan</span>
                    </button>
                  </form>
                ) : myTickets.length === 0 ? (
                  <div className="py-10 text-center space-y-2 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-4">
                    <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Belum ada pengaduan yang dikirim
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Silakan buat pengaduan baru untuk menghubungi Admin atau HRD.
                    </p>
                    <button
                      type="button"
                      onClick={() => setComplaintTab('form')}
                      className="mt-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                    >
                      Tulis Pengaduan Sekarang
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    {/* Ticket selector pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {myTickets.map((tkt) => (
                        <button
                          key={tkt.id}
                          type="button"
                          onClick={() => setActiveComplaintId(tkt.id)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                            selectedTicket?.id === tkt.id
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {tkt.ticketNumber}
                        </button>
                      ))}
                    </div>

                    {selectedTicket && (
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50/70 dark:bg-slate-800/40">
                        <div className="p-3 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {selectedTicket.subject}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {selectedTicket.category} &bull; {selectedTicket.ticketNumber}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              selectedTicket.status === 'resolved'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : selectedTicket.status === 'in_progress'
                                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {selectedTicket.status === 'resolved'
                              ? 'Selesai'
                              : selectedTicket.status === 'in_progress'
                              ? 'Diproses HRD'
                              : 'Terkirim'}
                          </span>
                        </div>

                        <div className="p-3 space-y-2 max-h-44 overflow-y-auto">
                          {(Array.isArray(selectedTicket.messages) ? selectedTicket.messages : []).map(
                            (msg) => {
                              const isMe = msg.senderId === currentUser.id;
                              return (
                                <div
                                  key={msg.id}
                                  className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                                >
                                  <div
                                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[11px] ${
                                      isMe
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                                    }`}
                                  >
                                    <p className="text-[9px] font-bold opacity-80 mb-0.5">
                                      {msg.senderName} • {(msg.timestamp || '').substring(11, 16)} WIB
                                    </p>
                                    <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                                  </div>
                                </div>
                              );
                            }
                          )}
                        </div>

                        {selectedTicket.status !== 'resolved' && (
                          <form
                            onSubmit={handleSendComplaintReply}
                            className="p-2 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-700 flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={complaintReplyText}
                              onChange={(e) => setComplaintReplyText(e.target.value)}
                              placeholder="Tulis balasan lanjutan..."
                              className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-[11px]"
                            />
                            <button
                              type="submit"
                              disabled={!complaintReplyText.trim()}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Kirim
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                <span>Tersinkron ke menu Pusat Bantuan HRD &amp; Admin</span>
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {myTickets.filter((t) => t.status !== 'resolved').length} Tiket Aktif
                </span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Digital Permit Form Modal for Employee */}
      <DigitalPermitFormModal
        isOpen={isDigitalPermitModalOpen}
        onClose={() => setIsDigitalPermitModalOpen(false)}
        forcedUser={currentUser}
        onSuccessOpenPDF={(req) => {
          setSelectedPDFReq(req);
        }}
      />

      {/* PDF Document Viewer & Printable Modal for Employee */}
      <PDFViewerModal
        isOpen={Boolean(selectedPDFReq)}
        onClose={() => setSelectedPDFReq(null)}
        leaveRequest={selectedPDFReq}
      />

      {/* Modal Ajukan Izin WFH / WFA dengan Foto Bukti */}
      {isRemoteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Laptop className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {latestTodayRemoteReq ? 'Ubah Tempat / Detail Izin WFH / WFA' : 'Ajukan Izin Kerja WFH / WFA'}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Maksimal 1 pengajuan per hari — perubahan akan memperbarui data pengajuan hari ini
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRemoteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {latestTodayRemoteReq && (
              <div className="p-3 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-[11px] text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
                <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Dalam sehari hanya diperbolehkan <strong>1 kali pengajuan WFH/WFA</strong>. Anda hanya dapat mengubah lokasi/tempat kerja atau memperbarui detail pengajuan hari ini tanpa membuat data ganda.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmitRemoteRequest} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Jenis Izin Kerja: *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['WFH', 'WFA'] as RemoteWorkMode[]).map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setRwMode(mode)}
                      className={`py-2.5 px-3 rounded-xl border font-bold text-xs transition-all cursor-pointer ${
                        rwMode === mode
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {mode === 'WFH' ? 'WFH (Dari Rumah)' : 'WFA (Dari Mana Saja)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Karyawan: *
                  </label>
                  <input
                    type="text"
                    value={rwName}
                    onChange={(e) => setRwName(e.target.value)}
                    placeholder="Nama lengkap"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Divisi: *
                  </label>
                  <select
                    value={rwDepartment}
                    onChange={(e) => setRwDepartment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    <option value="">-- Pilih Divisi --</option>
                    {availableDivisions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Lokasi / Tempat Kerja Saat Ini: *
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={rwLocation}
                    onChange={(e) => setRwLocation(e.target.value)}
                    placeholder={
                      rwMode === 'WFH'
                        ? 'Contoh: Rumah Pribadi — Jakarta Selatan'
                        : 'Contoh: Coworking Space Kemang / Lokasi Klien'
                    }
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Jam Mulai Kerja / Pengajuan (WIB): *
                </label>
                <input
                  type="time"
                  value={rwTime}
                  onChange={(e) => setRwTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Alasan Izin {rwMode}: *
                </label>
                <textarea
                  rows={3}
                  value={rwReason}
                  onChange={(e) => setRwReason(e.target.value)}
                  placeholder={`Jelaskan alasan mengajukan ${rwMode}...`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              {/* Upload Foto Bukti (Wajib Timestamp) */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Foto Bukti (Wajib Timestamp — Lokasi / Kondisi): *
                </label>

                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Ketentuan Foto (Wajib Timestamp Bawaan HP):</strong> Foto bukti wajib menggunakan <strong>timestamp bawaan dari HP</strong> (menampilkan tanggal, jam &amp; lokasi pengambilan foto) serta kondisi kerja Anda saat ini.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                    {rwProofPhoto ? (
                      <img
                        src={rwProofPhoto}
                        alt="Pratinjau Foto Bukti"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Camera className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {isProcessingProof
                            ? 'Memproses...'
                            : rwProofPhoto
                            ? 'Ganti Foto Bukti'
                            : 'Unggah Foto Bukti'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleProofFileChange}
                          className="hidden"
                        />
                      </label>

                      {rwProofPhoto && (
                        <button
                          type="button"
                          onClick={() => setRwProofPhoto('')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 font-bold text-[10px] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Foto bukti ber-timestamp akan diperiksa oleh Admin sebelum izin {rwMode} disetujui.
                    </p>
                  </div>
                </div>
              </div>

              {rwError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{rwError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRemoteModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessingProof}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md transition-all cursor-pointer disabled:opacity-60"
                >
                  {latestTodayRemoteReq ? 'Simpan Perubahan Tempat / Izin' : 'Kirim Pengajuan ke Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Profil Saya (Sinkron otomatis ke Admin & HRD) */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <UserCog className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Edit Profil Saya
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Perubahan otomatis tersinkron ke dashboard Admin &amp; HRD
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              {/* Foto Profil */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-3.5">
                <UserAvatar
                  src={profAvatar}
                  alt={profName || currentUser.name}
                  className="w-16 h-16 rounded-2xl ring-2 ring-indigo-500/30 shadow-xs shrink-0"
                  iconClassName="w-7 h-7"
                />
                <div className="flex-1 space-y-1.5">
                  <label className="block font-bold text-slate-700 dark:text-slate-200">
                    Foto Profil Karyawan
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {isProcessingAvatar
                          ? 'Memproses...'
                          : profAvatar
                          ? 'Ganti Foto'
                          : 'Unggah Foto'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePhotoChange}
                        className="hidden"
                      />
                    </label>
                    {profAvatar && (
                      <button
                        type="button"
                        onClick={() => setProfAvatar('')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 font-bold text-[10px] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Read-only NIK */}
              <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">NIK Terdaftar:</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                  {currentUser.nik}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap: *
                </label>
                <input
                  type="text"
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  placeholder="Nama lengkap karyawan"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email Perusahaan:
                  </label>
                  <input
                    type="email"
                    value={profEmail}
                    onChange={(e) => setProfEmail(e.target.value)}
                    placeholder="nama@perusahaan.co.id"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Telepon / WA:
                  </label>
                  <input
                    type="text"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Divisi / Departemen: *
                  </label>
                  <input
                    type="text"
                    value={profDepartment}
                    onChange={(e) => setProfDepartment(e.target.value)}
                    placeholder="Contoh: Operasional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Jabatan / Posisi: *
                  </label>
                  <input
                    type="text"
                    value={profPosition}
                    onChange={(e) => setProfPosition(e.target.value)}
                    placeholder="Contoh: Staff Operasional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Jadwal Shift Kerja:
                </label>
                <select
                  value={profShiftId}
                  onChange={(e) => setProfShiftId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                >
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.startTime} - {s.endTime} WIB)
                    </option>
                  ))}
                </select>
              </div>

              {profError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{profError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessingAvatar}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md transition-all cursor-pointer disabled:opacity-60"
                >
                  Simpan Profil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
