import React, { useState } from 'react';
import {
  Database,
  Shield,
  Radio,
  FileText,
  Copy,
  Check,
  X,
  Lock,
  Layers,
  Sparkles,
  ExternalLink,
  Code2,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { isFirebaseConfigured, testFirestoreConnection } from '../firebase';
import firebaseConfig from '../lib/firebaseConfigSafe';

interface FirebaseSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FirebaseSetupModal: React.FC<FirebaseSetupModalProps> = ({ isOpen, onClose }) => {
  const { showToast } = useAttendance();
  const [activeTab, setActiveTab] = useState<'overview' | 'schema' | 'security_rules' | 'storage' | 'realtime' | 'react_code'>('overview');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Tersalin ke Clipboard', 'Kode Firebase berhasil disalin.', 'info');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const ok = await testFirestoreConnection();
      if (ok) {
        setTestResult('success');
        showToast('Koneksi Firestore Aktif', 'Berhasil tersambung ke Google Cloud Firestore!', 'success');
      } else {
        setTestResult('warning');
      }
    } catch {
      setTestResult('error');
    } finally {
      setIsTesting(false);
    }
  };

  const reactInitCode = `// src/lib/firebase.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { safeFirebaseConfig } from './firebaseConfigSafe';

// Inisialisasi Firebase dengan safe fallback config
export const app = !getApps().length ? initializeApp(safeFirebaseConfig) : getApp();

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);`;

  const apiExamplesCode = `// Contoh Fungsi API Lengkap dengan Firebase (Murni GPS & Timestamp):

// 1. Rekam Presensi Masuk (Simpan GPS & Waktu Presensi ke Firestore)
export async function clockInWithFirebase(params: {
  userId: string;
  userName: string;
  lat: number;
  lng: number;
  workMode: 'WFO' | 'WFH' | 'Dinas Luar';
  distanceMeters: number;
  isInRadius: boolean;
  notes?: string;
}) {
  // Simpan data absensi ke Cloud Firestore 'attendances/{docId}'
  // Murni sensor GPS & Waktu tanpa biaya storage foto/video
  const today = new Date().toISOString().substring(0, 10);
  const docId = \`att_\${params.userId}_\${today}\`;
  
  await setDoc(doc(db, 'attendances', docId), {
    id: docId,
    userId: params.userId,
    userName: params.userName,
    date: today,
    clockIn: new Date().toLocaleTimeString('id-ID', { hour12: false }),
    clockInLat: params.lat,
    clockInLng: params.lng,
    clockInDistanceMtr: params.distanceMeters,
    clockInIsInRadius: params.isInRadius,
    workMode: params.workMode,
    notes: params.notes || '',
    status: params.isInRadius ? 'tepat_waktu' : 'terlambat',
    serverUpdated: serverTimestamp()
  }, { merge: true });
}

// 2. Real-time Listener (onSnapshot) untuk Dashboard Kehadiran HRD
export function subscribeAttendances(onData: (list: Attendance[]) => void) {
  return onSnapshot(collection(db, 'attendances'), (snapshot) => {
    const list = snapshot.docs.map(doc => doc.data() as Attendance);
    onData(list);
  });
}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl backdrop-blur-md border border-white/20">
              <Flame className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Arsitektur Basis Data Firebase & Cloud Firestore
                </h2>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  Provisioned & Active
                </span>
              </div>
              <p className="text-xs text-amber-100 mt-0.5">
                Cloud Firestore NoSQL, Firebase Authentication, Storage, & Real-time onSnapshot Synchronization
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-6 py-2 gap-2 text-xs font-medium">
          {[
            { id: 'overview', label: 'Ringkasan Arsitektur', icon: Layers },
            { id: 'schema', label: 'Koleksi Firestore', icon: Database },
            { id: 'security_rules', label: 'Security Rules (8 Pilar)', icon: Shield },
            { id: 'storage', label: 'Storage (Selfie & PDF)', icon: FileText },
            { id: 'realtime', label: 'Realtime onSnapshot', icon: Radio },
            { id: 'react_code', label: 'Inisialisasi & SDK React', icon: Code2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-amber-600 text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 text-slate-800 text-sm space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70">
                  <div className="flex items-center gap-2 text-amber-800 font-bold mb-1">
                    <Database className="w-5 h-5 text-amber-600" />
                    <span>Cloud Firestore</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Menyimpan data absensi, titik koordinat GPS, shift, data pegawai, dan tiket helpdesk dalam format dokumen NoSQL berskala tinggi.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/70">
                  <div className="flex items-center gap-2 text-blue-800 font-bold mb-1">
                    <Shield className="w-5 h-5 text-blue-600" />
                    <span>Security Rules</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Menerapkan 8 Pilar aturan keamanan Firestore (ABAC & RBAC) untuk membatasi hak akses antara Admin, HRD/Manajer, dan Karyawan.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold mb-1">
                    <Radio className="w-5 h-5 text-emerald-600" />
                    <span>Real-time onSnapshot</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sinkronisasi instan sub-detik untuk log kehadiran HRD dan notifikasi otomatis tanpa memerlukan polling manual.
                  </p>
                </div>
              </div>

              {/* Live Project Config Box */}
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-600" />
                    <h3 className="font-semibold text-slate-900">Konfigurasi Firebase Aktif</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleTestConnection}
                      disabled={isTesting}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                    >
                      {isTesting ? 'Menguji...' : 'Uji Koneksi Firestore'}
                    </button>
                  </div>
                </div>

                {testResult === 'success' && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Koneksi ke Firestore Enterprise aktif dan siap menerima data!</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="text-slate-500 font-medium">Project ID:</span>
                    <p className="font-mono text-slate-900 mt-0.5">{firebaseConfig.projectId}</p>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="text-slate-500 font-medium">Database ID:</span>
                    <p className="font-mono text-slate-900 mt-0.5">{firebaseConfig.firestoreDatabaseId}</p>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="text-slate-500 font-medium">Auth Domain:</span>
                    <p className="font-mono text-slate-900 mt-0.5">{firebaseConfig.authDomain}</p>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="text-slate-500 font-medium">Storage Bucket:</span>
                    <p className="font-mono text-slate-900 mt-0.5">{firebaseConfig.storageBucket}</p>
                  </div>
                </div>
              </div>

              {/* Status Comparison Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Fitur / Komponen</th>
                      <th className="py-2.5 px-4">Sebelumnya (Supabase)</th>
                      <th className="py-2.5 px-4 bg-amber-50/50 text-amber-900">Sekarang (Firebase)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 px-4 font-medium text-slate-900">Database Engine</td>
                      <td className="py-2.5 px-4 text-slate-600">PostgreSQL (Relational SQL)</td>
                      <td className="py-2.5 px-4 font-semibold text-amber-900 bg-amber-50/20">Google Cloud Firestore (NoSQL Scalable Documents)</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-medium text-slate-900">Otorisasi & Akses</td>
                      <td className="py-2.5 px-4 text-slate-600">PostgreSQL Row Level Security (RLS)</td>
                      <td className="py-2.5 px-4 font-semibold text-amber-900 bg-amber-50/20">Firestore Security Rules (ABAC/RBAC 8 Pillars)</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-medium text-slate-900">Sinkronisasi Realtime</td>
                      <td className="py-2.5 px-4 text-slate-600">Supabase Realtime (WebSocket WAL)</td>
                      <td className="py-2.5 px-4 font-semibold text-amber-900 bg-amber-50/20">Firestore onSnapshot Native Document Listeners</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-medium text-slate-900">Penyimpanan Berkas</td>
                      <td className="py-2.5 px-4 text-slate-600">Supabase Storage S3</td>
                      <td className="py-2.5 px-4 font-semibold text-amber-900 bg-amber-50/20">Firebase Cloud Storage ('selfies' & 'documents')</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: SCHEMA */}
          {activeTab === 'schema' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-600">
                  Struktur koleksi dokumen Cloud Firestore sesuai definisi <code className="text-amber-700 bg-amber-50 px-1 py-0.5 rounded">firebase-blueprint.json</code>:
                </p>
                <button
                  onClick={() => copyToClipboard(JSON.stringify(firebaseConfig, null, 2), 'config')}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg hover:bg-slate-50 flex items-center gap-1"
                >
                  {copiedKey === 'config' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin JSON
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-900 font-semibold mb-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <span>Koleksi <code>attendances</code></span>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">
                    Dokumen ID: <code>att_{'{userId}'}_{'{date}'}</code>
                  </p>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
{`{
  "id": "att_usr-emp-01_2026-09-28",
  "userId": "usr-emp-01",
  "userName": "Bima Wicaksono",
  "date": "2026-09-28",
  "clockIn": "07:54:12",
  "clockInLat": -6.20882,
  "clockInLng": 106.84561,
  "clockInDistanceMtr": 18,
  "clockInIsInRadius": true,
  "clockInSelfie": "https://firebasestorage...",
  "workMode": "WFO",
  "status": "tepat_waktu",
  "lateMinutes": 0,
  "overtimeMinutes": 0,
  "isVerified": true
}`}
                  </pre>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-900 font-semibold mb-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    <span>Koleksi <code>leave_requests</code></span>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">
                    Pengajuan cuti dan surat izin sakit dengan lampiran PDF
                  </p>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
{`{
  "id": "req-1718029102",
  "userId": "usr-emp-02",
  "userName": "Siti Rahma",
  "type": "izin_sakit",
  "startDate": "2026-09-29",
  "endDate": "2026-09-30",
  "totalDays": 2,
  "reason": "Sakit demam tipes",
  "attachmentPdfUrl": "https://firebasestorage...",
  "status": "pending"
}`}
                  </pre>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-900 font-semibold mb-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    <span>Koleksi <code>helpdesk_tickets</code></span>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">
                    Konsultasi & subkoleksi chat percakapan kepegawaian
                  </p>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
{`// helpdesk_tickets/{ticketId}
{
  "id": "tkt-01",
  "ticketNumber": "TKT-2026-8812",
  "userId": "usr-emp-01",
  "category": "koreksi_waktu",
  "subject": "Koreksi Clock-In Lupa Absen",
  "priority": "medium",
  "status": "in_progress"
}
// Subkoleksi: messages/{msgId}`}
                  </pre>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-900 font-semibold mb-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                    <span>Koleksi <code>offices</code> & <code>shifts</code></span>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">
                    Titik koordinat kantor geofence dan toleransi keterlambatan
                  </p>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
{`{
  "id": "ofc-jkt-01",
  "name": "Kantor Pusat Jakarta",
  "latitude": -6.2087634,
  "longitude": 106.845599,
  "radiusMeters": 100,
  "isActive": true
}`}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SECURITY RULES */}
          {activeTab === 'security_rules' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                <div className="flex items-center gap-2 text-emerald-900 font-bold mb-1">
                  <Shield className="w-5 h-5 text-emerald-700" />
                  <span>Firestore Security Rules Telah Terpasang (Deployed)</span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Aturan keamanan Cloud Firestore dievaluasi pada sisi server dengan default-deny, isolasi PII, pengesahan status terminal pada cuti, dan perlindungan geofence admin.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-800 text-slate-200 px-4 py-2.5 text-xs flex justify-between items-center">
                  <span className="font-mono">firestore.rules (8 Pillars of Hardened Rules)</span>
                  <button
                    onClick={() => copyToClipboard(`// firestore.rules deployed`, 'rules')}
                    className="flex items-center gap-1 hover:text-white"
                  >
                    <Copy className="w-3.5 h-3.5" /> Salin Aturan
                  </button>
                </div>
                <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // 1. Default Deny Safety Net
    match /{document=**} {
      allow read, write: if false;
    }

    function isSignedIn() { return request.auth != null; }
    function isOwner(userId) { return isSignedIn() && request.auth.uid == userId; }
    function isAdmin() {
      return isSignedIn() && (
        (request.auth.token.email == 'projectrifaazharr@gmail.com' && request.auth.token.email_verified == true) ||
        exists(/databases/$(database)/documents/admins/$(request.auth.uid))
      );
    }
    function isManager() {
      return isAdmin() || (
        isSignedIn() && (
          exists(/databases/$(database)/documents/managers/$(request.auth.uid)) ||
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'manager'
        )
      );
    }

    // Validation Blueprint Helper
    function isValidAttendance(data) {
      return data.keys().hasAll(['id', 'userId', 'date', 'clockIn', 'workMode', 'status']) &&
        data.id is string && data.id.size() <= 128 &&
        data.workMode in ['WFO', 'WFH', 'Dinas'] &&
        data.status in ['tepat_waktu', 'terlambat', 'lembur', 'izin', 'sakit', 'alpa'];
    }

    // Attendances
    match /attendances/{attendanceId} {
      allow get: if isOwner(resource.data.userId) || isManager();
      allow list: if isManager() || (isSignedIn() && resource.data.userId == request.auth.uid);
      allow create: if isValidAttendance(request.resource.data) && (isOwner(request.resource.data.userId) || isManager());
      allow update: if isManager() || (
        isOwner(resource.data.userId) &&
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['clockOut', 'clockOutLat', 'clockOutLng', 'clockOutSelfie', 'overtimeMinutes', 'status', 'notes', 'serverUpdated'])
      );
    }

    // Leave Requests
    match /leave_requests/{requestId} {
      allow get: if isOwner(resource.data.userId) || isManager();
      allow list: if isManager() || (isSignedIn() && resource.data.userId == request.auth.uid);
      allow create: if isOwner(request.resource.data.userId) && request.resource.data.status == 'pending';
      allow update: if isManager() && (resource.data.status == 'pending' || isAdmin());
    }
  }
}`}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 4: STORAGE */}
          {activeTab === 'storage' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                  <FileText className="w-5 h-5 text-amber-600" />
                  Struktur Penyimpanan Firebase Storage
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Sistem HadirKu menggunakan efisiensi penyimpanan: fitur upload foto/video presensi ditiadakan untuk menghemat biaya cloud, sehingga Cloud Storage difokuskan secara optimal untuk berkas dokumen perizinan & surat medis (PDF):
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                    <span className="font-semibold text-slate-900">Sensor GPS & Waktu (Cloud Firestore):</span>
                    <p className="text-slate-500 mt-1 font-mono">attendances/{'{docId}'}</p>
                    <p className="text-slate-600 mt-1">Absensi murni koordinat GPS (lat/lng/radius) & timestamp tanpa beban penyimpanan foto/video.</p>
                  </div>
                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                    <span className="font-semibold text-slate-900">Folder Dokumen (/documents/):</span>
                    <p className="text-slate-500 mt-1 font-mono">documents/{'{userId}'}/{'{timestamp}'}_surat_dokter.pdf</p>
                    <p className="text-slate-600 mt-1">Menyimpan berkas PDF surat izin sakit / keterangan dokter resmi.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: REALTIME */}
          {activeTab === 'realtime' && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <div className="flex items-center gap-2 text-amber-900 font-bold mb-1">
                  <Radio className="w-5 h-5 text-amber-600" />
                  <span>Sinkronisasi Instan Menggunakan Firestore onSnapshot</span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Berbeda dengan polling berkala, Firebase Firestore menggunakan koneksi persistent streaming. Saat karyawan di lapangan menekan tombol Clock In, dokumen di Firestore bertambah dan langsung memicu notifikasi serta pembaruan data pada Dashboard Manajer/HRD secara instan!
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-800 text-slate-200 px-4 py-2.5 text-xs font-mono">
                  Contoh Listener Real-time di React:
                </div>
                <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
{`import { onSnapshot, collection } from 'firebase/firestore';
import { db } from './lib/firebase';

