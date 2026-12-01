import React, { useRef } from 'react';
import {
  Printer,
  Download,
  Building,
  CheckCircle,
  FileSpreadsheet,
  X,
  FileText,
  DollarSign,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ExportDropdownButton } from './ExportDropdownButton';
import { ExportFormat, runExportFormat } from '../utils/exportUtils';

interface PrintReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodName?: string;
  departmentFilter?: string;
}

export const PrintReportModal: React.FC<PrintReportModalProps> = ({
  isOpen,
  onClose,
  periodName = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
  departmentFilter = 'Semua Departemen',
}) => {
  const { payrollData, currentUser, users, companyProfile, showToast, isHRD } = useAttendance();
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  if (!isOpen) return null;

  const adminUser = users.find((u) => u.role === 'admin' || u.id === 'usr-admin-1');
  const hrdUser = users.find((u) => u.role === 'manager' || u.id === 'usr-hrd-1');
  const adminName = adminUser?.name || 'Rifa Azhar Rahmadhan';
  const adminPosition = adminUser?.position || 'Staff Administrasi Personalia & HR';
  const hrdName = currentUser.role === 'manager' ? currentUser.name : (hrdUser?.name || 'Marshela Sachio');
  const hrdPosition = hrdUser?.position || 'Head of People & Culture / HR Manager';

  const filteredData =
    departmentFilter === 'Semua Departemen'
      ? payrollData
      : payrollData.filter((p) => p.department === departmentFilter);

  // Totals calculations
  const totalEmployees = filteredData.length;
  const totalPresent = filteredData.reduce((acc, curr) => acc + curr.presentDays, 0);
  const totalWorkDays = filteredData.reduce((acc, curr) => acc + curr.workDaysCount, 0);
  const attendanceRate = totalWorkDays > 0 ? ((totalPresent / totalWorkDays) * 100).toFixed(1) : '100';
  const totalLateMinutes = filteredData.reduce((acc, curr) => acc + curr.totalLateMinutes, 0);
  const totalOvertimeHours = filteredData.reduce((acc, curr) => acc + curr.overtimeHours, 0);
  const totalBasicSalary = filteredData.reduce((acc, curr) => acc + curr.basicSalary, 0);
  const totalOvertimePay = filteredData.reduce((acc, curr) => acc + curr.overtimePay, 0);
  const totalNetPayroll = filteredData.reduce(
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

  const handlePrint = () => {
    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = doc.internal.pageSize.getWidth();
      const now = new Date();

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(companyProfile.companyName.toUpperCase(), 14, 15.5);

      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`${companyProfile.appBrandName} • Web: ${companyProfile.website}`, 14, 20.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(`Tanggal Cetak: ${now.toLocaleDateString('id-ID')}`, pageWidth - 14, 16, { align: 'right' });
      doc.text(
        `REF: PAYROLL-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
        pageWidth - 14,
        20.5,
        { align: 'right' }
      );

      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.6);
      doc.line(14, 24, pageWidth - 14, 24);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('LAPORAN REKAPITULASI PRESENSI, LEMBUR, DAN PENGGAJIAN', pageWidth / 2, 31, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Periode: ${periodName}   •   Divisi: ${departmentFilter}`, pageWidth / 2, 36, { align: 'center' });

      const head = isHRD
        ? [['No', 'NIK & Karyawan', 'Departemen', 'Hadir', 'Telat (Mnt)', 'Lembur', 'Sakit/Cuti', 'Alpa', 'Gaji Pokok', 'Lembur (+)', 'Potongan (-)', 'Est. Gaji Bersih']]
        : [['No', 'NIK & Karyawan', 'Departemen', 'Hadir', 'Telat (Mnt)', 'Lembur', 'Sakit/Cuti', 'Alpa']];

      const body =
        filteredData.length > 0
          ? filteredData.map((row, idx) => {
              const alphaDed = row.alphaDeduction ?? row.alphaDays * 200000;
              const totalDed = row.lateDeduction + alphaDed;
              const netPay =
                row.netSalaryEstimate ??
                Math.max(0, row.basicSalary + row.overtimePay - totalDed);
              return isHRD
                ? [
                    idx + 1,
                    `${row.name}\nNIK: ${row.nik}`,
                    row.department,
                    `${row.presentDays} / ${row.workDaysCount}`,
                    `${row.lateDays} hr (${row.totalLateMinutes}m)`,
                    `${row.overtimeHours} Jam`,
                    `S: ${row.sickDays} | C: ${row.leaveDays}`,
                    `${row.alphaDays} Hari`,
                    formatRupiah(row.basicSalary),
                    `+${formatRupiah(row.overtimePay)}`,
                    totalDed > 0 ? `-${formatRupiah(totalDed)}` : formatRupiah(0),
                    formatRupiah(netPay),
                  ]
                : [
                    idx + 1,
                    `${row.name}\nNIK: ${row.nik}`,
                    row.department,
                    `${row.presentDays} / ${row.workDaysCount}`,
                    `${row.lateDays} hr (${row.totalLateMinutes}m)`,
                    `${row.overtimeHours} Jam`,
                    `S: ${row.sickDays} | C: ${row.leaveDays}`,
                    `${row.alphaDays} Hari`,
                  ];
            })
          : [['-', 'Belum ada data rekap untuk periode ini', '-', '-', '-', '-', '-', '-']];

      autoTable(doc, {
        startY: 42,
        head,
        body,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 41, 59] },
        headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
        margin: { left: 14, right: 14 },
      });

      const pageHeight = doc.internal.pageSize.getHeight();
      const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 70) + 12;
      let sigY = finalY;
      if (sigY + 30 > pageHeight - 10) {
        doc.addPage();
        sigY = 20;
      }

      const leftX = pageWidth * 0.27;
      const rightX = pageWidth * 0.73;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Disusun Oleh (Admin):', leftX, sigY, { align: 'center' });
      doc.text('Disahkan Oleh (HRD):', rightX, sigY, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(adminName, leftX, sigY + 18, { align: 'center' });
      doc.text(hrdName, rightX, sigY + 18, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(adminPosition, leftX, sigY + 22.5, { align: 'center' });
      doc.text(hrdPosition, rightX, sigY + 22.5, { align: 'center' });

      const fileName = `Laporan_Rekap_Presensi_${periodName.replace(/\s+/g, '_')}.pdf`;
      doc.save(fileName);
      showToast('Dokumen PDF Berhasil Dibuat', `Berkas ${fileName} berhasil diunduh.`, 'success');
    } catch (err) {
      console.error('PrintReportModal PDF error:', err);
      try {
        window.print();
      } catch {}
    }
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
        ? `Laporan_Rekap_Presensi_Payroll_${periodName.replace(' ', '_')}`
        : `Laporan_Rekap_Kehadiran_${periodName.replace(' ', '_')}`,
      title: isHRD
        ? 'Laporan Rekapitulasi Presensi & Payroll'
        : 'Laporan Rekapitulasi Kehadiran Karyawan',
      subtitle: `Periode: ${periodName} • Divisi: ${departmentFilter}`,
      headers,
      rows,
      companyProfile,
      orientation: 'landscape',
    });

    const fmtLabel = format === 'pdf' ? 'PDF' : format === 'word' ? 'Word' : 'Excel';
    showToast(`Ekspor ${fmtLabel} Berhasil`, `Berkas laporan (${fmtLabel}) telah diunduh ke komputer Anda.`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
        {/* Top Floating Control Bar (Hidden during Print) */}
        <div className="relative z-20 px-6 py-4 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                {isHRD
                  ? 'Pratinjau Cetak Laporan Rekapitulasi Presensi & Payroll'
                  : 'Pratinjau Cetak Laporan Rekapitulasi Kehadiran Karyawan'}
              </h2>
              <p className="text-xs text-slate-400">
                {isHRD
                  ? 'Format Resmi Standard Rujukan Penggajian (Payroll Slip Reference)'
                  : 'Format Resmi Rekapitulasi Kehadiran, Keterlambatan & Jam Lembur'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ExportDropdownButton
              variant="dark"
              label="Ekspor Data"
              onSelectFormat={handleExportData}
            />
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Dokumen (PDF)</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Paper Document Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 print:bg-white print:p-0">
          <div
            ref={printAreaRef}
            className="max-w-4xl mx-auto bg-white p-8 sm:p-10 rounded-2xl shadow-md border border-slate-200 print:border-none print:shadow-none print:p-4 text-slate-900 space-y-6"
          >
            {/* Header Instansi / Perusahaan */}
            <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-indigo-900 text-white flex items-center justify-center font-black text-2xl shadow-sm">
                  <Building className="w-8 h-8" />
                </div>
                <div>
                  <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 uppercase">
                    {companyProfile.companyName}
                  </h1>
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    {companyProfile.appBrandName}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {companyProfile.address} | Telp: {companyProfile.phone} | {companyProfile.website}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-slate-900 text-white">
                  DOKUMEN RESMI
                </span>
                <p className="text-[10px] font-mono text-slate-500 mt-1">
                  REF: {isHRD ? 'PAYROLL' : 'REKAP'}-{new Date().getFullYear()}-{String(new Date().getMonth() + 1).padStart(2, '0')}
                </p>
                <p className="text-[10px] text-slate-500">
                  Tanggal Cetak: {new Date().toLocaleDateString('id-ID')}
                </p>
              </div>
            </div>

            {/* Document Title & Period */}
            <div className="text-center space-y-1">
              <h2 className="text-base sm:text-lg font-black tracking-wider uppercase underline underline-offset-4 text-slate-900">
                {isHRD
                  ? 'LAPORAN REKAPITULASI PRESENSI, LEMBUR, DAN PENGGAJIAN'
                  : 'LAPORAN REKAPITULASI KEHADIRAN, KETERLAMBATAN, DAN LEMBUR'}
              </h2>
              <p className="text-xs text-slate-600 font-semibold">
                Periode:{' '}
                <span className="text-indigo-900 font-bold">{periodName}</span> • Divisi:{' '}
                <span className="text-indigo-900 font-bold">{departmentFilter}</span>
              </p>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500">Total Karyawan</p>
                <p className="text-base font-black text-slate-900">{totalEmployees} Orang</p>
                <p className="text-[10px] text-slate-500">Tingkat Hadir: {attendanceRate}%</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500">Total Jam Lembur</p>
                <p className="text-base font-black text-indigo-700">{totalOvertimeHours} Jam</p>
                <p className="text-[10px] text-slate-500">
                  {isHRD ? `Biaya: ${formatRupiah(totalOvertimePay)}` : 'Akumulasi lembur karyawan'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500">Total Hadir Kerja</p>
                <p className="text-base font-black text-emerald-600">{totalPresent} Presensi</p>
                <p className="text-[10px] text-slate-500">
                  Tingkat Kehadiran: {attendanceRate}%
                </p>
              </div>
              {isHRD ? (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <p className="text-[10px] font-semibold text-indigo-700">Total Anggaran Payroll</p>
                  <p className="text-base font-black text-indigo-950">
                    {formatRupiah(totalNetPayroll)}
                  </p>
                  <p className="text-[10px] text-indigo-600">Gaji Pokok + Lembur - Potongan</p>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-semibold text-slate-500">Status Laporan</p>
                  <p className="text-base font-black text-slate-800">Rekap Kehadiran</p>
                  <p className="text-[10px] text-slate-400">Verifikasi Resmi Admin</p>
                </div>
              )}
            </div>

            {/* Data Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-[10px] sm:text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                    <th className="p-2 sm:p-2.5">No</th>
                    <th className="p-2 sm:p-2.5">NIK & Karyawan</th>
                    <th className="p-2 sm:p-2.5">Departemen</th>
                    <th className="p-2 sm:p-2.5 text-center">Hadir</th>
                    <th className="p-2 sm:p-2.5 text-center">Telat (Mnt)</th>
                    <th className="p-2 sm:p-2.5 text-center">Lembur</th>
                    <th className="p-2 sm:p-2.5 text-center">Sakit/Cuti</th>
                    <th className="p-2 sm:p-2.5 text-center">Alpa</th>
                    {isHRD && (
                      <>
                        <th className="p-2 sm:p-2.5 text-right">Gaji Pokok</th>
                        <th className="p-2 sm:p-2.5 text-right">Lembur (+)</th>
                        <th className="p-2 sm:p-2.5 text-right">Potongan (-)</th>
                        <th className="p-2 sm:p-2.5 text-right font-black">Est. Gaji Bersih</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredData.map((row, idx) => {
                    const alphaDed = row.alphaDeduction ?? row.alphaDays * 200000;
                    const totalDed = row.lateDeduction + alphaDed;
                    const netPay =
                      row.netSalaryEstimate ??
                      Math.max(0, row.basicSalary + row.overtimePay - totalDed);
                    return (
                    <tr key={row.userId} className="hover:bg-slate-50/50">
                      <td className="p-2 sm:p-2.5 text-slate-500">{idx + 1}</td>
                      <td className="p-2 sm:p-2.5">
                        <p className="font-bold text-slate-900">{row.name}</p>
                        <p className="font-mono text-[9px] text-slate-500">{row.nik}</p>
                      </td>
                      <td className="p-2 sm:p-2.5 text-slate-700">{row.department}</td>
                      <td className="p-2 sm:p-2.5 text-center font-bold text-slate-800">
                        {row.presentDays} / {row.workDaysCount}
                      </td>
                      <td className="p-2 sm:p-2.5 text-center">
                        <span
                          className={`font-semibold ${
                            row.totalLateMinutes > 0 ? 'text-amber-600' : 'text-slate-500'
                          }`}
                        >
                          {row.lateDays} hr ({row.totalLateMinutes}m)
                        </span>
                      </td>
                      <td className="p-2 sm:p-2.5 text-center font-bold text-indigo-700">
                        {row.overtimeHours} Jam
                      </td>
                      <td className="p-2 sm:p-2.5 text-center text-slate-600">
                        S: {row.sickDays} | C: {row.leaveDays}
                      </td>
                      <td className="p-2 sm:p-2.5 text-center">
                        <span className={row.alphaDays > 0 ? 'font-bold text-rose-700' : 'text-slate-500'}>
                          {row.alphaDays} Hari
                        </span>
                      </td>
                      {isHRD && (
                        <>
                          <td className="p-2 sm:p-2.5 text-right font-mono">
                            {formatRupiah(row.basicSalary)}
                          </td>
                          <td className="p-2 sm:p-2.5 text-right font-mono text-emerald-700 font-bold">
                            +{formatRupiah(row.overtimePay)}
                          </td>
                          <td className="p-2 sm:p-2.5 text-right font-mono text-rose-700 font-bold">
                            {totalDed > 0 ? `-${formatRupiah(totalDed)}` : formatRupiah(0)}
                          </td>
                          <td className="p-2 sm:p-2.5 text-right font-mono font-black text-slate-900 bg-slate-50/80">
                            {formatRupiah(netPay)}
                          </td>
                        </>
                      )}
                    </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100/90 font-bold border-t-2 border-slate-300">
                    <td colSpan={8} className="p-2.5 text-right uppercase tracking-wider text-xs">
                      Total Akumulasi Periode:
                    </td>
                    {isHRD && (
                      <>
                        <td className="p-2.5 text-right font-mono text-xs">
                          {formatRupiah(totalBasicSalary)}
                        </td>
                        <td className="p-2.5 text-right font-mono text-xs text-emerald-700">
                          +{formatRupiah(totalOvertimePay)}
                        </td>
                        <td className="p-2.5 text-right font-mono text-xs text-rose-700">
                          -{formatRupiah(filteredData.reduce((acc, c) => acc + c.lateDeduction + (c.alphaDeduction ?? c.alphaDays * 200000), 0))}
                        </td>
                        <td className="p-2.5 text-right font-mono font-black text-indigo-900 text-xs bg-indigo-50">
                          {formatRupiah(totalNetPayroll)}
                        </td>
                      </>
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Catatan / Keterangan Resmi */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[10px] text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">Keterangan & Catatan Validasi:</p>
              <ul className="list-disc list-inside space-y-0.5">
                <li>
                  Presensi didasarkan pada rekam sensor GPS presisi dengan toleransi geofence kantor dan stempel waktu server valid.
                </li>
                <li>
                  Upah lembur dihitung Rp 100.000/jam; potongan Alpa Rp 200.000/hari; keterlambatan ≤10 menit dipotong Rp 20.000 dan bertambah Rp 10.000 per kelipatan 10 menit berikutnya (keduanya tetap dihitung jika terlambat &amp; lembur).
                </li>
                <li>
                  Surat keterangan sakit didukung lampiran PDF resmi dari fasilitas kesehatan yang terdaftar.
                </li>
              </ul>
            </div>

            {/* Signature & Approval Block */}
            <div className="pt-8 border-t border-slate-200 grid grid-cols-3 gap-4 text-xs text-center">
              <div className="space-y-14">
                <p className="text-slate-500 font-semibold">Disiapkan Oleh (Admin):</p>
                <div>
                  <p className="font-bold text-slate-900 underline">{adminName}</p>
                  <p className="text-[10px] text-slate-500">{adminPosition}</p>
                </div>
              </div>

              <div className="space-y-14">
                <p className="text-slate-500 font-semibold">Disahkan Oleh (HRD):</p>
                <div>
                  <p className="font-bold text-slate-900 underline">{hrdName}</p>
                  <p className="text-[10px] text-slate-500">{hrdPosition}</p>
                </div>
              </div>

              <div className="space-y-14">
                <p className="text-slate-500 font-semibold">Disetujui Oleh (Direktur Utama):</p>
                <div>
                  <p className="font-bold text-slate-900 underline">Ir. Hendra Gunawan, M.T</p>
                  <p className="text-[10px] text-slate-500">Chief Executive Officer (CEO)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
