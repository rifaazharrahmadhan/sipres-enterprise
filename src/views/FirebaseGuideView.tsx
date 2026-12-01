import React, { useState } from 'react';
import {
  Database,
  Shield,
  Layers,
  Radio,
  Copy,
  Check,
  Code2,
  ExternalLink,
  ShieldCheck,
  FileText,
  Flame,
  CheckCircle2,
  Cloud,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { testFirestoreConnection } from '../firebase';
import { FirebaseSetupModal } from '../components/FirebaseSetupModal';
import firebaseConfig from '../lib/firebaseConfigSafe';

export const FirebaseGuideView: React.FC = () => {
  const { showToast, firebaseUser, loginGoogle, logout, isFirebaseConfigured } = useAttendance();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState<boolean | null>(null);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Tersalin ke Clipboard', 'Teks berhasil disalin.', 'info');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestSuccess(null);
    try {
      const ok = await testFirestoreConnection();
      setTestSuccess(ok);
      if (ok) {
        showToast('Koneksi Firestore Berhasil', 'Koneksi ke Google Cloud Firestore Enterprise aktif.', 'success');
      }
    } catch {
      setTestSuccess(false);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold border border-amber-200 mb-1">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            Basis Data Aktif: Firebase Cloud Firestore
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Arsitektur Backend Firebase & Cloud Firestore
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Migrasi Penuh ke Google Cloud Firestore, Security Rules (ABAC/RBAC), Storage & Realtime onSnapshot
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md shadow-amber-500/25 transition-all"
        >
          <Code2 className="w-4 h-4" />
          <span>Lihat Koleksi & Security Rules</span>
        </button>
      </div>

      {/* Connection Status Card */}
      <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Flame className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-slate-900 text-sm">Status Basis Data Firebase</h3>
                {firebaseUser ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Terhubung ({firebaseUser.email || 'Google Auth'})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                    {isFirebaseConfigured ? 'Belum Terhubung ke Akun Google' : 'Konfigurasi Tidak Ditemukan'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Proyek: <strong className="text-slate-800 font-mono">{firebaseConfig.projectId}</strong> | DB ID: <strong className="text-slate-800 font-mono">{firebaseConfig.firestoreDatabaseId}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFirebaseConfigured &&
              (firebaseUser ? (
                <button
                  onClick={() => logout()}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition-colors cursor-pointer"
                >
                  Putuskan Sesi Google
                </button>
              ) : (
                <button
                  onClick={() => loginGoogle()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Hubungkan Akun Google (Firebase)</span>
                </button>
              ))}
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              {isTesting ? 'Menguji...' : 'Uji Koneksi Server'}
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs border border-amber-200 transition-colors flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Dokumentasi Lengkap</span>
            </button>
          </div>
        </div>

        {testSuccess === true && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Koneksi ke Firestore Enterprise aktif dan validasi handshake server berhasil!</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
              Cloud Database
            </span>
            <span className="text-xs font-bold text-slate-800">Cloud Firestore (Enterprise)</span>
            <p className="text-[11px] text-slate-500 mt-1">Multi-region NoSQL</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
              Aturan Keamanan
            </span>
            <span className="text-xs font-bold text-slate-800">firestore.rules (8 Pilar)</span>
            <p className="text-[11px] text-slate-500 mt-1">ABAC / RBAC Terpasang</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
              Sinkronisasi
            </span>
            <span className="text-xs font-bold text-slate-800">onSnapshot Native</span>
            <p className="text-[11px] text-slate-500 mt-1">Real-time Sub-Detik</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
              Penyimpanan Berkas
            </span>
            <span className="text-xs font-bold text-slate-800">Firebase Storage</span>
            <p className="text-[11px] text-slate-500 mt-1">Swafoto & PDF Cuti</p>
          </div>
        </div>
      </div>

      {/* Feature Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Autentikasi & Security Rules */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 font-bold">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Autentikasi & Firestore Security Rules</h3>
              <p className="text-[11px] text-slate-500">Membatasi Hak Akses Admin, HRD/Manajer & Karyawan</p>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Aturan keamanan Cloud Firestore diterapkan pada tingkat database server. Karyawan hanya dapat membaca dan menulis dokumen presensinya sendiri, sementara Manajer HRD dan Administrator memiliki hak supervisi, persetujuan cuti, dan manajemen master data.
          </p>
          <div className="p-3.5 rounded-2xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto space-y-1">
            <span className="text-slate-400">// Contoh Aturan Koleksi attendances:</span>
            <p className="text-emerald-400">{`match /attendances/{attendanceId} {`}</p>
            <p className="pl-4 text-slate-300">{`allow get: if isOwner(resource.data.userId) || isManager();`}</p>
            <p className="pl-4 text-slate-300">{`allow list: if isManager() || (isSignedIn() && resource.data.userId == request.auth.uid);`}</p>
            <p className="pl-4 text-amber-300">{`allow create: if isValidAttendance(incoming()) && (isOwner(incoming().userId) || isManager());`}</p>
            <p className="text-emerald-400">{`}`}</p>
          </div>
        </div>

        {/* Card 2: Realtime onSnapshot */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-bold">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Sinkronisasi Real-time (Firestore onSnapshot)</h3>
              <p className="text-[11px] text-slate-500">Pembaruan Langsung Tanpa Polling</p>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Dengan listener <code>onSnapshot</code>, begitu karyawan menekan tombol Clock In, dokumen di Firestore bertambah dan dashboard kehadiran HRD langsung diperbarui secara instan disertai notifikasi otomatis.
          </p>
          <div className="p-3.5 rounded-2xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto space-y-1">
            <span className="text-slate-400">// Listener Realtime di AttendanceContext:</span>
            <p className="text-blue-400">{`onSnapshot(collection(db, 'attendances'), (snapshot) => {`}</p>
            <p className="pl-4 text-slate-300">{`const records = snapshot.docs.map(d => d.data());`}</p>
            <p className="pl-4 text-emerald-400">{`setAttendances(mergeRecords(records));`}</p>
            <p className="text-blue-400">{`});`}</p>
          </div>
        </div>
      </div>

      {/* Modal */}
      <FirebaseSetupModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
};
