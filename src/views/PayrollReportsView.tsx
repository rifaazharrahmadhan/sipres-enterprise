import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Download,
  Filter,
  DollarSign,
  TrendingUp,
  Clock,
  AlertTriangle,
  Building,
  Search,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { PrintReportModal } from '../components/PrintReportModal';
import { ExportDropdownButton } from '../components/ExportDropdownButton';
import { ExportFormat, runExportFormat } from '../utils/exportUtils';

export const PayrollReportsView: React.FC = () => {
  const { payrollData, companyProfile, showToast, isHRD } = useAttendance();

  const [departmentFilter, setDepartmentFilter] = useState('Semua Departemen');
  const [searchTerm, setSearchTerm] = useState('');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const currentPeriodName = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const periodSlug = currentPeriodName.replace(/\s+/g, '_');

  const departments = [
    'Semua Departemen',
    ...Array.from(new Set(payrollData.map((p) => p.department).filter(Boolean))),
  ];

  const filteredData = payrollData.filter((item) => {
    const matchesDept =
      departmentFilter === 'Semua Departemen' || item.department === departmentFilter;
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.nik.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDept && matchesSearch;
  });

  const totalEmployees = filteredData.length;
  const totalOvertimeHours = Number(
    filteredData.reduce((acc, curr) => acc + curr.overtimeHours, 0).toFixed(2)
  );
  const totalPayrollEst = filteredData.reduce(
    (acc, curr) =>
      acc +
      (curr.netSalaryEstimate ??
        Math.max(0, curr.basicSalary + curr.overtimePay - curr.lateDeduction - (curr.alphaDeduction || 0))),
    0
  );

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleExportData = (format: ExportFormat) => {
    const headers = isHRD
      ? [
          'NIK',
          'Nama Karyawan',
          'Departemen',
          'Jabatan',
          'Gaji Pokok',
          'Hari Kerja',
          'Hadir',
          'Tepat Waktu',
          'Terlambat (Hari)',
          'Total Menit Telat',
          'Lembur (Jam)',
          'Sakit',
          'Cuti',
          'Alpa',
          'Potongan Terlambat',
          'Potongan Alpa',
          'Upah Lembur',
          'Estimasi Gaji Bersih',
        ]
      : [
          'NIK',
          'Nama Karyawan',
          'Departemen',
          'Jabatan',
          'Hari Kerja',
          'Hadir',
          'Tepat Waktu',
          'Terlambat (Hari)',
          'Total Menit Telat',
          'Lembur (Jam)',
          'Sakit',
          'Cuti',
          'Alpa',
        ];

    const rows = filteredData.map((d) => {
      const alphaDed = d.alphaDeduction ?? d.alphaDays * 200000;
      const netPay =
        d.netSalaryEstimate ??
        Math.max(0, d.basicSalary + d.overtimePay - d.lateDeduction - alphaDed);
      return isHRD
        ? [
            d.nik,
            d.name,
            d.department,
            d.position,
            d.basicSalary,
            d.workDaysCount,
            d.presentDays,
            d.onTimeDays,
            d.lateDays,
            d.totalLateMinutes,
            d.overtimeHours,
            d.sickDays,
            d.leaveDays,
            d.alphaDays,
            -d.lateDeduction,
            -alphaDed,
            d.overtimePay,
            netPay,
          ]
        : [
            d.nik,
            d.name,
            d.department,
            d.position,
            d.workDaysCount,
            d.presentDays,
            d.onTimeDays,
            d.lateDays,
            d.totalLateMinutes,
            d.overtimeHours,
            d.sickDays,
            d.leaveDays,
            d.alphaDays,
          ];
    });

    runExportFormat(format, {
      filenameBase: isHRD
        ? `Rekap_Presensi_Payroll_${periodSlug}`
        : `Rekap_Kehadiran_Karyawan_${periodSlug}`,
      title: isHRD
        ? 'Laporan Rekapitulasi Presensi & Payroll'
        : 'Laporan Rekapitulasi Kehadiran Karyawan',
      subtitle: `Periode: ${currentPeriodName} • Departemen: ${departmentFilter}`,
      headers,
      rows,
      companyProfile,
      orientation: 'landscape',
    });

    const fmtLabel = format === 'pdf' ? 'PDF' : format === 'word' ? 'Word' : 'Excel';
    showToast(
      `Ekspor ${fmtLabel} Selesai`,
      `Data ${isHRD ? 'rekapitulasi payroll' : 'rekapitulasi kehadiran'} berhasil diunduh dalam format ${fmtLabel}.`,
      'success'
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {isHRD
              ? 'Laporan Rekapitulasi Presensi & Payroll'
              : 'Laporan Rekapitulasi Kehadiran Karyawan'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {isHRD
              ? 'Rujukan Data Komprehensif Kehadiran, Jam Lembur & Estimasi Penggajian Karyawan'
              : 'Rujukan Data Komprehensif Kehadiran, Keterlambatan & Jam Lembur Karyawan'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <ExportDropdownButton
            label="Ekspor Data"
            onSelectFormat={handleExportData}
          />

          <button
            onClick={() => setIsPrintModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Dokumen Resmi (PDF)</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Total Karyawan Terdaftar</span>
            <Building className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{totalEmployees} Pegawai</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Periode: {currentPeriodName} ({filteredData[0]?.workDaysCount || 0} Hari Kerja Berjalan)
          </p>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Akumulasi Lembur (Overtime)</span>
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-indigo-700 dark:text-indigo-400">{totalOvertimeHours} Jam</p>
          <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">Rp 100.000 / Jam Lembur</p>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Total Kehadiran Kerja</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {filteredData.reduce((acc, c) => acc + c.presentDays, 0)} Presensi
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Tercatat di Firestore live</p>
        </div>

        {isHRD ? (
          <div className="p-4 rounded-3xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-indigo-800 dark:text-indigo-300">
              <span className="text-xs font-semibold">Estimasi Anggaran Payroll</span>
              <DollarSign className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <p className="text-2xl font-black text-indigo-950 dark:text-indigo-100">{formatRupiah(totalPayrollEst)}</p>
            <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">Gaji Pokok + Lembur - Potongan</p>
          </div>
        ) : (
          <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Akses Data Gaji & Finansial</span>
              <Lock className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Khusus Otoritas HRD</p>
            <p className="text-[10px] text-slate-400 leading-tight">Gaji Pokok & Upah Lembur diproteksi dari tampilan Administrator.</p>
          </div>
        )}
      </div>

      {isHRD && (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5 font-black text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Aturan Kalkulasi Payroll HRD:
          </span>
          <span className="font-semibold text-rose-700 dark:text-rose-400">
            Alpa: -Rp 200.000/hari
          </span>
          <span className="font-semibold text-amber-700 dark:text-amber-400">
            Terlambat ≤10m: -Rp 20.000 (+Rp 10.000 tiap kelipatan 10m &gt;10m)
          </span>
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            Lembur: +Rp 100.000/jam (tetap dihitung plus &amp; minus jika telat + lembur)
          </span>
        </div>
      )}

      {/* Filter and Table Container */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              {departments.map((dept) => (
                <option key={dept} value={dept} className="dark:bg-slate-800">
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama karyawan / NIK..."
              className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs w-full sm:w-64"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                <th className="p-3">NIK & Karyawan</th>
                <th className="p-3">Departemen</th>
                <th className="p-3 text-center">Hadir / Total</th>
                <th className="p-3 text-center">Tepat Waktu</th>
                <th className="p-3 text-center">Terlambat</th>
                <th className="p-3 text-center">Lembur</th>
                <th className="p-3 text-center">Sakit / Cuti</th>
                <th className="p-3 text-center">Alpa</th>
                {isHRD && (
                  <>
                    <th className="p-3 text-right">Gaji Pokok</th>
                    <th className="p-3 text-right">Upah Lembur</th>
                    <th className="p-3 text-right">Potongan (Telat/Alpa)</th>
                    <th className="p-3 text-right font-black">Estimasi Take Home Pay</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 whitespace-nowrap">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={isHRD ? 12 : 8} className="p-8 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada data karyawan yang sesuai dengan filter pencarian saat ini.
                  </td>
                </tr>
              ) : (
                filteredData.map((row) => {
                  const alphaDed = row.alphaDeduction ?? row.alphaDays * 200000;
                  const totalDed = row.lateDeduction + alphaDed;
                  const netPay =
                    row.netSalaryEstimate ??
                    Math.max(0, row.basicSalary + row.overtimePay - totalDed);
                  return (
                  <tr key={row.userId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-3">
                      <p className="font-bold text-slate-900 dark:text-white">{row.name}</p>
                      <p className="font-mono text-[10px] text-slate-400">{row.nik}</p>
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-400 font-medium">{row.department}</td>
                    <td className="p-3 text-center font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {row.presentDays} / {row.workDaysCount}
                    </td>
                    <td className="p-3 text-center font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {row.onTimeDays} Hari
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`font-semibold tabular-nums ${
                          row.totalLateMinutes > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.lateDays} Hari ({row.totalLateMinutes}m)
                      </span>
                    </td>
                    <td className="p-3 text-center font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                      {row.overtimeHours} Jam
                    </td>
                    <td className="p-3 text-center text-slate-600 dark:text-slate-400 tabular-nums">
                      S: {row.sickDays} | C: {row.leaveDays}
                    </td>
                    <td className="p-3 text-center tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          row.alphaDays > 0
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.alphaDays} Hari
                      </span>
                    </td>
                    {isHRD && (
                      <>
                        <td className="p-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatRupiah(row.basicSalary)}
                        </td>
                        <td className="p-3 text-right font-mono text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                          +{formatRupiah(row.overtimePay)}
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums">
                          <span className={`font-bold ${totalDed > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}>
                            {totalDed > 0 ? `-${formatRupiah(totalDed)}` : formatRupiah(0)}
                          </span>
                          {totalDed > 0 && (
                            <p className="text-[10px] font-sans font-medium text-slate-500 dark:text-slate-400">
                              {row.lateDeduction > 0 ? `Telat -${formatRupiah(row.lateDeduction)}` : ''}
                              {row.lateDeduction > 0 && alphaDed > 0 ? ' • ' : ''}
                              {alphaDed > 0 ? `Alpa -${formatRupiah(alphaDed)}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-black text-slate-900 dark:text-white bg-slate-50/60 dark:bg-slate-800/40 tabular-nums">
                          {formatRupiah(netPay)}
                        </td>
                      </>
                    )}
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print Document Modal Component */}
      <PrintReportModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        periodName={currentPeriodName}
        departmentFilter={departmentFilter}
      />
    </div>
  );
};
