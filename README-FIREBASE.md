# HadirKu Pro - Arsitektur Backend Firebase & Cloud Firestore

Aplikasi Sistem Informasi Absensi & Presensi Karyawan Enterprise telah berhasil dimigrasikan dari Supabase ke **Google Firebase (Cloud Firestore & Firebase Storage)**.

---

## 1. Ikhtisar Arsitektur Firebase

- **Basis Data Utama:** Google Cloud Firestore (NoSQL Scalable Document Database)
- **Otorisasi & Keamanan:** `firestore.rules` berbasis ABAC (Attribute-Based Access Control) & RBAC (Role-Based Access Control) dengan 8 Pilar Aturan Keamanan Hardened.
- **Penyimpanan Berkas:** Firebase Storage untuk foto swafoto kehadiran (`selfies/`) dan dokumen PDF surat dokter / cuti (`documents/`).
- **Sinkronisasi Real-time:** Firestore `onSnapshot` Native Listeners untuk pembaruan instan dashboard HRD dan notifikasi pegawai tanpa polling.
- **Frontend:** React 19 + TypeScript + Tailwind CSS.

---

## 2. Struktur Koleksi Dokumen (Cloud Firestore)

Sesuai spesifikasi `firebase-blueprint.json`:

### a. Koleksi `attendances`
Dokumen per presensi harian karyawan:
- ID Dokumen: `att_{userId}_{YYYY-MM-DD}`
- Data:
  ```json
  {
    "id": "att_usr-emp-01_2026-09-28",
    "userId": "usr-emp-01",
    "userName": "Bima Wicaksono",
    "date": "2026-09-28",
    "clockIn": "07:54:12",
    "clockInLat": -6.20882,
    "clockInLng": 106.84561,
    "clockInDistanceMtr": 18,
    "clockInIsInRadius": true,
    "clockInSelfie": "https://firebasestorage.googleapis.com/...",
    "clockOut": "17:05:00",
    "workMode": "WFO",
    "status": "tepat_waktu",
    "lateMinutes": 0,
    "overtimeMinutes": 0,
    "isVerified": true
  }
  ```

### b. Koleksi `leave_requests`
Pengajuan cuti tahunan, izin sakit, dan lampiran surat dokter:
- Fields: `id`, `userId`, `type`, `startDate`, `endDate`, `totalDays`, `reason`, `attachmentPdfUrl`, `status` (`pending` | `approved` | `rejected`), `reviewerId`, `reviewedAt`.

### c. Koleksi `helpdesk_tickets`
Konsultasi kepegawaian & helpdesk tiket:
- Fields: `id`, `ticketNumber`, `userId`, `category`, `subject`, `priority`, `status`, `createdAt`.
- Subkoleksi `messages/{messageId}`: Pesan percakapan real-time.

### d. Koleksi `offices` & `shifts`
- `offices`: Titik koordinat GPS kantor cabang dan radius toleransi geofence (meter).
- `shifts`: Jam mulai, jam pulang kerja, dan batas toleransi keterlambatan (*grace period*).

---

## 3. Aturan Keamanan (firestore.rules)

Pilar keamanan ABAC & RBAC yang diterapkan:
1. **Default Deny Safety Net**: Segala operasi yang tidak dideklarasikan secara eksplisit ditolak otomatis (`allow read, write: if false;`).
2. **Isolasi PII & Hak Milik**: Karyawan hanya dapat membaca dan menulis dokumen mereka sendiri (`isOwner(userId)`).
3. **Supervisi Manajer & HRD**: Manajer HRD memiliki izin memeriksa log presensi, memverifikasi foto selfie & GPS, serta menyetujui/menolak cuti.
4. **Bootstrapped Administrator**: Akun administrator (`projectrifaazharr@gmail.com`) memegang kontrol penuh atas pengaturan cabang geofence dan master shift kerja.
5. **State Finalization**: Status permohonan cuti yang telah diputuskan tidak dapat dimutasi sembarangan oleh pihak non-otoritas.

---

## 4. Inisialisasi Firebase SDK di React

File konfigurasi berada di `src/lib/firebase.ts`:

```typescript
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
```

Untuk melihat skema lengkap, buka menu **Firebase & Firestore** di header atau sidebar dashboard aplikasi.
