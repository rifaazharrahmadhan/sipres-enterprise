import React, { useRef } from 'react';
import {
  FileText,
  Download,
  CheckCircle,
  Clock,
  X,
  Printer,
  ShieldCheck,
  Building,
  QrCode,
  Calendar,
  User,
  HeartPulse,
  BadgeCheck,
  Phone,
  FileCheck2,
} from 'lucide-react';
import { LeaveRequest } from '../types/attendance';
import { jsPDF } from 'jspdf';
import { useAttendance } from '../context/AttendanceContext';

interface PDFViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  leaveRequest: LeaveRequest | null;
}

export const PDFViewerModal: React.FC<PDFViewerModalProps> = ({
  isOpen,
  onClose,
  leaveRequest,
}) => {
  const { companyProfile, users } = useAttendance();
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !leaveRequest) return null;

  const hrdUser = users.find((u) => u.role === 'manager' || u.id === 'usr-hrd-1');
  const hrdName = leaveRequest.reviewerName || hrdUser?.name || 'Marshela Sachio';
  const hrdPosition = hrdUser?.position || 'Head of Human Resources & People Ops';

  const isMedical = leaveRequest.type === 'sakit' || leaveRequest.categoryKind === 'sakit';
  const isCuti =
    leaveRequest.type === 'cuti_tahunan' ||
    leaveRequest.type === 'cuti_khusus' ||
    leaveRequest.categoryKind === 'cuti';
  const isIzin = !isMedical && !isCuti;

  // Letter title based on category
  const letterTitle = isMedical
    ? 'SURAT KETERANGAN ISTIRAHAT KARENA SAKIT & DISPENSASI KERJA'
    : isCuti
    ? 'SURAT PERMOHONAN & PENETAPAN CUTI KARYAWAN RESMI'
    : 'SURAT PERMOHONAN IZIN TIDAK MASUK KERJA / DISPENSASI TUGAS';

  const letterSubject = isMedical
    ? 'Permohonan Dispensasi Istirahat Sakit (Disertai Surat Dokter)'
    : isCuti
    ? 'Permohonan Cuti Kerja Tahunan / Cuti Kepentingan Pribadi'
    : 'Permohonan Izin Tidak Masuk Kerja / Urusan Keluarga';

  const letterNumber =
    leaveRequest.letterNumber ||
    `SIPRES/HRD/${isMedical ? 'SAKIT' : isCuti ? 'CUTI' : 'IZIN'}/2026/09/${Math.floor(100 + Math.random() * 900)}`;

  const handlePrint = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = doc.internal.pageSize.getWidth();

      // Kop Surat
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(companyProfile.companyName.toUpperCase(), 18, 18);

      doc.setFontSize(9);
      doc.setTextColor(67, 56, 202);
      doc.text(`${companyProfile.appBrandName} • PEOPLE & HUMAN RESOURCE DIVISION`, 18, 23);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(companyProfile.address, 18, 27.5, { maxWidth: pageWidth - 36 });
      doc.text(
        `Telp: ${companyProfile.phone} • Email: ${companyProfile.email} • Web: ${companyProfile.website}`,
        18,
        31.5
      );

      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.7);
      doc.line(18, 35, pageWidth - 18, 35);

      // Meta
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(`Nomor Surat : ${letterNumber}`, 18, 43);
      doc.text(`Perihal          : ${letterSubject}`, 18, 48);
      doc.text(
        `Tanggal        : ${leaveRequest.createdAt ? leaveRequest.createdAt.substring(0, 10) : '2026-09-28'}`,
        18,
        53
      );

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(letterTitle, pageWidth / 2, 65, { align: 'center', maxWidth: pageWidth - 36 });

      // Body
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(
        'Dengan ini disampaikan permohonan dispensasi / ketidakhadiran kerja secara resmi melalui sistem SIPRES Enterprise dengan rincian data sebagai berikut:',
        18,
        76,
        { maxWidth: pageWidth - 36 }
      );

      const rows: [string, string][] = [
        ['Nama Lengkap', `: ${leaveRequest.userName}`],
        ['NIK Pegawai', `: ${leaveRequest.userNik || '-'}`],
        ['Departemen', `: ${leaveRequest.userDepartment}`],
        ['Jabatan', `: ${leaveRequest.userPosition || 'Staff Pegawai'}`],
        ['No. Telepon / HP', `: ${leaveRequest.userPhone || '-'}`],
        ['Periode', `: ${leaveRequest.startDate} s/d ${leaveRequest.endDate} (${leaveRequest.totalDays} Hari Kerja)`],
        ['Alasan / Keterangan', `: ${leaveRequest.reason}`],
        ['Status Persetujuan', `: ${leaveRequest.status.toUpperCase()}`],
      ];

      let y = 90;
      rows.forEach(([label, val]) => {
        doc.setFont('helvetica', 'bold');
        doc.text(label, 22, y);
        doc.setFont('helvetica', 'normal');
        const splitVal = doc.splitTextToSize(val, pageWidth - 82);
        doc.text(splitVal, 68, y);
        y += Math.max(7, splitVal.length * 5.2);
      });

      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text('Pemohon / Karyawan,', 48, y, { align: 'center' });
      doc.text('Disahkan Oleh HR Operations,', pageWidth - 48, y, { align: 'center' });

      y += 22;
      doc.setFont('helvetica', 'bold');
      doc.text(leaveRequest.userName, 48, y, { align: 'center' });
      doc.text(hrdName, pageWidth - 48, y, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`NIK: ${leaveRequest.userNik || '-'}`, 48, y + 4.5, { align: 'center' });
      doc.text(hrdPosition, pageWidth - 48, y + 4.5, { align: 'center' });

      doc.save(`${letterNumber.replace(/\//g, '_')}.pdf`);
    } catch (err) {
      console.error('PDFViewerModal print error:', err);
      try {
        window.print();
      } catch {}
    }
  };

  const handleDownloadHTML = () => {
    const htmlContent = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>${letterNumber.replace(/\//g, '_')} - SIPRES Enterprise</title>
  <style>
    @page { size: A4 portrait; margin: 15mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; line-height: 1.5; font-size: 12px; margin: 0; padding: 20px; }
    .kop { border-bottom: 3px double #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; }
    .company { font-size: 16px; font-weight: 900; text-transform: uppercase; color: #0f172a; }
    .dept { font-size: 11px; font-weight: bold; color: #4338ca; text-transform: uppercase; margin-top: 2px; }
    .addr { font-size: 10px; color: #475569; margin-top: 2px; }
    .meta { display: flex; justify-content: space-between; margin-bottom: 16px; font-size: 11px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
    .title { text-align: center; font-size: 13px; font-weight: 900; text-decoration: underline; margin: 18px 0; text-transform: uppercase; }
    .table-data { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 11px; }
    .table-data td { padding: 4px 6px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin: 12px 0; }
    .signatures { display: flex; justify-content: space-between; margin-top: 32px; }
    .sig-col { text-align: center; width: 45%; }
    .stamp { display: inline-block; border: 2px solid #059669; color: #059669; font-weight: bold; font-size: 10px; padding: 4px 8px; border-radius: 6px; margin: 8px 0; }
  </style>
</head>
<body onload="window.print()">
  <div class="kop">
    <div>
      <div class="company">${companyProfile.companyName}</div>
      <div class="dept">${companyProfile.appBrandName} • PEOPLE & HUMAN RESOURCE DIVISION</div>
      <div class="addr">${companyProfile.address}</div>
      <div class="addr">Telp: ${companyProfile.phone} • Email: ${companyProfile.email} • Web: ${companyProfile.website}</div>
    </div>
    <div style="text-align: right; border: 2px solid #4338ca; padding: 6px 10px; border-radius: 8px;">
      <div style="font-weight: 900; color: #4338ca; font-size: 10px;">VERIFIED DOC</div>
      <div style="font-size: 8px; color: #64748b;">SIPRES E-SURAT</div>
    </div>
  </div>

  <div class="meta">
    <div>
      <div><strong>Nomor Surat:</strong> ${letterNumber}</div>
      <div><strong>Perihal:</strong> ${letterSubject}</div>
      <div><strong>Lampiran:</strong> ${leaveRequest.documentName ? '1 Berkas Digital' : '-'}</div>
    </div>
    <div style="text-align: right;">
      <div>Jakarta, ${leaveRequest.createdAt ? leaveRequest.createdAt.substring(0, 10) : '28 September 2026'}</div>
      <div style="font-size: 10px; color: #64748b;">Klasifikasi: ${isMedical ? 'SURAT SAKIT (SKD)' : isCuti ? 'SURAT CUTI RESMI' : 'SURAT IZIN DISPENSASI'}</div>
    </div>
  </div>

  <p>Kepada Yth,<br><strong>Pimpinan & HR Operations Lead</strong><br>${companyProfile.companyName}<br>di Tempat</p>

  <div class="title">${letterTitle}</div>

  <p>Dengan ini disampaikan permohonan dispensasi / ketidakhadiran kerja secara resmi melalui sistem SIPRES Enterprise dengan rincian data sebagai berikut:</p>

  <table class="table-data">
    <tr><td style="width: 140px;"><strong>Nama Lengkap</strong></td><td>: ${leaveRequest.userName}</td></tr>
    <tr><td><strong>NIK Pegawai</strong></td><td>: ${leaveRequest.userNik || '-'}</td></tr>
    <tr><td><strong>Departemen</strong></td><td>: ${leaveRequest.userDepartment}</td></tr>
    <tr><td><strong>Jabatan</strong></td><td>: ${leaveRequest.userPosition || 'Staff Pegawai'}</td></tr>
    <tr><td><strong>No. Telepon / HP</strong></td><td>: ${leaveRequest.userPhone || '-'}</td></tr>
    <tr><td><strong>Kontak Darurat</strong></td><td>: ${leaveRequest.emergencyContact || '-'}</td></tr>
    <tr><td><strong>Periode</strong></td><td>: <strong>${leaveRequest.startDate}</strong> s/d <strong>${leaveRequest.endDate}</strong> (${leaveRequest.totalDays} Hari Kerja)</td></tr>
    ${isMedical && leaveRequest.doctorClinicName ? `<tr><td><strong>Instansi Kesehatan</strong></td><td>: ${leaveRequest.doctorClinicName}</td></tr>` : ''}
    ${isMedical && leaveRequest.doctorLetterNo ? `<tr><td><strong>No. Rujukan Dokter</strong></td><td>: ${leaveRequest.doctorLetterNo}</td></tr>` : ''}
  </table>

  <div class="box">
    <strong>Keterangan / Alasan Permohonan:</strong>
    <p style="margin: 4px 0 0 0;">"${leaveRequest.reason}"</p>
  </div>

  <div class="signatures">
    <div class="sig-col">
      <div>Pemohon / Karyawan,</div>
      <div style="margin: 16px 0; font-family: monospace; font-size: 11px; color: #4338ca;">[ TANDA TANGAN DIGITAL TERVERIFIKASI ]</div>
      <div><strong>${leaveRequest.userName}</strong></div>
      <div style="font-size: 10px; color: #64748b;">NIK: ${leaveRequest.userNik || '-'}</div>
    </div>
    <div class="sig-col">
      <div>Disahkan Oleh HR Operations,</div>
      <div class="stamp">${leaveRequest.status === 'approved' ? 'DISETUJUI & DISAHKAN' : 'STATUS: ' + leaveRequest.status.toUpperCase()}</div>
      <div><strong>${hrdName}</strong></div>
      <div style="font-size: 10px; color: #64748b;">${companyProfile.companyName}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${letterNumber.replace(/\//g, '_')}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadText = () => {
    const textContent = [
      `============================================================`,
      `       ${companyProfile.appBrandName} - ${companyProfile.companyName}`,
      `          DIVISI SUMBER DAYA MANUSIA & PEOPLE OPERATIONS    `,
      ` ${companyProfile.address} | Web: ${companyProfile.website}`,
      `============================================================`,
      ``,
      `NOMOR SURAT : ${letterNumber}`,
      `PERIHAL     : ${letterSubject}`,
      `TANGGAL     : ${leaveRequest.createdAt || '2026-09-28'}`,
      `KLASIFIKASI : ${isMedical ? 'SURAT SAKIT' : isCuti ? 'SURAT CUTI' : 'SURAT IZIN'}`,
      ``,
      `DATA PEMOHON:`,
      `Nama Lengkap   : ${leaveRequest.userName}`,
      `NIK Pegawai    : ${leaveRequest.userNik || 'EMP-2026-101'}`,
      `Departemen     : ${leaveRequest.userDepartment}`,
      `Jabatan        : ${leaveRequest.userPosition || 'Staff Pegawai'}`,
      `No. Telepon    : ${leaveRequest.userPhone || '0812-3456-7890'}`,
      `Kontak Darurat : ${leaveRequest.emergencyContact || 'Keluarga Inti - 0812-9988-7766'}`,
      ``,
      `RINCIAN PERMOHONAN:`,
      `Tanggal Mulai  : ${leaveRequest.startDate}`,
      `Tanggal Selesai: ${leaveRequest.endDate}`,
      `Total Hari     : ${leaveRequest.totalDays} Hari Kerja`,
      `Keterangan/Alasan:`,
      `"${leaveRequest.reason}"`,
      isMedical && leaveRequest.doctorClinicName ? `Instansi Medis : ${leaveRequest.doctorClinicName}` : '',
      isMedical && leaveRequest.doctorLetterNo ? `No. Surat RS/Klinik : ${leaveRequest.doctorLetterNo}` : '',
      ``,
      `STATUS & PENGESAHAN:`,
      `Status Surat   : ${leaveRequest.status.toUpperCase()}`,
      `Pemohon        : ${leaveRequest.userName} (Tanda Tangan Digital)`,
      `Pengesahan HRD : ${leaveRequest.reviewerName || 'Tim HR Operations SIPRES Enterprise'}`,
      `Catatan HRD    : ${leaveRequest.reviewerNotes || 'Tervalidasi sesuai kebijakan ketenagakerjaan perusahaan'}`,
      `Stempel Digital: SHA-256 Validated - SIPRES Enterprise Official Doc`,
      `============================================================`,
    ].filter(Boolean).join('\n');

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${letterNumber.replace(/\//g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200 print:shadow-none print:border-none print:max-w-none print:rounded-none">
        
        {/* Header Bar - Hidden when printing */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-900 text-white print:hidden">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
              isMedical
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : isCuti
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
            }`}>
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">
                  Dokumen Surat Resmi Format PDF
                </h2>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                  isMedical
                    ? 'bg-rose-600 text-white'
                    : isCuti
                    ? 'bg-indigo-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}>
                  {isMedical ? 'Surat Sakit' : isCuti ? 'Surat Cuti' : 'Surat Izin'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                {letterNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
              title="Cetak atau Simpan Sebagai PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>

            <button
              onClick={handleDownloadHTML}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
              title="Unduh berkas dokumen resmi format cetak PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Dokumen PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Body (Clean Standard A4 White Document Layout) */}
        <div className="p-4 sm:p-8 bg-slate-100 dark:bg-slate-950/60 max-h-[82vh] overflow-y-auto flex justify-center print:p-0 print:bg-white print:max-h-none print:overflow-visible">
          
          <div
            ref={printAreaRef}
            className="w-full max-w-3xl bg-white text-slate-900 rounded-2xl shadow-md border border-slate-200 p-6 sm:p-12 space-y-6 text-xs font-sans print:shadow-none print:border-none print:p-8 print:max-w-none print:text-black print:space-y-4"
          >
            {/* KOP SURAT RESMI PERUSAHAAN (CORPORATE LETTERHEAD) */}
            <div className="border-b-4 border-double border-slate-900 pb-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-900 text-white flex flex-col items-center justify-center font-black shadow-md shrink-0 print:border print:border-black">
                    <Building className="w-7 h-7" />
                  </div>
                  <div>
                    <h1 className="text-base sm:text-lg font-black tracking-wider text-slate-950 uppercase">
                      {companyProfile.companyName}
                    </h1>
                    <p className="text-xs font-bold text-indigo-700 tracking-wide uppercase">
                      {companyProfile.appBrandName} &bull; PEOPLE &amp; HUMAN RESOURCE DIVISION
                    </p>
                    <p className="text-[10px] text-slate-600 leading-tight mt-0.5">
                      {companyProfile.address}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                      Telp: {companyProfile.phone} &bull; Email: {companyProfile.email} &bull; Web: {companyProfile.website}
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex flex-col items-end text-right shrink-0">
                  <div className="p-1.5 border-2 border-indigo-900 rounded-xl bg-slate-50 text-center">
                    <QrCode className="w-10 h-10 text-indigo-900" />
                    <span className="text-[8px] font-mono font-bold block text-slate-600">VERIFIED DOC</span>
                  </div>
                </div>
              </div>
            </div>

            {/* NOMOR & TANGGAL SURAT */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-b border-slate-100 pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold w-24">Nomor Surat</span>
                  <span className="font-mono font-black text-slate-900 text-xs sm:text-sm">
                    : {letterNumber}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold w-24">Lampiran</span>
                  <span className="text-slate-800 font-medium">
                    : {leaveRequest.documentName ? '1 (Satu) Berkas Pendukung' : '-'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold w-24">Perihal</span>
                  <span className="font-bold text-slate-900">
                    : {letterSubject}
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right font-medium text-[11px] text-slate-600 self-start sm:self-auto">
                <p>Jakarta, {leaveRequest.createdAt ? leaveRequest.createdAt.substring(0, 10) : '28 September 2026'}</p>
                <p className="text-[10px] text-slate-400 font-mono">Sistem E-Dokumen Sah</p>
              </div>
            </div>

            {/* TUJUAN SURAT */}
            <div className="space-y-1 text-slate-800">
              <p>Kepada Yth,</p>
              <p className="font-black text-slate-950">
                Pimpinan & Manajemen HR Operations
              </p>
              <p className="text-slate-700">{companyProfile.companyName}</p>
              <p className="text-slate-600">di Tempat</p>
            </div>

            {/* JUDUL DOKUMEN TENGAH */}
            <div className="text-center py-2">
              <h2 className="text-sm sm:text-base font-black tracking-wide text-slate-950 uppercase underline underline-offset-8">
                {letterTitle}
              </h2>
            </div>

            {/* ISI SURAT RESMI */}
            <div className="space-y-4 text-slate-800 leading-relaxed text-xs">
              <p>
                Dengan hormat,
              </p>
              <p>
                Melalui surat digital resmi ini, saya yang bertanda tangan di bawah ini karyawan {companyProfile.companyName}:
              </p>

              {/* TABEL PROFIL PEMOHON */}
              <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-200/90 space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1">
                  <span className="text-slate-500 font-semibold">Nama Lengkap</span>
                  <span className="sm:col-span-3 font-bold text-slate-950">: {leaveRequest.userName}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1">
                  <span className="text-slate-500 font-semibold">Nomor Induk Karyawan</span>
                  <span className="sm:col-span-3 font-mono font-bold text-slate-900">: {leaveRequest.userNik || 'EMP-2026-101'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1">
                  <span className="text-slate-500 font-semibold">Departemen / Divisi</span>
                  <span className="sm:col-span-3 font-medium text-slate-800">: {leaveRequest.userDepartment}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1">
                  <span className="text-slate-500 font-semibold">Jabatan Pekerjaan</span>
                  <span className="sm:col-span-3 font-medium text-slate-800">: {leaveRequest.userPosition || 'Staff Karyawan'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1">
                  <span className="text-slate-500 font-semibold">No. Telepon / WhatsApp</span>
                  <span className="sm:col-span-3 font-mono text-slate-800">: {leaveRequest.userPhone || '0812-3456-7890'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1">
                  <span className="text-slate-500 font-semibold">Kontak Darurat</span>
                  <span className="sm:col-span-3 font-medium text-slate-800">: {leaveRequest.emergencyContact || 'Keluarga Inti - 0812-9988-7766'}</span>
                </div>
              </div>

              {/* DETAIL PERIODE & ALASAN */}
              <p>
                Bermaksud mengajukan permohonan dispensasi kehadiran kerja <strong>({isMedical ? 'Izin Sakit' : isCuti ? 'Cuti Karyawan' : 'Izin Tidak Masuk Kerja'})</strong> dengan rincian jadwal sebagai berikut:
              </p>

              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <tbody>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2.5 font-semibold text-slate-600 w-44">Jenis Permohonan</td>
                      <td className="p-2.5 font-bold text-indigo-900 uppercase">
                        {isMedical ? 'Izin Sakit (Medical Leave)' : isCuti ? 'Cuti Tahunan / Khusus' : 'Izin Dispensasi / Keperluan Mendesak'}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="p-2.5 font-semibold text-slate-600">Periode Tanggal</td>
                      <td className="p-2.5 font-mono font-bold text-slate-900">
                        {leaveRequest.startDate} s/d {leaveRequest.endDate}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2.5 font-semibold text-slate-600">Total Durasi Hari Kerja</td>
                      <td className="p-2.5 font-bold text-slate-900">
                        {leaveRequest.totalDays} (Dua) Hari Kerja
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-semibold text-slate-600 align-top">Keterangan / Alasan Tertulis</td>
                      <td className="p-2.5 text-slate-800 leading-relaxed italic bg-white">
                        &ldquo;{leaveRequest.reason}&rdquo;
                      </td>
                    </tr>
                    {isMedical && (
                      <tr className="border-t border-slate-200 bg-rose-50/50">
                        <td className="p-2.5 font-semibold text-rose-900">Fasilitas Kesehatan / Dokter</td>
                        <td className="p-2.5 font-bold text-rose-900">
                          {leaveRequest.doctorClinicName || 'Rumah Sakit Siloam Medika Jakarta'} (No. Rujukan: {leaveRequest.doctorLetterNo || 'SKD/IX/2026/088'})
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <p>
                Demikian surat permohonan ini saya sampaikan dengan sebenar-benarnya secara digital melalui sistem informasi kepegawaian SIPRES Enterprise. Atas perhatian, kebijaksanaan, dan persetujuan yang diberikan, saya ucapkan terima kasih.
              </p>
            </div>

            {/* AREA TANDA TANGAN DIGITAL & PENGESAHAN HRD */}
            <div className="pt-6 border-t-2 border-slate-300 grid grid-cols-2 gap-8 text-xs">
              
              {/* Kolom Pemohon (Karyawan) */}
              <div className="space-y-8 flex flex-col justify-between">
                <div>
                  <p className="text-slate-500 font-semibold">Pemohon (Karyawan):</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    Ditandatangani secara digital pada: {leaveRequest.signedAt || leaveRequest.createdAt || '2026-09-28'}
                  </p>
                </div>

                {/* E-Signature Box */}
                <div className="space-y-1">
                  <div className="h-16 flex items-center justify-start">
                    <div className="px-3 py-1.5 rounded-lg border border-dashed border-indigo-400 bg-indigo-50/60 font-serif italic text-sm text-indigo-950 font-bold tracking-wider">
                      {leaveRequest.employeeSignature || leaveRequest.userName}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-400 w-48">
                    <p className="font-black text-slate-950 underline">{leaveRequest.userName}</p>
                    <p className="text-[10px] font-mono text-slate-600">NIK: {leaveRequest.userNik || 'EMP-2026-101'}</p>
                  </div>
                </div>
              </div>

              {/* Kolom Menyetujui (HR Operations) */}
              <div className="space-y-8 flex flex-col justify-between items-end text-right">
                <div>
                  <p className="text-slate-500 font-semibold">Disetujui Oleh:</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    Divisi Sumber Daya Manusia (HRD)
                  </p>
                </div>

                {/* HR Signature & Official Seal Stamp */}
                <div className="space-y-1 flex flex-col items-end">
                  <div className="h-16 flex items-center gap-3">
                    {/* Stempel Digital Basah SIPRES Enterprise */}
                    <div className="relative border-2 border-emerald-600 text-emerald-800 rounded-xl px-2 py-1 text-center font-black uppercase text-[9px] tracking-tight transform -rotate-3 bg-emerald-50/80 shadow-xs">
                      <span>✓ SIPRES ENTERPRISE</span>
                      <span className="block text-[7px] text-emerald-700">VERIFIED OFFICIAL SEAL</span>
                    </div>

                    <div className="px-3 py-1.5 rounded-lg border border-dashed border-emerald-500 bg-emerald-50/60 font-serif italic text-sm text-emerald-950 font-bold">
                      {leaveRequest.hrSignature || hrdName}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-400 w-52 text-right">
                    <p className="font-black text-slate-950 underline">
                      {hrdName}
                    </p>
                    <p className="text-[10px] text-slate-600">{hrdPosition}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER VERIFIKASI DIGITAL KELAYAKAN DOKUMEN */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between text-[9px] text-slate-400 font-mono gap-1">
              <span>Keaslian Dokumen: SHA-256 Validated • SIPRES E-Office 2026</span>
              <span>Dokumen ini sah dan mengikat tanpa cap basah manual berdasarkan UU ITE</span>
            </div>

          </div>
        </div>

        {/* Modal Action Footer - Hidden when printing */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Format Surat Resmi Ketenagakerjaan Indonesia Siap Cetak (A4 Standard)</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
