// src/types/attendance.ts
/**
 * HadirKu Enterprise Attendance System - Type Definitions
 * 
 * Modul ini mengekspor semua definisi antarmuka (interfaces) dan tipe (types)
 * untuk seluruh sistem presensi berbasis verifikasi Lokasi GPS & Waktu Presensi.
 * Fitur bukti foto/video telah ditiadakan untuk efisiensi penyimpanan & biaya cloud.
 */

/**
 * Hak akses / peran pengguna dalam sistem HadirKu
 */
export type UserRole = 'admin' | 'manager' | 'employee';

/**
 * Status Keaktifan Pengguna
 */
export type UserStatus = 'active' | 'inactive' | 'on_leave';

/**
 * Entitas Profil Data Pengguna / Karyawan
 */
export interface User {
  id: string;
  nik: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  position: string;
  phone: string;
  avatar: string;
  officeId: string;
  shiftId: string;
  annualLeaveQuota: number;
  remainingLeave: number;
  status: UserStatus;
  basicSalary: number;
  joinDate: string;
  pin?: string;
  authUid?: string;
}

/**
 * Entitas Kantor Cabang & Geofence GPS
 */
export interface OfficeLocation {
  id: string;
  name: string;
  code: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isHeadquarters: boolean;
  isActive: boolean;
}

/**
 * Entitas Shift Kerja & Toleransi Keterlambatan
 */
export interface Shift {
  id: string;
  name: string;
  code: string;
  startTime: string; // Format 'HH:mm', misal '08:00'
  endTime: string;   // Format 'HH:mm', misal '17:00'
  gracePeriodMinutes: number; // Toleransi keterlambatan dalam menit
  isNightShift: boolean;
  color: string;
}

/**
 * Status Kehadiran Presensi
 */
export type AttendanceStatus =
  | 'tepat_waktu'
  | 'terlambat'
  | 'pulang_cepat'
  | 'lembur'
  | 'izin'
  | 'cuti'
  | 'sakit'
  | 'alpa';

/**
 * Mode Lokasi Kerja
 */
export type WorkMode = 'WFO' | 'WFH' | 'WFA' | 'Dinas Luar';

/**
 * Mode Kerja Jarak Jauh (Perlu Izin & Foto Bukti)
 */
export type RemoteWorkMode = 'WFH' | 'WFA';

/**
 * Status Permohonan Izin WFH / WFA
 */
export type RemoteWorkStatus = 'pending' | 'approved' | 'rejected';

/**
 * Entitas Permohonan Izin WFH / WFA Karyawan (Dengan Foto Bukti & Persetujuan Admin)
 */
export interface RemoteWorkRequest {
  id: string;
  userId: string;
  userName: string;
  userNik: string;
  userDepartment: string;
  userAvatar: string;
  workMode: RemoteWorkMode;
  workLocation?: string;
  date: string; // Format 'YYYY-MM-DD'
  requestedTime: string; // Format 'HH:mm'
  reason: string;
  proofPhoto: string; // Data URL foto bukti
  status: RemoteWorkStatus;
  reviewedBy?: string;
  reviewerNotes?: string;
  createdAt: string;
  updatedAt?: string;
  reviewedAt?: string;
}

/**
 * Entitas Catatan Presensi Kehadiran Berbasis GPS & Waktu
 * Presensi diverifikasi murni menggunakan sensor GPS (koordinat, jarak radius)
 * dan stempel waktu server.
 */
export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  userNik: string;
  userDepartment: string;
  userAvatar: string;
  date: string; // Format 'YYYY-MM-DD'
  clockIn?: string; // Format 'HH:mm:ss'
  clockOut?: string; // Format 'HH:mm:ss'
  clockInLat?: number;
  clockInLng?: number;
  clockInDistanceMtr?: number;
  clockInIsInRadius?: boolean;
  clockOutLat?: number;
  clockOutLng?: number;
  clockOutDistanceMtr?: number;
  workMode: WorkMode;
  status: AttendanceStatus;
  lateMinutes: number;
  overtimeMinutes: number;
  notes?: string;
  verifiedBy?: string;
  isVerified?: boolean;
  overtimeStart?: string;
  overtimeEnd?: string;
  isOvertimeActive?: boolean;
  employeeConfirmedOut?: boolean;
  // Properti legacy/opsional untuk kompatibilitas riwayat lama
  clockInSelfie?: string;
  clockOutSelfie?: string;
}

/**
 * Kategori Jenis Pengajuan Cuti / Izin
 */
export type LeaveType =
  | 'cuti_tahunan'
  | 'sakit'
  | 'izin_keperluan'
  | 'cuti_khusus'
  | 'dinas_luar';

