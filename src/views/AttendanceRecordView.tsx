import React from 'react';
import {
  MapPin,
  Clock,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Building2,
  Compass,
  Navigation,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { isAttendanceFlagged, evaluateAttendanceRisk } from '../utils/attendanceRisk';
import { GoogleGeofenceMap } from '../components/GoogleGeofenceMap';

interface AttendanceRecordViewProps {
  onOpenClockIn: () => void;
}

export const AttendanceRecordView: React.FC<AttendanceRecordViewProps> = ({ onOpenClockIn }) => {
  const { currentUser, todayAttendance, attendances, offices, shifts } = useAttendance();

  const userOffice = offices.find((o) => o.id === currentUser.officeId) || offices[0];
  const userShift = shifts.find((s) => s.id === currentUser.shiftId) || shifts[0];

  const userAttendances = attendances.filter((a) => a.userId === currentUser.id);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Rekam Kehadiran Presisi (GPS & Waktu)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Verifikasi Lokasi Geofence Kantor Real-Time & Stempel Waktu Presensi
          </p>
        </div>

        <button
          onClick={onOpenClockIn}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl font-black text-xs text-white shadow-md transition-all active:scale-95 ${
            todayAttendance?.clockIn
              ? 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700'
              : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>
            {todayAttendance?.clockIn ? 'Lakukan Clock-Out' : 'Lakukan Clock-In Sekarang'}
          </span>
        </button>
      </div>

      {/* Main Interactive Radar & Status Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live Radar & Geofence Status */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Radar Geofence Lokasi Kantor
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cabang Aktif: <strong className="text-slate-800 dark:text-slate-200">{userOffice.name}</strong>
                </p>
              </div>
            </div>

            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              GPS Presisi Aktif
            </span>
          </div>

          {/* Live Google Maps Geofence View */}
          <GoogleGeofenceMap
            officeLat={userOffice.latitude}
            officeLng={userOffice.longitude}
            officeName={userOffice.name}
            radiusMeters={userOffice.radiusMeters}
            employeeLat={todayAttendance?.clockInLat}
            employeeLng={todayAttendance?.clockInLng}
            employeeLabel={
              todayAttendance?.clockIn
                ? `${currentUser.name.split(' ')[0]} (${todayAttendance.clockInDistanceMtr ?? 0}m)`
                : undefined
            }
            isInsideRadius={
              Boolean(todayAttendance?.clockInIsInRadius) ||
              todayAttendance?.workMode === 'WFH' ||
              todayAttendance?.workMode === 'WFA'
            }
            heightClassName="h-64"
          />

          {/* Status Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">Toleransi Geofence</p>
              <p className="text-sm font-black text-slate-900 dark:text-white">{userOffice.radiusMeters} Meter</p>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Algoritma Haversine</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">Shift Kerja Ditugaskan</p>
              <p className="text-sm font-black text-slate-900 dark:text-white">{userShift.name}</p>
              <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold font-mono">
                {userShift.startTime} - {userShift.endTime} WIB
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">Toleransi Keterlambatan</p>
              <p className="text-sm font-black text-slate-900 dark:text-white">{userShift.gracePeriodMinutes} Menit</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Grace period sistem otomatis</p>
            </div>
          </div>
        </div>

        {/* Right Col: Today's GPS & Clock Log */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Verifikasi GPS & Waktu Presensi Hari Ini
          </h3>

          {todayAttendance?.clockIn ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Navigation className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    Telemetri GPS Masuk
                  </span>
                  {isAttendanceFlagged(todayAttendance) ? (
                    <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Ada Peringatan
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      {todayAttendance.isVerified ? 'Disetujui Sah' : 'GPS Terverifikasi'}
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Jam Masuk:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {todayAttendance.clockIn} WIB
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Jam Pulang:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {todayAttendance.clockOut ? `${todayAttendance.clockOut} WIB` : 'Belum Keluar'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Jarak dari Kantor:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {todayAttendance.clockInDistanceMtr ?? 18} Meter
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Radius Geofence:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      Valid (Maks {userOffice.radiusMeters}m)
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-indigo-200/60 dark:border-indigo-800/40 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  Koordinat: {todayAttendance.clockInLat?.toFixed(5) || -6.22384}, {todayAttendance.clockInLng?.toFixed(5) || 106.83011}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Status Kehadiran:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 capitalize">
                    {todayAttendance.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Mode Pekerjaan:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{todayAttendance.workMode}</span>
                </div>
                {todayAttendance.notes && (
                  <div className="pt-1 text-[11px] text-slate-600 dark:text-slate-300 italic">
                    &ldquo;{todayAttendance.notes}&rdquo;
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-12 px-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
              <MapPin className="w-12 h-12 mx-auto text-slate-400 dark:text-slate-500" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Belum Melakukan Presensi Hari Ini
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  Klik tombol di bawah untuk verifikasi lokasi GPS dan rekam presensi Anda.
                </p>
              </div>
              <button
                onClick={onOpenClockIn}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs"
              >
                Buka Presensi GPS
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Historical Logs Table */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Riwayat Presensi Periode September 2026
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            Total {userAttendances.length} Hari Tercatat
          </span>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                <th className="p-3">Tanggal</th>
                <th className="p-3">Verifikasi GPS</th>
                <th className="p-3">Jam Masuk</th>
                <th className="p-3">Jam Pulang</th>
                <th className="p-3">Status</th>
                <th className="p-3">Mode</th>
                <th className="p-3">Jarak GPS</th>
                <th className="p-3">Catatan / Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {userAttendances.map((att) => (
                <tr key={att.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="p-3 font-semibold text-slate-900 dark:text-white">{att.date}</td>
                  <td className="p-3">
                    {isAttendanceFlagged(att) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                        <AlertTriangle className="w-3 h-3" />
                        Ada Peringatan ({evaluateAttendanceRisk(att).reason})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        <ShieldCheck className="w-3 h-3" />
                        {att.isVerified ? 'Disetujui Sah' : 'GPS Valid'}
                      </span>
                    )}
                  </td>
                  <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                    {att.clockIn || '--:--'}
                  </td>
                  <td className="p-3 font-mono text-slate-600 dark:text-slate-400">
                    {att.clockOut || '--:--'}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        att.status === 'tepat_waktu'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : att.status === 'terlambat'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : att.status === 'lembur'
                          ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {att.status === 'tepat_waktu'
                        ? 'Tepat Waktu'
                        : att.status === 'terlambat'
                        ? `Terlambat (${att.lateMinutes}m)`
                        : att.status === 'lembur'
                        ? `Lembur (${att.overtimeMinutes}m)`
                        : att.status}
                    </span>
                  </td>
                  <td className="p-3 font-semibold text-slate-700 dark:text-slate-300">{att.workMode}</td>
                  <td className="p-3 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                    {att.clockInDistanceMtr !== undefined ? `${att.clockInDistanceMtr}m` : '-'}
                  </td>
                  <td className="p-3 text-slate-600 dark:text-slate-400 text-[11px] truncate max-w-xs">
                    {att.notes || '-'}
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