useEffect(() => {
  // Mendengarkan setiap ada record kehadiran baru atau perubahan status
  const unsubscribe = onSnapshot(collection(db, 'attendances'), (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        console.log('Karyawan baru saja Clock In:', change.doc.data().userName);
      }
    });
  });

  return () => unsubscribe();
}, []);`}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 6: REACT CODE */}
          {activeTab === 'react_code' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-xs text-slate-600">Inisialisasi Firebase SDK di React:</p>
                <button
                  onClick={() => copyToClipboard(reactInitCode, 'init')}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg hover:bg-slate-50 flex items-center gap-1"
                >
                  {copiedKey === 'init' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin Inisialisasi
                </button>
              </div>

              <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono rounded-xl overflow-x-auto leading-relaxed">
                {reactInitCode}
              </pre>

              <div className="flex justify-between items-center pt-2">
                <p className="text-xs text-slate-600">Contoh Fungsi Layanan (Service Functions):</p>
                <button
                  onClick={() => copyToClipboard(apiExamplesCode, 'api')}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg hover:bg-slate-50 flex items-center gap-1"
                >
                  {copiedKey === 'api' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin API
                </button>
              </div>

              <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono rounded-xl overflow-x-auto leading-relaxed max-h-80">
                {apiExamplesCode}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Firestore Database: <strong>{firebaseConfig.firestoreDatabaseId}</strong></span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-medium transition-colors"
          >
            Tutup Dialog
          </button>
        </div>
      </div>
    </div>
  );
};
