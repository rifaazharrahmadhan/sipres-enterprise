import React, { useState, useMemo } from 'react';
import {
  QrCode,
  Calendar,
  Search,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Users,
  History,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { AttendanceRecord, Shift, User } from '../types/attendance';
import { UserAvatar } from '../components/UserAvatar';
import { isEmployeeAlpaOnDate } from '../utils/attendanceStatusUtils';

type BarcodeStatusFilter = 'all' | 'scanned' | 'on_time' | 'late' | 'not_scanned' | 'alpa';

export const BarcodeAttendanceView: React.FC = () => {
  const {
    users,
    shifts,
    holidays,
    attendances,
    leaveRequests,
    remoteWorkRequests,
    todayDate,
    refreshRealtimeData,
  } = useAttendance();

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [selectedShiftId, setSelectedShiftId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<BarcodeStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isRealtimeToday = selectedDate === todayDate;

  // Monitor only regular employees (exclude the 1 Admin & 1 HRD accounts)
  const employees = useMemo(
    () => users.filter((u) => u.role === 'employee'),
    [users]
  );

  // Map attendance records for selectedDate
  const dateAttendancesByUser = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendances
      .filter((a) => a.date === selectedDate)
      .forEach((a) => {
        map.set(a.userId, a);
      });
    return map;
  }, [attendances, selectedDate]);

  // Approved remote work (WFH/WFA) for selectedDate
  const approvedRemoteByUser = useMemo(() => {
    const map = new Map<string, string>();
    remoteWorkRequests
      .filter((r) => r.date === selectedDate && r.status === 'approved')
      .forEach((r) => {
        map.set(r.userId, r.workMode);
      });
    return map;
  }, [remoteWorkRequests, selectedDate]);

  // Approved leave/izin/sakit covering selectedDate
  const approvedLeaveByUser = useMemo(() => {
    const map = new Map<string, string>();
    leaveRequests
      .filter(
        (l) =>
          l.status === 'approved' &&
          l.startDate <= selectedDate &&
          l.endDate >= selectedDate
      )
      .forEach((l) => {
        const label =
          l.type === 'sakit'
            ? 'Sakit'
            : l.type === 'cuti_tahunan' || l.type === 'cuti_khusus'
            ? 'Cuti'
            : 'Izin';
        map.set(l.userId, label);
      });
    return map;
  }, [leaveRequests, selectedDate]);

  // Helper evaluate each employee status on selectedDate
  const getEmployeeBarcodeRow = (emp: User) => {
    const record = dateAttendancesByUser.get(emp.id);
    const remoteMode = approvedRemoteByUser.get(emp.id);
    const leaveLabel = approvedLeaveByUser.get(emp.id);

    const isBarcodeOrPresent = Boolean(record?.clockIn);
    const isLate = record?.status === 'terlambat';
    const isOnTime = Boolean(record?.clockIn) && !isLate;
    const isAlpa = isEmployeeAlpaOnDate({
      employee: emp,
      dateStr: selectedDate,
      todayStr: todayDate,
      shifts,
      holidays,
      attendances,
      leaveRequests,
      remoteWorkRequests,
    });

    return {
      employee: emp,
      record,
      remoteMode,
      leaveLabel,
      isScanned: isBarcodeOrPresent,
      isLate,
      isOnTime,
      isAlpa,
    };
  };

  const allEmployeeRows = useMemo(
    () => employees.map(getEmployeeBarcodeRow),
    [
      employees,
      dateAttendancesByUser,
      approvedRemoteByUser,
      approvedLeaveByUser,
      selectedDate,
      todayDate,
      shifts,
      holidays,
      attendances,
      leaveRequests,
      remoteWorkRequests,
    ]
  );

  // Global daily summary metrics
  const summaryStats = useMemo(() => {
    const total = allEmployeeRows.length;
    const scanned = allEmployeeRows.filter((r) => r.isScanned).length;
    const onTime = allEmployeeRows.filter((r) => r.isOnTime).length;
    const late = allEmployeeRows.filter((r) => r.isLate).length;
    const notScanned = allEmployeeRows.filter((r) => !r.isScanned).length;
    return { total, scanned, onTime, late, notScanned };
  }, [allEmployeeRows]);

  // Group employees per shift + apply filters
  const shiftGroups = useMemo(() => {
    const fallbackShiftId = shifts[0]?.id || 'shift-01';
    const knownShiftIds = new Set(shifts.map((s) => s.id));
    const query = searchQuery.trim().toLowerCase();

    const targetShifts: Shift[] =
      selectedShiftId === 'all'
        ? shifts
        : shifts.filter((s) => s.id === selectedShiftId);

    return targetShifts.map((shift) => {
      const shiftRows = allEmployeeRows.filter((row) => {
        const empShiftId =
          row.employee.shiftId && knownShiftIds.has(row.employee.shiftId)
            ? row.employee.shiftId
            : fallbackShiftId;
        if (empShiftId !== shift.id) return false;

        if (statusFilter === 'scanned' && !row.isScanned) return false;
        if (statusFilter === 'on_time' && !row.isOnTime) return false;
        if (statusFilter === 'late' && !row.isLate) return false;
        if (statusFilter === 'not_scanned' && row.isScanned) return false;
        if (statusFilter === 'alpa' && !row.isAlpa) return false;

        if (query) {
          const matchName = (row.employee.name || '').toLowerCase().includes(query);
          const matchNik = (row.employee.nik || '').toLowerCase().includes(query);
          const matchDept = (row.employee.department || '').toLowerCase().includes(query);
          if (!matchName && !matchNik && !matchDept) return false;
        }
        return true;
      });

      const allShiftTotal = allEmployeeRows.filter((row) => {
        const empShiftId =
          row.employee.shiftId && knownShiftIds.has(row.employee.shiftId)
            ? row.employee.shiftId
            : fallbackShiftId;
        return empShiftId === shift.id;
      });

      return {
        shift,
        rows: shiftRows,
        totalInShift: allShiftTotal.length,
        scannedCount: allShiftTotal.filter((r) => r.isScanned).length,
        lateCount: allShiftTotal.filter((r) => r.isLate).length,
        unscannedCount: allShiftTotal.filter((r) => !r.isScanned).length,
      };
    });
  }, [shifts, allEmployeeRows, selectedShiftId, statusFilter, searchQuery]);

  const formattedSelectedDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return selectedDate;
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [selectedDate]);

  return (
    <div className="space-y-5 animate-in fade-in duration-200 pb-10">
      {/* Header & Mode Indicator */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            {isRealtimeToday ? (
              <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Live Realtime Hari Ini</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <History className="w-3.5 h-3.5" />
                <span>Mode Histori Harian</span>
              </span>
            )}
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {formattedSelectedDate}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <QrCode className="w-6 h-6 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>Presensi Barcode Karyawan</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Pemantauan presensi barcode harian per shift: terdeteksi langsung siapa yang hadir, terlambat, lembur, pulang, atau alpa.
          </p>
        </div>

        {/* Date Picker & Refresh for Today Realtime / Past History */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
            title="Muat ulang data absen barcode real-time"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <input
              type="date"
              value={selectedDate}
              max={todayDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              aria-label="Pilih tanggal absen barcode"
              className="bg-transparent text-xs font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-hidden cursor-pointer"
            />
          </div>
          {!isRealtimeToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayDate)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Kembali ke Hari Ini
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Total Karyawan
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {summaryStats.total}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Sudah Scan Barcode
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
            {summaryStats.scanned}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Tepat Waktu
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {summaryStats.onTime}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Terlambat
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {summaryStats.late}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {isRealtimeToday ? 'Belum Scan' : 'Tidak Scan'}
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {summaryStats.notScanned}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        {/* Shift Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedShiftId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              selectedShiftId === 'all'
                ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Semua Shift ({shifts.length})
          </button>
          {shifts.map((shift) => (
            <button
              key={shift.id}
              type="button"
              onClick={() => setSelectedShiftId(shift.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                selectedShiftId === shift.id
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {shift.name.split(' (')[0]} · {shift.startTime}
            </button>
          ))}
        </div>

        {/* Status Filter & Search */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as BarcodeStatusFilter)}
            aria-label="Filter status kehadiran barcode"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="scanned">Sudah Scan</option>
            <option value="on_time">Tepat Waktu</option>
            <option value="late">Terlambat</option>
            <option value="not_scanned">
              {isRealtimeToday ? 'Belum Scan' : 'Tidak Scan'}
            </option>
            <option value="alpa">Alpa (Lewat Shift)</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau NIK..."
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 w-48 sm:w-56"
            />
          </div>
        </div>
      </div>

      {/* Per-Shift Attendance Tables */}
      <div className="space-y-5">
        {shiftGroups.map(({ shift, rows, totalInShift, scannedCount, lateCount, unscannedCount }) => (
          <section
            key={shift.id}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden"
          >
            {/* Shift Header */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    {shift.name}
                  </h2>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Jam Kerja {shift.startTime} - {shift.endTime} WIB · Toleransi {shift.gracePeriodMinutes} mnt
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  {totalInShift} Pegawai
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                  {scannedCount} Scan
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                  {lateCount} Terlambat
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                  {unscannedCount} {isRealtimeToday ? 'Belum' : 'Absen'}
                </span>
              </div>
            </div>

            {/* Table */}
            {rows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 w-10">No</th>
                      <th className="py-3 px-4">Karyawan &amp; NIK</th>
                      <th className="py-3 px-4">Divisi &amp; Jabatan</th>
                      <th className="py-3 px-4">Scan Masuk</th>
                      <th className="py-3 px-4 text-center">Lembur</th>
                      <th className="py-3 px-4 text-center">Scan Pulang</th>
                      <th className="py-3 px-4">Status Barcode</th>
                      <th className="py-3 px-4">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {rows.map((row, idx) => {
                      const { employee, record, remoteMode, leaveLabel, isScanned, isLate, isAlpa } = row;
                      const isConfirmedOut = Boolean(record?.employeeConfirmedOut || record?.clockOut);
                      const hasOvertimeActive = Boolean(record?.isOvertimeActive);
                      const overtimeMins = record?.overtimeMinutes || 0;
                      return (
                        <tr
                          key={employee.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                src={employee.avatar}
                                alt={employee.name}
                                className="w-8 h-8 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-white truncate">
                                  {employee.name}
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {employee.nik}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {employee.department}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {employee.position}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {record?.clockIn ? `${record.clockIn} WIB` : '—'}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {hasOvertimeActive ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold font-mono tabular-nums">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>Aktif{record?.overtimeStart ? ` ${record.overtimeStart}` : ''}</span>
                              </span>
                            ) : overtimeMins > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold font-mono tabular-nums">
                                +{overtimeMins} mnt
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {isConfirmedOut ? (
                              <span
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400"
                                title={record?.clockOut ? `Sudah pulang pukul ${record.clockOut} WIB` : 'Sudah pulang'}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {isScanned ? (
                              isLate ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    Terlambat
                                    {record?.lateMinutes ? ` (+${record.lateMinutes} mnt)` : ''}
                                  </span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Tepat Waktu</span>
                                </span>
                              )
                            ) : leaveLabel ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                                <Users className="w-3.5 h-3.5 shrink-0" />
                                <span>{leaveLabel} Disetujui</span>
                              </span>
                            ) : remoteMode ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Izin {remoteMode}</span>
                              </span>
                            ) : isAlpa ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Alpa</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{isRealtimeToday ? 'Belum Scan' : 'Tidak Scan'}</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate">
                            {record?.notes
                              ? record.notes
                              : leaveLabel
                              ? `Karyawan tercatat ${leaveLabel.toLowerCase()} resmi pada tanggal ini.`
                              : remoteMode
                              ? `Disetujui bekerja jarak jauh (${remoteMode}).`
                              : isAlpa
                              ? 'Melewati batas jam shift tanpa presensi atau surat izin (Alpa).'
                              : isRealtimeToday
                              ? 'Menunggu scan barcode harian di resepsionis/kiosk.'
                              : 'Tidak ada catatan scan barcode pada tanggal ini.'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada data karyawan pada shift ini yang cocok dengan filter pencarian.
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
