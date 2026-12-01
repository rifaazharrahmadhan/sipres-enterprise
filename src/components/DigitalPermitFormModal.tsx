import React, { useState } from 'react';
import {
  FileText,
  Calendar,
  User,
  HeartPulse,
  Upload,
  CheckCircle,
  X,
  ShieldCheck,
  Phone,
  Building,
  Sparkles,
  PenTool,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { LeaveType, LeaveRequest, User as UserType } from '../types/attendance';

interface DigitalPermitFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessOpenPDF?: (req: LeaveRequest) => void;
  defaultCategory?: 'izin' | 'sakit' | 'cuti';
  forcedUser?: UserType; // If employee portal opens it
}

export const DigitalPermitFormModal: React.FC<DigitalPermitFormModalProps> = ({
  isOpen,
  onClose,
  onSuccessOpenPDF,
  defaultCategory = 'cuti',
  forcedUser,
}) => {
  const { currentUser, users, submitLeaveRequest, showToast } = useAttendance();

  const [category, setCategory] = useState<'izin' | 'sakit' | 'cuti'>(defaultCategory);
  const [selectedUserId, setSelectedUserId] = useState<string>(
    forcedUser ? forcedUser.id : currentUser.id
  );

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().substring(0, 10);
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().substring(0, 10);
  });
  const [reason, setReason] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('0813-9988-7766 (Keluarga)');
  const [doctorClinic, setDoctorClinic] = useState('RS Siloam Medika Jakarta');
  const [doctorLetterNo, setDoctorLetterNo] = useState('SKD/IX/2026/088');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [signatureName, setSignatureName] = useState(() => {
    return forcedUser ? forcedUser.name : currentUser.name;
  });
  const [isAgreed, setIsAgreed] = useState(true);

  if (!isOpen) return null;

  const targetUser = users.find((u) => u.id === selectedUserId) || forcedUser || currentUser;

  // Calculate total days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.max(0, end.getTime() - start.getTime());
  const calculatedDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1);

  // Map to LeaveType
  const resolvedType: LeaveType =
    category === 'sakit'
      ? 'sakit'
      : category === 'cuti'
      ? 'cuti_tahunan'
      : 'izin_keperluan';

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && !file.type.startsWith('image/')) {
      showToast('Format Berkas', 'Disarankan mengunggah dokumen PDF atau foto surat keterangan dokter.', 'warning');
    }

    setUploadedFileName(file.name);
    showToast('Berkas Terlampir', `${file.name} berhasil dilampirkan ke permohonan digital.`, 'success');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason.trim()) {
      showToast('Alasan Wajib Diisi', 'Silakan tuliskan keterangan alasan permohonan Anda.', 'warning');
      return;
    }

    if (!isAgreed) {
      showToast('Persetujuan Digital', 'Harap centang konfirmasi kebenaran data surat.', 'warning');
      return;
    }

    const letterCode = category === 'sakit' ? 'SAKIT' : category === 'cuti' ? 'CUTI' : 'IZIN';
    const seq = Math.floor(100 + Math.random() * 900);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const letterNumber = `SIPRES/HRD/${letterCode}/${year}/${month}/${seq}`;

    const newRequest: Partial<LeaveRequest> & {
      type: LeaveType;
      startDate: string;
      endDate: string;
      totalDays: number;
      reason: string;
    } = {
      letterNumber,
      categoryKind: category,
      userId: targetUser.id,
      userName: targetUser.name,
      userNik: targetUser.nik || targetUser.id,
      userDepartment: targetUser.department,
      userPosition: targetUser.position,
      userPhone: targetUser.phone,
      type: resolvedType,
      startDate,
      endDate,
      totalDays: calculatedDays,
      reason: reason.trim(),
      emergencyContact: emergencyPhone.trim(),
      employeeSignature: `${signatureName.trim()} (Digital-Signed)`,
      signedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      doctorClinicName: category === 'sakit' ? doctorClinic.trim() : undefined,
      doctorLetterNo: category === 'sakit' ? doctorLetterNo.trim() : undefined,
      documentName: uploadedFileName || `Surat_${letterCode}_${targetUser.name.split(' ')[0]}.pdf`,
      documentSize: '1.15 MB',
    };

    submitLeaveRequest(newRequest);

    onClose();

    // Optionally directly trigger PDF view
    if (onSuccessOpenPDF) {
      setTimeout(() => {
        onSuccessOpenPDF({
          ...newRequest,
          id: `req-${Date.now()}`,
          userAvatar: targetUser.avatar,
          status: 'pending',
          createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        } as LeaveRequest);
      }, 300);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Buat Surat Pengajuan Digital (Format PDF Resmi)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Penerbitan Surat Izin, Sakit & Cuti Digital Dilengkapi Tanda Tangan Digital Sah
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
          
          {/* 1. Pilih Kategori Surat */}
          <div>
            <label className="block font-bold text-slate-800 dark:text-slate-200 mb-2">
              Pilih Jenis Surat Pengajuan Resmi:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              
              {/* Option Izin */}
              <button
                type="button"
                onClick={() => setCategory('izin')}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  category === 'izin'
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-500/20 font-bold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-base">📄</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                    Dispensasi
                  </span>
                </div>
                <p className="font-bold text-xs">Surat Izin</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                  Urusan keluarga, mendesak, atau keperluan dinas
                </p>
              </button>

              {/* Option Sakit */}
              <button
                type="button"
                onClick={() => setCategory('sakit')}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  category === 'sakit'
                    ? 'border-rose-600 bg-rose-50/70 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 ring-2 ring-rose-500/20 font-bold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-base">🩺</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300">
                    Medis
                  </span>
                </div>
                <p className="font-bold text-xs">Surat Izin Sakit</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                  Dispensasi istirahat disertai rujukan dokter
                </p>
              </button>

              {/* Option Cuti */}
              <button
                type="button"
                onClick={() => setCategory('cuti')}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  category === 'cuti'
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200 ring-2 ring-indigo-500/20 font-bold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-base">🏖️</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300">
                    Cuti Kerja
                  </span>
                </div>
                <p className="font-bold text-xs">Surat Cuti</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                  Hak cuti tahunan, cuti besar, atau khusus
                </p>
              </button>

            </div>
          </div>

          {/* 2. Pemohon / Karyawan Selection */}
          {!forcedUser && (
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Pilih Karyawan Pemohon (Master Data):
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  const u = users.find((x) => x.id === e.target.value);
                  if (u) setSignatureName(u.name);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold cursor-pointer"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.nik} ({u.department} · {u.position})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 3. Periode Tanggal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Mulai:
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold font-mono"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Selesai:
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold font-mono"
                required
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400 font-medium">Akumulasi Durasi:</span>
            <span className="font-bold text-indigo-700 dark:text-indigo-400">
              {calculatedDays} Hari Kerja Efektif
            </span>
          </div>

          {/* 4. Alasan / Keterangan Tertulis */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Keterangan Alasan Pengajuan (Tercantum pada Surat Resmi):
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                category === 'sakit'
                  ? 'Contoh: Mengalami demam dan radang tenggorokan akut, disarankan dokter istirahat total...'
                  : category === 'cuti'
                  ? 'Contoh: Pengambilan hak cuti tahunan untuk keperluan acara pernikahan keluarga di Jawa Tengah...'
                  : 'Contoh: Izin tidak dapat masuk kerja karena mengurus perpanjangan paspor dan KTP resmi...'
              }
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              required
            />
          </div>

          {/* 5. Khusus Surat Sakit: Dokter & No. SKD */}
          {category === 'sakit' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
              <div>
                <label className="block font-bold text-rose-900 dark:text-rose-300 mb-1">
                  Nama RS / Klinik / Dokter:
                </label>
                <input
                  type="text"
                  value={doctorClinic}
                  onChange={(e) => setDoctorClinic(e.target.value)}
                  placeholder="RS Siloam / Klinik Medika"
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                />
              </div>
              <div>
                <label className="block font-bold text-rose-900 dark:text-rose-300 mb-1">
                  Nomor Surat Keterangan Dokter:
                </label>
                <input
                  type="text"
                  value={doctorLetterNo}
                  onChange={(e) => setDoctorLetterNo(e.target.value)}
                  placeholder="SKD/IX/2026/088"
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>
          )}

          {/* 6. Kontak Darurat & Lampiran Dokumen */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Kontak Darurat yang Dapat Dihubungi:
              </label>
              <input
                type="text"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx (Keluarga)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Lampiran Berkas Pendukung (PDF/Foto):
              </label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 dark:file:bg-indigo-950 dark:file:text-indigo-300 hover:file:bg-indigo-100 cursor-pointer"
              />
              {uploadedFileName && (
                <p className="text-[10px] text-emerald-600 font-semibold mt-1">
                  ✓ Terlampir: {uploadedFileName}
                </p>
              )}
            </div>
          </div>

          {/* 7. Tanda Tangan Digital Karyawan */}
          <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                <PenTool className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Pengesahan Tanda Tangan Digital Karyawan</span>
              </span>
              <span className="text-[10px] font-mono text-indigo-700 dark:text-indigo-300 font-bold bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                E-Signature Sah
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Penandatangan Resmi:
                </label>
                <input
                  type="text"
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  required
                />
              </div>

              {/* Preview Signature Box */}
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-700 text-center">
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">
                  Pratinjau Tanda Tangan Digital:
                </p>
                <p className="font-serif italic text-base text-indigo-900 dark:text-indigo-300 font-bold tracking-widest">
                  {signatureName || 'Digital Signature'}
                </p>
                <p className="text-[9px] font-mono text-slate-400 mt-1">
                  Timestamp: {new Date().toLocaleDateString('id-ID')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="agreeDigitalConfirm"
                checked={isAgreed}
                onChange={(e) => setIsAgreed(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 accent-indigo-600 cursor-pointer"
              />
              <label
                htmlFor="agreeDigitalConfirm"
                className="text-[11px] text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
              >
                Saya menyatakan informasi yang saya isikan pada surat digital ini adalah benar dan dapat dipertanggungjawabkan.
              </label>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Terbitkan Surat & Buka PDF</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
