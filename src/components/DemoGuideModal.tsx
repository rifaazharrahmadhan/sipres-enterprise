import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Lightbulb,
  ArrowRight,
  UserCheck,
  Shield,
  MapPin,
  Flame,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';

interface DemoGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToEmployee: () => void;
  onSwitchToAdmin: () => void;
}

export const DemoGuideModal: React.FC<DemoGuideModalProps> = ({
  isOpen,
  onClose,
  onSwitchToEmployee,
  onSwitchToAdmin,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-50 to-indigo-50/50 dark:from-slate-800 dark:to-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Panduan Penggunaan Sistem Presensi
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Alur terintegrasi Layanan Mandiri Karyawan dan Dashboard Admin.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 text-xs text-slate-600 dark:text-slate-300 max-h-[75vh] overflow-y-auto">
          {/* Intro Box */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-indigo-950 dark:text-indigo-200 text-xs">
                Sistem Informasi Presensi SIPRES Enterprise
              </p>
              <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300 leading-relaxed">
                Pencatatan kehadiran karyawan berbasis validasi GPS Geofence dan QR Code Kiosk, dengan sinkronisasi langsung ke konsol manajemen HR.
              </p>
            </div>
          </div>

          {/* 3 Step Workflow */}
          <div className="space-y-3">
            <h4 className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-wider">
              Alur Presensi & Pemantauan:
            </h4>

            {/* Step 1 */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-3.5">
              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                1
              </span>
              <div className="space-y-1 flex-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Presensi Mandiri Karyawan
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Pilih mode kerja (WFO atau WFH), lalu klik <strong>&ldquo;Absen Masuk (Clock In)&rdquo;</strong>. Sistem memvalidasi koordinat GPS perangkat terhadap radius kantor yang ditentukan.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-3.5">
              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                2
              </span>
              <div className="space-y-1 flex-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  Pencatatan Data & Verifikasi
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Data jam masuk, ketepatan waktu, dan status radius langsung tercatat dan terverifikasi di sistem database.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-3.5">
              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                3
              </span>
              <div className="space-y-1 flex-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-indigo-600" />
                  Pemantauan di Dashboard Admin
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Tim HR dapat memantau KPI tingkat kehadiran, audit GPS, menyetujui pengajuan cuti, dan mengunduh rekap laporan kehadiran sewaktu-waktu.
                </p>
              </div>
            </div>
          </div>

          {/* Location Help */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
            <p className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
              <MapPin className="w-3.5 h-3.5 text-indigo-500" />
              Ketentuan Lokasi Geofence GPS:
            </p>
            <p className="leading-relaxed text-slate-500 dark:text-slate-400">
              Presensi WFO memerlukan posisi berada di dalam radius kantor. Presensi WFH dapat dilakukan dari lokasi manapun dengan verifikasi catatan kerja.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            Tutup Panduan
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onSwitchToEmployee();
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Buka Layanan Karyawan</span>
            </button>

            <button
              onClick={() => {
                onSwitchToAdmin();
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Buka Admin Console</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
