import React, { useState, useEffect } from 'react';
import {
  Building2,
  Globe,
  Mail,
  Phone,
  MapPin,
  Sparkles,
  X,
  Save,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { useAttendance, DEFAULT_COMPANY_PROFILE } from '../context/AttendanceContext';

interface CompanyProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CompanyProfileModal: React.FC<CompanyProfileModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { companyProfile, updateCompanyProfile, users } = useAttendance();

  const [companyName, setCompanyName] = useState(companyProfile.companyName);
  const [appBrandName, setAppBrandName] = useState(companyProfile.appBrandName);
  const [website, setWebsite] = useState(companyProfile.website);
  const [email, setEmail] = useState(companyProfile.email);
  const [phone, setPhone] = useState(companyProfile.phone);
  const [address, setAddress] = useState(companyProfile.address);

  useEffect(() => {
    if (isOpen) {
      setCompanyName(companyProfile.companyName);
      setAppBrandName(companyProfile.appBrandName);
      setWebsite(companyProfile.website);
      setEmail(companyProfile.email);
      setPhone(companyProfile.phone);
      setAddress(companyProfile.address);
    }
  }, [isOpen, companyProfile]);

  if (!isOpen) return null;

  const adminUser = users.find((u) => u.role === 'admin' || u.id === 'usr-admin-1');
  const hrdUser = users.find((u) => u.role === 'manager' || u.id === 'usr-hrd-1');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanyProfile({
      companyName,
      appBrandName,
      website,
      email,
      phone,
      address,
    });
    onClose();
  };

  const handleResetDefault = () => {
    setCompanyName(DEFAULT_COMPANY_PROFILE.companyName);
    setAppBrandName(DEFAULT_COMPANY_PROFILE.appBrandName);
    setWebsite(DEFAULT_COMPANY_PROFILE.website);
    setEmail(DEFAULT_COMPANY_PROFILE.email);
    setPhone(DEFAULT_COMPANY_PROFILE.phone);
    setAddress(DEFAULT_COMPANY_PROFILE.address);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                Pengaturan Nama PT & Website Perusahaan
              </h2>
              <p className="text-[11px] text-slate-400">
                Perubahan otomatis tampil di Kop Surat & hasil Cetak PDF Laporan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Live Kop Surat Preview */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Pratinjau Kop Surat & Tanda Tangan Cetak PDF
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="border-b border-slate-200 dark:border-slate-700 pb-2">
                <p className="text-xs font-black text-slate-900 dark:text-white uppercase">
                  {appBrandName || 'SIPRES ENTERPRISE HR SUITE'}
                </p>
                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase">
                  {companyName || 'NAMA PT PERUSAHAAN'}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {address} | Telp: {phone} | Web: {website}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 dark:text-slate-300 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="truncate">
                    Admin PDF: <strong>{adminUser?.name || 'Belum diatur'}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">
                    HRD PDF: <strong>{hrdUser?.name || 'Belum diatur'}</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                <span>Nama PT / Perusahaan Resmi *</span>
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Contoh: PT. MAJU JAYA ABADI"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-indigo-500" />
                <span>Website Perusahaan *</span>
              </label>
              <input
                type="text"
                required
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Contoh: www.perusahaananda.co.id"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span>Nama Sistem / Header Kop</span>
              </label>
              <input
                type="text"
                value={appBrandName}
                onChange={(e) => setAppBrandName(e.target.value)}
                placeholder="Contoh: SIPRES ENTERPRISE HR SUITE"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-indigo-500" />
                <span>Email Resmi HRD</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hrd@perusahaan.co.id"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-indigo-500" />
                <span>Telepon Kantor</span>
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(021) 5290-8800"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                <span>Alamat Lengkap Kantor</span>
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Alamat lengkap kantor pusat..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
            <strong>Info:</strong> Nama <strong>Admin</strong> dan <strong>HRD</strong> di bagian tanda tangan Cetak PDF diambil langsung dari data di menu <strong>Kelola Pegawai</strong>. Jika nama Admin/HRD diubah di sana, hasil PDF juga ikut berubah otomatis.
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Profil PT & Web</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
