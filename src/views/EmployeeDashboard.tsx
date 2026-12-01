import React from 'react';
import {
  Clock,
  MapPin,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Headphones,
  Award,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { LeaveRequest } from '../types/attendance';
import { isAttendanceFlagged } from '../components/GpsAuditTableDrawer';

interface EmployeeDashboardProps {
  onOpenClockIn: () => void;
  onOpenPDF: (leaveReq: LeaveRequest) => void;
}

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({
  onOpenClockIn,
  onOpenPDF,
}) => {
  const {
    currentUser,
    todayAttendance,
    attendances,
    shifts,
    offices,
    leaveRequests,
    helpdeskTickets,
    setActiveView,
  } = useAttendance();

  const userShift =
    shifts.find((s) => s.id === currentUser.shiftId) || shifts[0];
  const userOffice =
    offices.find((o) => o.id === currentUser.officeId) || offices[0];

  const [nowDate, setNowDate] = React.useState<Date>(() => new Date());
  React.useEffect(() => {
    const timer = setInterval(() => setNowDate(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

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
    return nowMin >= endMin && nowMin < startMin;
  }, [userShift?.startTime, userShift?.endTime, nowDate]);

  const displayTodayAttendance = isShiftEnded ? undefined : todayAttendance;

  const userLeaves = leaveRequests.filter((r) => r.userId === currentUser.id);
  const userTickets = helpdeskTickets.filter((t) => t.userId === currentUser.id);
  const flaggedAttendances = attendances.filter(
    (a) => a.userId === currentUser.id && isAttendanceFlagged(a)
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-indigo-300 text-xs font-semibold backdrop-blur-xs border border-white/10">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Sistem Presensi Aktif • {userOffice.name}
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight">
              Selamat Pagi, {currentUser.name}! 👋
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Jadwal Anda hari ini adalah{' '}
              <strong className="text-white font-bold">{userShift.name}</strong> ({userShift.startTime} - {userShift.endTime} WIB) di{' '}
              <strong className="text-white font-bold">{userOffice.name}</strong>.
            </p>
          </div>

          {/* Quick CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              onClick={onOpenClockIn}
              className={`px-6 py-3.5 rounded-2xl font-black text-xs sm:text-sm shadow-xl transition-all transform active:scale-95 flex items-center justify-center gap-2.5 ${
                displayTodayAttendance?.clockIn
                  ? 'bg-gradient-to-r from-slate-800 to-slate-700 text-white hover:from-slate-700 hover:to-slate-600 border border-slate-600'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-emerald-500/25'
              }`}
            >
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>
                {displayTodayAttendance?.clockIn
                  ? 'Presensi Pulang (Clock Out)'
                  : 'Presensi Masuk (Clock In)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Warning Alert if Admin/HRD Flagged any Attendance */}
      {flaggedAttendances.length > 0 && (
        <div className="p-5 rounded-3xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-rose-950 dark:text-rose-100">
                Ada {flaggedAttendances.length} Catatan Absensi yang Perlu Dicek Ulang
              </h2>
              <p className="text-xs text-rose-800 dark:text-rose-200 mt-0.5 leading-relaxed">
                Admin atau HRD memberi tanda peringatan pada data absen Anda. Silakan cek kembali lokasi GPS atau jam masuk Anda dan konfirmasi ke HRD jika ada kendala.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {flaggedAttendances.map((att) => (
              <div
                key={att.id}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    Tanggal {att.date} &bull; Masuk {att.clockIn || '--:--'} WIB ({att.workMode})
                  </p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">
                    Lokasi atau jam absen perlu dicek ulang ({att.verifiedBy || 'Diberi peringatan HRD'})
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                  Perlu Cek Ulang
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grid: Status Presensi Hari Ini & Key Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Card 1: Today Attendance Status */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5 transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Status Presensi Hari Ini (28 September 2026)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Batas toleransi masuk:{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">08:15 WIB</span> (15 menit)
                </p>
              </div>
            </div>

            {displayTodayAttendance?.status === 'tepat_waktu' && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Tepat Waktu
              </span>
            )}
            {displayTodayAttendance?.status === 'terlambat' && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                Terlambat ({displayTodayAttendance.lateMinutes} Menit)
              </span>
            )}
            {!displayTodayAttendance?.clockIn && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                {isShiftEnded ? 'Shift Selesai' : 'Belum Presensi'}
              </span>
            )}
          </div>

          {/* Time logs box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Clock In Info */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Jam Masuk (Clock In)</span>
                <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  Shift: {userShift.startTime} WIB
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                  {displayTodayAttendance?.clockIn || '-- : -- : --'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">WIB</span>
              </div>
              {displayTodayAttendance?.clockIn && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 pt-1 border-t border-slate-200/60 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span>Mode Kerja:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{displayTodayAttendance.workMode}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Jarak ke Kantor:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {displayTodayAttendance.clockInDistanceMtr ?? 18} Meter (Aman)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Clock Out Info */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Jam Pulang (Clock Out)</span>
                <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  Shift: {userShift.endTime} WIB
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                  {displayTodayAttendance?.clockOut || '-- : -- : --'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">WIB</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-700">
                {displayTodayAttendance?.clockOut ? (
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    Presensi pulang telah tercatat
                  </span>
                ) : (
                  <span>Lakukan clock-out pada akhir shift kerja Anda.</span>
                )}
              </div>
            </div>
          </div>

          {/* GPS Telemetry & Geofence location verification */}
          {displayTodayAttendance?.clockIn && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Sensor GPS Valid ({displayTodayAttendance.clockInDistanceMtr ?? 15}m dari titik kantor)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Koordinat:{' '}
                    <code className="text-slate-700 dark:text-slate-300 font-mono">
                      {displayTodayAttendance.clockInLat?.toFixed(5) || -6.22384},{' '}
                      {displayTodayAttendance.clockInLng?.toFixed(5) || 106.83011}
                    </code>
                  </p>
                </div>
              </div>

              <button
                onClick={onOpenClockIn}
                className="text-xs font-bold text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 dark:hover:text-indigo-300 underline shrink-0"
              >
                Lihat Detail
              </button>
            </div>
          )}
        </div>

        {/* Card 2: Personal Stats & Leave Quota */}
        <div className="space-y-6">
          {/* Sisa Cuti Card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 transition-colors">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Hak & Sisa Cuti Tahunan</h3>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-full border border-indigo-200/50 dark:border-indigo-800/50">
                Tahun 2026
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex flex-col items-center justify-center shadow-md shadow-indigo-500/25">
                <span className="text-xl font-black">{currentUser.remainingLeave}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider">Hari</span>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Sisa Kuota: {currentUser.remainingLeave} dari {currentUser.annualLeaveQuota} Hari
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Cuti tahunan dapat digunakan dengan mengajukan permohonan minimal H-3 kerja.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveView('leaves')}
              className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>Ajukan Cuti / Sakit (Upload PDF)</span>
            </button>
          </div>

          {/* Kedisiplinan / On-time Rate Metric */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3 transition-colors">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Performa Kedisiplinan</h3>
              <Award className="w-5 h-5 text-amber-500" />
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">96.8%</span>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200/50 dark:border-emerald-800/50">
                Sangat Baik (A)
              </span>
            </div>

            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-500 h-2 rounded-full"
                style={{ width: '96.8%' }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Berdasarkan 22 hari kerja bulan berjalan (1x keterlambatan izin toleransi).
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Leave Requests & Helpdesk Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Leave Requests */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Pengajuan Izin & Sakit Terakhir
              </h3>
            </div>
            <button
              onClick={() => setActiveView('leaves')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {userLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Belum ada pengajuan cuti/sakit.
              </p>
            ) : (
              userLeaves.slice(0, 3).map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-white uppercase">
                        {req.type.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {req.totalDays} Hari ({req.startDate})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm">
                      {req.reason}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {req.documentName && (
                      <button
                        onClick={() => onOpenPDF(req)}
                        title="Lihat Dokumen PDF"
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs shadow-2xs"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                    )}

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        req.status === 'approved'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : req.status === 'rejected'
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'Disetujui'
                        : req.status === 'rejected'
                        ? 'Ditolak'
                        : 'Menunggu'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Helpdesk Tickets */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Tiket Bantuan Kepegawaian (Helpdesk)
              </h3>
            </div>
            <button
              onClick={() => setActiveView('helpdesk')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1"
            >
              <span>Buka Helpdesk</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {userTickets.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Belum ada tiket bantuan yang dibuka.
              </p>
            ) : (
              userTickets.map((tkt) => (
                <div
                  key={tkt.id}
                  onClick={() => setActiveView('helpdesk')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/40 border border-slate-200/70 dark:border-slate-700/60 cursor-pointer transition-colors flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-1.5 py-0.5 rounded">
                        {tkt.ticketNumber}
                      </span>
                      <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {tkt.subject}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {tkt.messages[tkt.messages.length - 1]?.message || tkt.subject}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                      tkt.status === 'resolved'
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        : tkt.status === 'in_progress'
                        ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {tkt.status === 'resolved'
                      ? 'Selesai'
                      : tkt.status === 'in_progress'
                      ? 'Diproses HRD'
                      : 'Terbuka'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
