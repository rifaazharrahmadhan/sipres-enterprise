import React, { useState } from 'react';
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  TrendingUp,
  FileSpreadsheet,
  CheckCircle,
  Activity,
  Navigation,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { LeaveRequest } from '../types/attendance';
import { isAttendanceFlagged } from '../components/GpsAuditTableDrawer';
import { UserAvatar } from '../components/UserAvatar';

interface HRDashboardViewProps {
  onOpenPDF: (leaveReq: LeaveRequest) => void;
}

export const HRDashboardView: React.FC<HRDashboardViewProps> = ({ onOpenPDF: _onOpenPDF }) => {
  const { attendances, users, leaveRequests, setActiveView, todayDate, refreshRealtimeData } = useAttendance();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const monitoredEmployees = users.filter((u) => u.role === 'employee');
  const totalEmployees = monitoredEmployees.length;
  const todayAttendances = attendances.filter((a) => a.date === todayDate);

  const onTimeCount = todayAttendances.filter((a) => a.status === 'tepat_waktu').length;
  const lateCount = todayAttendances.filter((a) => a.status === 'terlambat').length;
  const onLeaveCount = leaveRequests.filter((r) => r.status === 'approved').length;
  const notClockedInCount = Math.max(0, totalEmployees - todayAttendances.length);

  const attendanceRate =
    totalEmployees > 0
      ? Math.min(100, ((onTimeCount + lateCount) / totalEmployees) * 100).toFixed(1)
      : '0';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200 dark:border-emerald-800 mb-1">
            <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-pulse" />
            Live Real-Time Monitoring Aktif
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Dashboard Kehadiran Karyawan (HR & Manajer)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Pemantauan Presensi Divisi, Validasi GPS Presisi, dan Rekapitulasi Harian
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
            title="Muat ulang data real-time kehadiran HR"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setActiveView('payroll-reports')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Laporan & Cetak Payroll</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Pegawai */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Total Karyawan</span>
            <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{totalEmployees} Orang</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Seluruh divisi aktif</p>
        </div>

        {/* Tepat Waktu */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Tepat Waktu</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{onTimeCount}</p>
          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Dalam batas toleransi</p>
        </div>

        {/* Terlambat */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Terlambat</span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{lateCount}</p>
          <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">&gt; 15 menit shift</p>
        </div>

        {/* Cuti / Izin / Sakit */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Izin / Cuti / Sakit</span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-black text-amber-700 dark:text-amber-400">{onLeaveCount}</p>
          <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Disetujui HR</p>
        </div>

        {/* Belum Clock-In */}
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Tingkat Hadir</span>
            <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{attendanceRate}%</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">{notClockedInCount} belum absen</p>
        </div>
      </div>

      {/* Live Stream Attendance Logs Table */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Log Kehadiran Masuk Hari Ini (Verifikasi GPS & Waktu Presensi)
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Pembaruan Instan Otomatis (WIB)
          </span>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                <th className="p-3">Karyawan & NIK</th>
                <th className="p-3">Departemen</th>
                <th className="p-3">Telemetri GPS</th>
                <th className="p-3">Jam Masuk</th>
                <th className="p-3">Mode Kerja</th>
                <th className="p-3">Jarak Geofence</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 whitespace-nowrap">
              {todayAttendances.map((att) => (
                <tr key={att.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        src={att.userAvatar}
                        alt={att.userName}
                        className="w-8 h-8 rounded-lg ring-1 ring-slate-200 dark:ring-slate-700"
                      />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{att.userName}</p>
                        <p className="font-mono text-[10px] text-slate-400">{att.userNik}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-slate-600 dark:text-slate-300 font-semibold">{att.userDepartment}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {att.clockInLat ? `${att.clockInLat.toFixed(4)}, ${att.clockInLng?.toFixed(4)}` : 'Sensor Aktif'}
                      </span>
                    </div>
                  </td>
                  <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">{att.clockIn} WIB</td>
                  <td className="p-3 font-semibold text-slate-700 dark:text-slate-300">{att.workMode}</td>
                  <td className="p-3">
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-bold text-[11px] ${
                        (att.clockInDistanceMtr ?? 0) <= 100 || att.workMode === 'WFH' || att.workMode === 'WFA'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      {att.workMode === 'WFH' || att.workMode === 'WFA' ? `${att.workMode} (Bebas)` : `${att.clockInDistanceMtr ?? 18}m`}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        att.status === 'tepat_waktu'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {att.status === 'tepat_waktu'
                        ? 'Tepat Waktu'
                        : `Terlambat (${att.lateMinutes}m)`}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    {att.isVerified ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Diterima &amp; Sah
                      </span>
                    ) : isAttendanceFlagged(att) ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Peringatan (Cek Ulang)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" />
                        Menunggu Dicek
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