/**
 * Status Pengajuan Cuti / Izin
 */
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

/**
 * Entitas Permohonan Surat Izin, Sakit, Cuti & Berkas Dokumen PDF Resmi
 */
export interface LeaveRequest {
  id: string;
  letterNumber?: string; // Nomor Surat Resmi: e.g. "SIPRES/HRD/IZIN/2026/09/014"
  categoryKind?: 'izin' | 'sakit' | 'cuti'; // Pengelompokan jenis surat
  userId: string;
  userName: string;
  userNik?: string;
  userDepartment: string;
  userPosition?: string;
  userPhone?: string;
  userAvatar: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  emergencyContact?: string;
  employeeSignature?: string; // Tanda tangan digital karyawan
  signedAt?: string;
  doctorClinicName?: string; // Nama Klinik/Dokter jika surat sakit
  doctorLetterNo?: string;   // Nomor rujukan surat dokter
  documentUrl?: string;
  documentName?: string;
  documentSize?: string;
  status: LeaveStatus;
  reviewerId?: string;
  reviewerName?: string;
  reviewerNotes?: string;
  hrSignature?: string; // Tanda tangan digital pengesahan HRD
  createdAt: string;
  reviewedAt?: string;
}

/**
 * Kategori Tiket Bantuan Helpdesk
 */
export type HelpdeskCategory =
  | 'Koreksi Absensi'
  | 'Kendala GPS / Kamera'
  | 'Gaji & Lembur'
  | 'Cuti & Izin'
  | 'Pertanyaan Umum';

/**
 * Prioritas Tiket Helpdesk
 */
export type HelpdeskPriority = 'low' | 'medium' | 'high' | 'urgent';

/**
 * Status Tiket Helpdesk
 */
export type HelpdeskStatus = 'open' | 'in_progress' | 'resolved';

/**
 * Pesan Percakapan Tiket Bantuan Helpdesk
 */
export interface HelpdeskMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderAvatar: string;
  message: string;
  timestamp: string;
}

/**
 * Entitas Tiket Bantuan Kepegawaian & Masalah Absensi
 */
export interface HelpdeskTicket {
  id: string;
  ticketNumber: string;
  userId: string;
  userName: string;
  userDepartment: string;
  userAvatar: string;
  category: HelpdeskCategory;
  subject: string;
  priority: HelpdeskPriority;
  status: HelpdeskStatus;
  createdAt: string;
  updatedAt: string;
  messages: HelpdeskMessage[];
}

/**
 * Entitas Hari Libur Nasional & Cuti Bersama
 */
export interface Holiday {
  id: string;
  name: string;
  englishName?: string;
  date: string;
  isCutiBersama: boolean;
  description: string;
}

/**
 * Jenis Notifikasi Sistem
 */
export type NotificationType =
  | 'shift_reminder'
  | 'late_warning'
  | 'clock_out_reminder'
  | 'leave_update'
  | 'helpdesk_reply'
  | 'payroll_ready';

/**
 * Entitas Notifikasi Real-time Sistem
 */
export interface NotificationItem {
  id: string;
  userId?: string;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: string;
  isRead: boolean;
  linkView?: string;
}

/**
 * Rekapitulasi Kehadiran & Kalkulasi Payroll
 */
export interface PayrollRecapItem {
  userId: string;
  nik: string;
  name: string;
  department: string;
  position: string;
  basicSalary: number;
  workDaysCount: number;
  presentDays: number;
  onTimeDays: number;
  lateDays: number;
  totalLateMinutes: number;
  overtimeHours: number;
  sickDays: number;
  leaveDays: number;
  alphaDays: number;
  attendanceAllowance: number;
  lateDeduction: number;
  alphaDeduction: number;
  overtimePay: number;
  netSalaryEstimate: number;
}

/**
 * Parameter Input Clock-In Presensi (Murni GPS & Timestamp)
 */
export interface ClockInParams {
  latitude: number;
  longitude: number;
  workMode: WorkMode;
  officeId: string;
  notes?: string;
  selfieUrl?: string; // Opsional
}

/**
 * Parameter Input Clock-Out Presensi (Murni GPS & Timestamp)
 */
export interface ClockOutParams {
  latitude: number;
  longitude: number;
  notes?: string;
  selfieUrl?: string; // Opsional
}

/**
 * Pesan Notifikasi Toast Aplikasi
 */
export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'info' | 'error';
  title: string;
  message: string;
}

/**
 * Profil Perusahaan & Pengaturan Kop Dokumen Resmi
 */
export interface CompanyProfile {
  companyName: string;
  appBrandName: string;
  website: string;
  email: string;
  phone: string;
  address: string;
}

