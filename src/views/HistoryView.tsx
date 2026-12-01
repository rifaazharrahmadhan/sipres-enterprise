import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Calendar,
  Clock,
  Printer,
  Download,
  Search,
  Filter,
  Users,
  Building,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  MapPin,
  TrendingUp,
  Trash2,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { AttendanceRecord } from '../types/attendance';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CompanyProfileModal } from '../components/CompanyProfileModal';
import { ExportDropdownButton } from '../components/ExportDropdownButton';
import { ExportFormat, runExportFormat } from '../utils/exportUtils';
import { enumerateDateRange, isEmployeeAlpaOnDate } from '../utils/attendanceStatusUtils';

export const HistoryView: React.FC = () => {
  const {
    currentUser,
    attendances,
    offices,
    users,
    shifts,
    holidays,
    leaveRequests,
    remoteWorkRequests,
    todayDate,
    companyProfile,
    deleteAttendance,
    refreshRealtimeData,
    showToast,
  } = useAttendance();
  const location = useLocation();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingRecord, setDeletingRecord] = useState<AttendanceRecord | null>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const adminUser = users.find((u) => u.role === 'admin' || u.id === 'usr-admin-1');
  const hrdUser = users.find((u) => u.role === 'manager' || u.id === 'usr-hrd-1');
  const adminName = adminUser?.name || 'Rifa Azhar Rahmadhan';
  const adminPosition = adminUser?.position || 'SIPRES HR Operations';
  const hrdName = hrdUser?.name || 'Marshela Sachio';
  const hrdPosition = hrdUser?.position || 'Head of Human Resources & People Ops';

  const isAdminView =
    location.pathname.startsWith('/admin') ||
    currentUser.role === 'admin' ||
    currentUser.role === 'manager';

  // Helper date generators (using local todayDate from context)
  const formatLocalYMD = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const getTodayStr = () => {
    return todayDate || formatLocalYMD(new Date());
  };

  const getMonthStartStr = () => {
    const t = getTodayStr();
    return `${t.slice(0, 7)}-01`;
  };

  const getWeekAgoStr = () => {
    const t = getTodayStr();
    const [y, m, d] = t.split('-').map(Number);
    const dt = y && m && d ? new Date(y, m - 1, d) : new Date();
    dt.setDate(dt.getDate() - 7);
    return formatLocalYMD(dt);
  };

  // Filter States
  const [rangePreset, setRangePreset] = useState<'today' | 'week' | 'month' | 'custom' | 'all'>('month');
  const [startDate, setStartDate] = useState<string>(getMonthStartStr());
  const [endDate, setEndDate] = useState<string>(getTodayStr());
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Print PDF Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Quick preset click handler
  const handlePresetChange = (preset: 'today' | 'week' | 'month' | 'all') => {
    setRangePreset(preset);
    const today = getTodayStr();

    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'week') {
      setStartDate(getWeekAgoStr());
      setEndDate(today);
    } else if (preset === 'month') {
      setStartDate(getMonthStartStr());
      setEndDate(today);
    } else if (preset === 'all') {
      setStartDate('2026-01-01');
      setEndDate(today);
    }
  };

  // Combine persisted attendances with automatic Alpa records past shift end
  const combinedLogs = useMemo(() => {
    const localToday = todayDate || formatLocalYMD(new Date());
    const effectiveStart = startDate || `${localToday.slice(0, 7)}-01`;
    const rawEnd = endDate || localToday;
    const effectiveEnd = rawEnd > localToday ? localToday : rawEnd;

    const targetEmployees = isAdminView
      ? users.filter((u) => u.role === 'employee' && u.status !== 'inactive')
      : [currentUser];

    const dates = enumerateDateRange(effectiveStart, effectiveEnd);
    const now = new Date();
    const syntheticAlpas: AttendanceRecord[] = [];

    dates.forEach((d) => {
      targetEmployees.forEach((emp) => {
        if (
          isEmployeeAlpaOnDate({
            employee: emp,
            dateStr: d,
            todayStr: localToday,
            now,
            shifts,
            holidays,
            attendances,
            leaveRequests,
            remoteWorkRequests,
          })
        ) {
          syntheticAlpas.push({
            id: `alpa_${emp.id}_${d}`,
            userId: emp.id,
            userName: emp.name,
            userNik: emp.nik,
            userDepartment: emp.department || '-',
            userAvatar: emp.avatar || '',
            date: d,
            workMode: 'WFO',
            status: 'alpa',
            lateMinutes: 0,
            overtimeMinutes: 0,
            isVerified: false,
            verifiedBy: 'Otomatis Sistem (Melewati Jam Shift)',
            notes: 'Tidak melakukan presensi hingga akhir shift (Alpa)',
          });
        }
      });
    });

    return [...attendances, ...syntheticAlpas].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.clockIn || '').localeCompare(a.clockIn || '');
    });
  }, [
    attendances,
    users,
    shifts,
    holidays,
    leaveRequests,
    remoteWorkRequests,
    todayDate,
    startDate,
    endDate,
    isAdminView,
    currentUser,
  ]);

  // Filtered records
  const filteredLogs = useMemo(() => {
    return combinedLogs.filter((att) => {
      // 1. Role-based view: If not admin, only show currentUser logs
      if (!isAdminView && att.userId !== currentUser.id) {
        return false;
      }

      // 2. Date Range Filter
      if (startDate && att.date < startDate) return false;
      if (endDate && att.date > endDate) return false;

      // 3. Department filter
      if (departmentFilter !== 'all' && att.userDepartment !== departmentFilter) {
        return false;
      }

      // 4. Status filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'tepat_waktu' && att.status !== 'tepat_waktu') return false;
        if (statusFilter === 'terlambat' && att.status !== 'terlambat') return false;
        if (statusFilter === 'alpa' && att.status !== 'alpa') return false;
        if (statusFilter === 'lembur' && (att.status !== 'lembur' && (!att.overtimeMinutes || att.overtimeMinutes <= 0))) return false;
        if (statusFilter === 'wfh' && att.workMode !== 'WFH') return false;
      }

      // 5. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = att.userName.toLowerCase().includes(q);
        const matchNik = (att.userNik || '').toLowerCase().includes(q);
        const matchDept = (att.userDepartment || '').toLowerCase().includes(q);
        if (!matchName && !matchNik && !matchDept) return false;
      }

      return true;
    });
  }, [
    combinedLogs,
    isAdminView,
    currentUser.id,
    startDate,
    endDate,
    departmentFilter,
    statusFilter,
    searchQuery,
  ]);

  // Statistics
  const totalCount = filteredLogs.length;
  const onTimeCount = filteredLogs.filter((a) => a.status === 'tepat_waktu').length;
  const lateCount = filteredLogs.filter((a) => a.status === 'terlambat').length;
  const overtimeCount = filteredLogs.filter((a) => a.overtimeMinutes && a.overtimeMinutes > 0).length;
  const gpsEligibleLogs = filteredLogs.filter((a) => a.status !== 'alpa');
  const validGpsCount = gpsEligibleLogs.filter((a) => a.clockInIsInRadius || a.verifiedBy).length;
  const gpsComplianceRate =
    gpsEligibleLogs.length > 0 ? ((validGpsCount / gpsEligibleLogs.length) * 100).toFixed(0) : '100';

  // Departments List
  const departments = useMemo(() => {
    const set = new Set<string>();
    combinedLogs.forEach((a) => {
      if (a.userDepartment && a.userDepartment !== '-') set.add(a.userDepartment);
    });
    users.forEach((u) => {
      if (u.department) set.add(u.department);
    });
    return Array.from(set);
  }, [combinedLogs, users]);

  // Format date helper
  const formatDateIndo = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return d.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Multi-Format Export Handler (PDF / Word / Excel)
  const handleExportData = (format: ExportFormat) => {
    try {
      const headers = [
        'No',
        'ID Presensi',
        'Tanggal',
        'NIK',
        'Nama Karyawan',
        'Departemen',
        'Jam Masuk',
        'Jam Keluar',
        'Mode Kerja',
        'Status',
        'Telat (Mnt)',
        'Lembur (Mnt)',
        'Jarak GPS (m)',
        'Validitas GPS',
        'Catatan',
      ];

      const rows = filteredLogs.map((log, idx) => [
        idx + 1,
        log.id,
        log.date,
        log.userNik || '-',
        log.userName,
        log.userDepartment || '-',
        log.clockIn || '-',
        log.clockOut || '-',
        log.workMode,
        log.status === 'alpa' ? 'Alpa' : log.status,
        log.lateMinutes || 0,
        log.overtimeMinutes || 0,
        log.clockInDistanceMtr !== undefined ? log.clockInDistanceMtr : '-',
        log.status === 'alpa' ? '-' : log.clockInIsInRadius ? 'Di Dalam Radius' : 'Di Luar Radius',
        log.notes || '-',
      ]);

      runExportFormat(format, {
        filenameBase: `Riwayat_Kehadiran_${startDate}_sd_${endDate}`,
        title: 'Laporan Riwayat & Rekap Kehadiran Karyawan',
        subtitle: `Periode: ${startDate} s/d ${endDate} • Total ${totalCount} record`,
        headers,
        rows,
        companyProfile,
        orientation: 'landscape',
      });

      const fmtLabel = format === 'pdf' ? 'PDF' : format === 'word' ? 'Word' : 'Excel';
      showToast(
        `Ekspor ${fmtLabel} Selesai`,
        `Data kehadiran (${totalCount} record) berhasil diunduh dalam format ${fmtLabel}.`,
        'success'
      );
    } catch {
      showToast('Gagal Mengekspor', 'Terjadi kesalahan saat mengekspor data kehadiran.', 'warning');
    }
  };

  const handleGeneratePDF = () => {
    setIsGeneratingPDF(true);
    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const now = new Date();
      const docNo = `ATT-REP/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/042`;
      const printedAt = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      // Kop Surat Header
      doc.setFillColor(79, 70, 229);
      doc.roundedRect(14, 12, 12, 12, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      const brandInitial = (companyProfile.companyName || companyProfile.appBrandName || 'S').trim().charAt(0).toUpperCase() || 'S';
      doc.text(brandInitial, 18.2, 20);

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13.5);
      doc.text(companyProfile.companyName.toUpperCase(), 30, 16);

      doc.setTextColor(67, 56, 202);
      doc.setFontSize(8.5);
      doc.text(
        `${companyProfile.appBrandName} • Web: ${companyProfile.website}`,
        30,
        20.5
      );

      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(
        `${companyProfile.address} • Telp: ${companyProfile.phone} • Email: ${companyProfile.email}`,
        30,
        24.5,
        { maxWidth: pageWidth - 85 }
      );

      // Right badge & doc metadata
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(pageWidth - 46, 12, 32, 6.5, 1.5, 1.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('DOKUMEN RESMI', pageWidth - 30, 16.3, { align: 'center' });

      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(`NO: ${docNo}`, pageWidth - 14, 22, { align: 'right' });
      doc.text(`Dicetak: ${printedAt}`, pageWidth - 14, 25.5, { align: 'right' });

      // Divider line
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.6);
      doc.line(14, 28, pageWidth - 14, 28);

      // Title
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('LAPORAN REKAPITULASI RIWAYAT KEHADIRAN KARYAWAN', pageWidth / 2, 35.5, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Rentang Tanggal: ${formatDateIndo(startDate)} s/d ${formatDateIndo(endDate)}   •   Departemen: ${
          departmentFilter === 'all' ? 'Semua Departemen' : departmentFilter
        }`,
        pageWidth / 2,
        40.5,
        { align: 'center' }
      );

      // 4 Summary Cards
      const cardWidth = (pageWidth - 28 - 9) / 4;
      const cards = [
        { label: 'Total Log Kehadiran', value: `${totalCount} Record`, bg: [248, 250, 252], text: [15, 23, 42] },
        { label: 'Tepat Waktu', value: `${onTimeCount} Presensi`, bg: [248, 250, 252], text: [4, 120, 87] },
        { label: 'Terlambat', value: `${lateCount} Presensi`, bg: [248, 250, 252], text: [217, 119, 6] },
        { label: 'Kepatuhan Geofence', value: `${gpsComplianceRate}%`, bg: [238, 242, 255], text: [49, 46, 129] },
      ];

      cards.forEach((c, idx) => {
        const x = 14 + idx * (cardWidth + 3);
        doc.setFillColor(c.bg[0], c.bg[1], c.bg[2]);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, 44, cardWidth, 13, 2, 2, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(c.label, x + 3.5, 48.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(c.text[0], c.text[1], c.text[2]);
        doc.text(c.value, x + 3.5, 54);
      });

      // Attendance Table
      const tableBody =
        filteredLogs.length > 0
          ? filteredLogs.map((log, idx) => [
              idx + 1,
              formatDateIndo(log.date),
              `${log.userName}\nNIK: ${log.userNik || '-'}`,
              log.userDepartment || '-',
              log.clockIn || '--:--',
              log.clockOut || '--:--',
              log.workMode,
              log.status === 'tepat_waktu'
                ? 'Tepat Waktu'
                : log.status === 'terlambat'
                ? `Telat (${log.lateMinutes}m)`
                : log.status === 'lembur'
                ? `Lembur (${log.overtimeMinutes}m)`
                : log.status === 'alpa'
                ? 'Alpa'
                : log.status,
              log.clockInDistanceMtr !== undefined ? `${log.clockInDistanceMtr}m` : '-',
              log.overtimeMinutes > 0 ? `${log.overtimeMinutes}m` : '-',
              log.verifiedBy || 'GPS Valid',
            ])
          : [[
              '-',
              '-',
              'Tidak ada catatan presensi pada rentang filter ini',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ]];

      autoTable(doc, {
        startY: 61,
        head: [[
          'No',
          'Tanggal',
          'NIK & Karyawan',
          'Departemen',
          'Clock In',
          'Clock Out',
          'Mode',
          'Status',
          'Jarak GPS',
          'Lembur',
          'Verifikasi',
        ]],
        body: tableBody,
        theme: 'grid',
        styles: {
          fontSize: 7.5,
          cellPadding: 2.2,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
          valign: 'middle',
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          halign: 'left',
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 9 },
          1: { cellWidth: 24 },
          4: { halign: 'center', cellWidth: 18 },
          5: { halign: 'center', cellWidth: 18 },
          6: { halign: 'center', cellWidth: 16 },
          7: { halign: 'center', cellWidth: 24 },
          8: { halign: 'center', cellWidth: 18 },
          9: { halign: 'center', cellWidth: 16 },
        },
        margin: { left: 14, right: 14 },
      });

      const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 75) + 10;
      let sigY = finalY;
      if (sigY + 34 > pageHeight - 10) {
        doc.addPage();
        sigY = 20;
      }

      // Signature Section
      const leftCenterX = pageWidth * 0.27;
      const rightCenterX = pageWidth * 0.73;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Disusun dan Diverifikasi Oleh:', leftCenterX, sigY, { align: 'center' });
      doc.text('Mengetahui & Mengesahkan:', rightCenterX, sigY, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Admin / Personalia & HR', leftCenterX, sigY + 4.5, { align: 'center' });
      doc.text('HRD / Pimpinan Sumber Daya Manusia', rightCenterX, sigY + 4.5, { align: 'center' });

      doc.text(adminName, leftCenterX, sigY + 23, { align: 'center' });
      doc.text(hrdName, rightCenterX, sigY + 23, { align: 'center' });

      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.3);
      doc.line(leftCenterX - 24, sigY + 24, leftCenterX + 24, sigY + 24);
      doc.line(rightCenterX - 24, sigY + 24, rightCenterX + 24, sigY + 24);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(adminPosition, leftCenterX, sigY + 28, { align: 'center' });
      doc.text(hrdPosition, rightCenterX, sigY + 28, { align: 'center' });

      const fileName = `Laporan_Riwayat_Kehadiran_${startDate}_sd_${endDate}.pdf`;
      doc.save(fileName);

      showToast(
        'Dokumen PDF Berhasil Dibuat',
        `Berkas ${fileName} berhasil diunduh ke perangkat Anda.`,
        'success'
      );
    } catch (err) {
      console.error('PDF generation failed:', err);
      showToast(
        'Gagal Membuat PDF',
        'Terjadi kesalahan saat menyusun dokumen PDF. Mencoba mode cetak browser...',
        'warning'
      );
      try {
        window.print();
      } catch {}
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handlePrint = () => {
    handleGeneratePDF();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner & Header */}
      <div className={`bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 ${isPrintModalOpen ? 'print:hidden' : ''}`}>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
              {isAdminView ? 'Konsol Rekapitulasi Admin' : 'Layanan Mandiri Karyawan'}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              Periode: {formatDateIndo(startDate)} s/d {formatDateIndo(endDate)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {isAdminView ? 'Riwayat & Rekap Kehadiran Karyawan' : 'Riwayat Kehadiran Anda'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Monitoring rekam presensi, audit toleransi GPS geofence, dan cetak laporan PDF fleksibel
          </p>
        </div>

        {/* Action Buttons: Refresh, Edit PT & Web, Ekspor Data, Cetak PDF */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
            title="Muat ulang riwayat kehadiran real-time"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {isAdminView && (
            <button
              type="button"
              onClick={() => setIsCompanyModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-2xs transition-colors cursor-pointer"
              title="Ubah Nama PT dan Website untuk Kop Surat PDF"
            >
              <Pencil className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Edit PT &amp; Web</span>
            </button>
          )}

          <ExportDropdownButton
            label="Ekspor Data"
            onSelectFormat={handleExportData}
          />

          <button
            type="button"
            onClick={() => setIsPrintModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
            title="Buka pratinjau dan generate dokumen cetak PDF resmi"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Highlights */}
      <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 ${isPrintModalOpen ? 'print:hidden' : ''}`}>
        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Total Log Kehadiran</span>
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono">{totalCount}</p>
          <p className="text-[10px] text-slate-400">Record terfilter rentang tanggal</p>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Tepat Waktu (On-Time)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{onTimeCount}</p>
          <p className="text-[10px] text-slate-400">
            {totalCount > 0 ? `${((onTimeCount / totalCount) * 100).toFixed(0)}% dari total log` : '0%'}
          </p>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Terlambat Masuk</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">{lateCount}</p>
          <p className="text-[10px] text-slate-400">Melewati toleransi 15 menit</p>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Kepatuhan Geofence</span>
            <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">{gpsComplianceRate}%</p>
          <p className="text-[10px] text-slate-400">Dalam batas radius koordinat</p>
        </div>
      </div>

      {/* Filter Control Bar: Rentang Waktu (Start Date & End Date + Dropdown/Tombol Cepat) */}
      <div className={`p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 ${isPrintModalOpen ? 'print:hidden' : ''}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Rentang Tanggal: Start Date & End Date Inputs */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span>Rentang Waktu:</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setRangePreset('custom');
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden"
              />
              <span className="text-slate-400 font-bold">s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setRangePreset('custom');
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden"
              />
            </div>

            {/* Quick Option Buttons: Hari Ini, Mingguan, Bulanan, Semua */}
            <div className="flex items-center gap-1 pl-1">
              <button
                type="button"
                onClick={() => handlePresetChange('today')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  rangePreset === 'today'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange('week')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  rangePreset === 'week'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Mingguan (7 Hari)
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange('month')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  rangePreset === 'month'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Bulanan (Bulan Ini)
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  rangePreset === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Semua
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIK, atau divisi..."
              className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs w-full sm:w-64 focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden"
            />
          </div>
        </div>

        {/* Secondary filters: Departemen & Status */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          {isAdminView && departments.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-semibold">Departemen:</span>
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs"
              >
                <option value="all">Semua Departemen</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-semibold">Status Presensi:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs"
            >
              <option value="all">Semua Status</option>
              <option value="tepat_waktu">Tepat Waktu</option>
              <option value="terlambat">Terlambat</option>
              <option value="alpa">Alpa (Tanpa Keterangan)</option>
              <option value="lembur">Lembur</option>
              <option value="wfh">Work From Home (WFH)</option>
            </select>
          </div>

          <div className="ml-auto text-[11px] text-slate-400 font-semibold">
            Menampilkan <strong className="text-slate-700 dark:text-slate-300">{filteredLogs.length}</strong> log kehadiran
          </div>
        </div>
      </div>

      {/* Main Table Container */}
      <div className={`p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 ${isPrintModalOpen ? 'print:hidden' : ''}`}>
        {filteredLogs.length > 0 ? (
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                  <th className="p-3">Tanggal</th>
                  {isAdminView && <th className="p-3">Karyawan & NIK</th>}
                  {isAdminView && <th className="p-3">Departemen</th>}
                  <th className="p-3">Verifikasi GPS</th>
                  <th className="p-3 text-center">Clock In</th>
                  <th className="p-3 text-center">Clock Out</th>
                  <th className="p-3 text-center">Mode</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-center">Jarak Geofence</th>
                  <th className="p-3 text-center">Lembur</th>
                  <th className="p-3">Catatan / Validasi</th>
                  {isAdminView && <th className="p-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 whitespace-nowrap">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 font-semibold text-slate-900 dark:text-white">
                      {formatDateIndo(log.date)}
                    </td>
                    {isAdminView && (
                      <td className="p-3">
                        <p className="font-bold text-slate-900 dark:text-white">{log.userName}</p>
                        <p className="font-mono text-[10px] text-slate-400">{log.userNik || '-'}</p>
                      </td>
                    )}
                    {isAdminView && (
                      <td className="p-3 text-slate-600 dark:text-slate-400 font-medium">
                        {log.userDepartment || '-'}
                      </td>
                    )}
                    <td className="p-3">
                      {log.status === 'alpa' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                          <AlertTriangle className="w-3 h-3" />
                          {log.verifiedBy || 'Otomatis Sistem'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <ShieldCheck className="w-3 h-3" />
                          {log.verifiedBy || 'GPS Valid'}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {log.clockIn || '--:--'}
                    </td>
                    <td className="p-3 text-center font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {log.clockOut || '--:--'}
                    </td>
                    <td className="p-3 text-center">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {log.workMode}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          log.status === 'tepat_waktu'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : log.status === 'terlambat'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : log.status === 'alpa'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : log.status === 'lembur'
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {log.status === 'tepat_waktu'
                          ? 'Tepat Waktu'
                          : log.status === 'terlambat'
                          ? `Terlambat (${log.lateMinutes}m)`
                          : log.status === 'alpa'
                          ? 'Alpa'
                          : log.status === 'lembur'
                          ? `Lembur (${log.overtimeMinutes}m)`
                          : log.status}
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {log.clockInDistanceMtr !== undefined ? `${log.clockInDistanceMtr}m` : '-'}
                    </td>
                    <td className="p-3 text-center text-indigo-700 dark:text-indigo-400 font-bold">
                      {log.overtimeMinutes > 0 ? `${log.overtimeMinutes} Mnt` : '-'}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {log.notes || 'Presensi otomatis terverifikasi sistem'}
                    </td>
                    {isAdminView && (
                      <td className="p-3 text-right">
                        {!log.id.startsWith('alpa_') ? (
                          <button
                            type="button"
                            onClick={() => setDeletingRecord(log)}
                            title="Hapus Catatan Presensi"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] font-semibold text-slate-400 px-1.5">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 px-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
            <Clock className="w-12 h-12 mx-auto text-slate-400 dark:text-slate-500" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Tidak Ada Catatan Presensi pada Rentang Ini
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
                Silakan ubah rentang tanggal (Start Date & End Date) atau reset filter untuk menampilkan rekaman log lainnya.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handlePresetChange('all')}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              Tampilkan Semua Periode
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL PRATINJAU CETAK LAPORAN KEHADIRAN (PDF RESMI) */}
      {/* ========================================================================= */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:static print:p-0 print:bg-white print:overflow-visible print:block">
          <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-200 print:max-h-none print:overflow-visible print:shadow-none print:border-none print:rounded-none print:max-w-none print:block">
            {/* Top Toolbar (Hidden During Print) */}
            <div className="relative z-20 px-6 py-4 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-white">
                    Pratinjau Cetak PDF Riwayat Kehadiran
                  </h2>
                  <p className="text-xs text-slate-400">
                    Laporan resmi berdasarkan filter rentang tanggal: {formatDateIndo(startDate)} s/d {formatDateIndo(endDate)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAdminView && (
                  <button
                    type="button"
                    onClick={() => setIsCompanyModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-amber-400" />
                    <span>Edit PT &amp; Web</span>
                  </button>
                )}
                <ExportDropdownButton
                  variant="dark"
                  label="Ekspor Data"
                  onSelectFormat={handleExportData}
                />
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={isGeneratingPDF}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isGeneratingPDF ? 'Membuat PDF...' : 'Cetak Dokumen Sekarang (PDF)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-2 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Content */}
            <div className="p-6 sm:p-10 overflow-y-auto bg-white text-slate-900 space-y-6 print:p-0 print:m-0 print:overflow-visible">
              
              {/* Kop Surat Dokumen Resmi */}
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-xl shadow-md">
                    <Building className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase">
                      {companyProfile.companyName}
                    </h1>
                    <p className="text-xs font-bold text-indigo-700">
                      {companyProfile.appBrandName} &bull; Web: {companyProfile.website}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {companyProfile.address} | Telp: {companyProfile.phone} | Email: {companyProfile.email}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-block px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-slate-900 text-white">
                    DOKUMEN RESMI
                  </span>
                  <p className="text-[10px] font-mono text-slate-500 mt-1">
                    NO: ATT-REP/{new Date().getFullYear()}/{String(new Date().getMonth() + 1).padStart(2, '0')}/042
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Dicetak Pada: {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                </div>
              </div>

              {/* Title & Filter Range Info */}
              <div className="text-center space-y-1">
                <h2 className="text-base sm:text-lg font-black tracking-wider uppercase underline underline-offset-4 text-slate-900">
                  LAPORAN REKAPITULASI RIWAYAT KEHADIRAN KARYAWAN
                </h2>
                <p className="text-xs text-slate-600 font-semibold">
                  Rentang Tanggal:{' '}
                  <span className="text-indigo-900 font-bold">{formatDateIndo(startDate)} s/d {formatDateIndo(endDate)}</span>
                  {' '}• Departemen:{' '}
                  <span className="text-indigo-900 font-bold">{departmentFilter === 'all' ? 'Semua Departemen' : departmentFilter}</span>
                </p>
              </div>

              {/* Summary Metrics Bar */}
              <div className="grid grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-semibold text-slate-500">Total Log</p>
                  <p className="text-base font-black text-slate-900">{totalCount} Record</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-semibold text-slate-500">Tepat Waktu</p>
                  <p className="text-base font-black text-emerald-700">{onTimeCount} Presensi</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-semibold text-slate-500">Terlambat</p>
                  <p className="text-base font-black text-amber-600">{lateCount} Presensi</p>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <p className="text-[10px] font-semibold text-indigo-700">Kepatuhan Geofence</p>
                  <p className="text-base font-black text-indigo-950">{gpsComplianceRate}%</p>
                </div>
              </div>

              {/* Data Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-[10px] sm:text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                      <th className="p-2">No</th>
                      <th className="p-2">Tanggal</th>
                      <th className="p-2">NIK & Karyawan</th>
                      <th className="p-2">Departemen</th>
                      <th className="p-2 text-center">Clock In</th>
                      <th className="p-2 text-center">Clock Out</th>
                      <th className="p-2 text-center">Mode</th>
                      <th className="p-2 text-center">Status</th>
                      <th className="p-2 text-center">Jarak GPS</th>
                      <th className="p-2 text-center">Lembur</th>
                      <th className="p-2">Verifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLogs.map((log, idx) => (
                      <tr key={log.id} className="hover:bg-slate-50/50">
                        <td className="p-2 text-slate-500">{idx + 1}</td>
                        <td className="p-2 font-semibold text-slate-900">{formatDateIndo(log.date)}</td>
                        <td className="p-2">
                          <p className="font-bold text-slate-900">{log.userName}</p>
                          <p className="font-mono text-[9px] text-slate-500">{log.userNik || '-'}</p>
                        </td>
                        <td className="p-2 text-slate-700">{log.userDepartment || '-'}</td>
                        <td className="p-2 text-center font-mono font-bold text-slate-800">
                          {log.clockIn || '--:--'}
                        </td>
                        <td className="p-2 text-center font-mono text-slate-600">
                          {log.clockOut || '--:--'}
                        </td>
                        <td className="p-2 text-center font-semibold text-slate-700">
                          {log.workMode}
                        </td>
                        <td className="p-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              log.status === 'tepat_waktu'
                                ? 'bg-emerald-100 text-emerald-800'
                                : log.status === 'terlambat'
                                ? 'bg-amber-100 text-amber-800'
                                : log.status === 'alpa'
                                ? 'bg-rose-100 text-rose-800'
                                : log.status === 'lembur'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.status === 'tepat_waktu'
                              ? 'Tepat Waktu'
                              : log.status === 'terlambat'
                              ? `Telat (${log.lateMinutes}m)`
                              : log.status === 'alpa'
                              ? 'Alpa'
                              : log.status === 'lembur'
                              ? `Lembur (${log.overtimeMinutes}m)`
                              : log.status}
                          </span>
                        </td>
                        <td className="p-2 text-center font-mono text-slate-600">
                          {log.clockInDistanceMtr !== undefined ? `${log.clockInDistanceMtr}m` : '-'}
                        </td>
                        <td className="p-2 text-center font-semibold text-indigo-700">
                          {log.overtimeMinutes > 0 ? `${log.overtimeMinutes}m` : '-'}
                        </td>
                        <td className="p-2 text-[9px] text-slate-600">
                          {log.verifiedBy || 'GPS Valid'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Tanda Tangan Pengesahan Resmi */}
              <div className="grid grid-cols-2 pt-6 text-center text-xs text-slate-800">
                <div className="space-y-16">
                  <div>
                    <p className="font-semibold text-slate-500">Disusun dan Diverifikasi Oleh:</p>
                    <p className="font-bold">Admin / Personalia & HR</p>
                  </div>
                  <div>
                    <p className="font-bold underline underline-offset-4">{adminName}</p>
                    <p className="text-[10px] text-slate-500">{adminPosition}</p>
                  </div>
                </div>

                <div className="space-y-16">
                  <div>
                    <p className="font-semibold text-slate-500">Mengetahui & Mengesahkan:</p>
                    <p className="font-bold">HRD / Pimpinan Sumber Daya Manusia</p>
                  </div>
                  <div>
                    <p className="font-bold underline underline-offset-4">{hrdName}</p>
                    <p className="text-[10px] text-slate-500">{hrdPosition}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Nama PT & Website */}
      <CompanyProfileModal
        isOpen={isCompanyModalOpen}
        onClose={() => setIsCompanyModalOpen(false)}
      />

      {/* Modal Confirm Delete Attendance Record */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Hapus Catatan Presensi?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hapus log presensi atas nama <strong>{deletingRecord.userName}</strong> ({deletingRecord.date} • {deletingRecord.clockIn})? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="flex-1 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteAttendance(deletingRecord.id);
                  setDeletingRecord(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-md"
              >
                Hapus Presensi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
