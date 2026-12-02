import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  Camera,
  Clock,
  Building,
  RefreshCw,
  ArrowLeft,
  AlertTriangle,
  Play,
  Square,
  SwitchCamera,
  Lock,
  HelpCircle,
  KeyRound,
  Shield,
  FlipHorizontal,
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import confetti from 'canvas-confetti';
import { useAttendance } from '../context/AttendanceContext';
import { UserAvatar } from '../components/UserAvatar';
import { getLocalDateKey, resolveEffectiveBarcodeCycle } from '../utils/barcodeUtils';

export const KioskScanner: React.FC = () => {
  const {
    users,
    attendances,
    recordKioskAttendance,
    setActiveView,
    offices,
    barcodeCycleToken,
    barcodeCycleUpdatedAt,
    barcodeResetTime,
    isAdminAuthenticated,
    isAdminRole,
    loginAdmin,
    logoutAdmin,
    todayDate,
    showToast,
  } = useAttendance();
  const navigate = useNavigate();

  // Direct Admin Access Gate for /kiosk route (ID Admin + Password -> Firestore admin_users)
  const [kioskAdminIdInput, setKioskAdminIdInput] = useState('');
  const [kioskPasswordInput, setKioskPasswordInput] = useState('');
  const [showKioskPassword, setShowKioskPassword] = useState(false);
  const [kioskPinError, setKioskPinError] = useState('');
  const [isVerifyingKioskPin, setIsVerifyingKioskPin] = useState(false);

  const hasAdminKioskAccess = isAdminAuthenticated && isAdminRole;

  const handleUnlockKiosk = async (e: React.FormEvent) => {
    e.preventDefault();
    setKioskPinError('');
    const cleanId = kioskAdminIdInput.trim();
    const cleanPass = kioskPasswordInput.trim();
    if (!cleanId || !cleanPass) {
      setKioskPinError('ID Admin dan Password wajib diisi.');
      return;
    }

    setIsVerifyingKioskPin(true);
    try {
      const res = await loginAdmin(cleanId, cleanPass);
      if (res.success && res.role === 'admin') {
        setKioskAdminIdInput('');
        setKioskPasswordInput('');
        setShowKioskPassword(false);
      } else {
        if (res.success && res.role === 'hrd') {
          logoutAdmin();
          setKioskPinError('Akses ditolak! Kiosk Scanner hanya dapat dibuka oleh akun Admin.');
        } else {
          setKioskPinError(res.message || 'ID Admin atau Password salah.');
        }
      }
    } catch {
      setKioskPinError('ID Admin atau Password salah.');
    } finally {
      setIsVerifyingKioskPin(false);
    }
  };

  const hqOffice = offices[0] || { name: 'Cyber 2 Tower Jakarta' };

  // Digital clock
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  // Scanning state
  const [isScannerRunning, setIsScannerRunning] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showPermissionGuide, setShowPermissionGuide] = useState(false);
  const [availableCameras, setAvailableCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [currentCameraIndex, setCurrentCameraIndex] = useState(0);
  const [isMirrorOn, setIsMirrorOn] = useState(true);
  const [isScannerZoomed, setIsScannerZoomed] = useState(false);
  const [isBarcodeDetected, setIsBarcodeDetected] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isCooldownRef = useRef(false);
  const detectTimerRef = useRef<number | null>(null);

  const triggerBarcodeDetectedState = (durationMs = 2400) => {
    setIsBarcodeDetected(true);
    if (detectTimerRef.current) {
      window.clearTimeout(detectTimerRef.current);
    }
    detectTimerRef.current = window.setTimeout(() => {
      setIsBarcodeDetected(false);
      detectTimerRef.current = null;
    }, durationMs);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isScannerZoomed) {
        setIsScannerZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isScannerZoomed]);

  // Real-time native BarcodeDetector frame watcher so the scanline sweeps up/down immediately when a barcode enters view
  useEffect(() => {
    if (!isScannerRunning) {
      setIsBarcodeDetected(false);
      return;
    }

    const DetectorCtor = (window as unknown as { BarcodeDetector?: new (opts?: { formats?: string[] }) => { detect: (source: HTMLVideoElement) => Promise<unknown[]> } }).BarcodeDetector;
    if (!DetectorCtor) return;

    let detector: { detect: (source: HTMLVideoElement) => Promise<unknown[]> } | null = null;
    try {
      detector = new DetectorCtor({ formats: ['qr_code'] });
    } catch {
      return;
    }

    let cancelled = false;
    const interval = window.setInterval(async () => {
      if (cancelled || !detector) return;
      const videoEl = document.querySelector('#kiosk-reader video') as HTMLVideoElement | null;
      if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth === 0) return;
      try {
        const codes = await detector.detect(videoEl);
        if (!cancelled && Array.isArray(codes) && codes.length > 0) {
          triggerBarcodeDetectedState(1200);
        }
      } catch {
        // Ignore single-frame decode errors
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [isScannerRunning]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('id-ID', { hour12: false }));
      setCurrentDate(
        now.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Audio beep feedback helper
  const playSuccessSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // Audio autoplay policy fallback
    }
  };

  // Process decoded QR payload (strictly requires daily Admin-rotated barcode)
  const handleDecodedText = (decodedText: string) => {
    if (isCooldownRef.current) return;
    isCooldownRef.current = true;

    try {
      const raw = decodedText.trim();
      const cycleMatch = raw.match(/^(.*)-(\d{8})-(CYC-[A-Za-z0-9-]+)$/);

      if (!cycleMatch) {
        setCameraError(
          'Barcode tidak valid! Semua aktivitas absen Kiosk wajib menggunakan QR Code harian resmi yang diperbarui oleh Admin.'
        );
        showToast(
          'Barcode Tidak Valid',
          'Gunakan QR Code harian terbaru dari Kartu ID Digital Karyawan.',
          'warning'
        );
        setTimeout(() => {
          isCooldownRef.current = false;
        }, 3000);
        return;
      }

      const parsedNik = cycleMatch[1].trim();
      const scannedDateKey = cycleMatch[2];
      const scannedCycleToken = cycleMatch[3];

      // Verifikasi Anti-Titip Absen: Pastikan tanggal & token siklus aktif hari ini (otomatis rotasi pukul barcodeResetTime)
      const now = new Date();
      const todayKey = getLocalDateKey(now);
      let storedToken = barcodeCycleToken;
      let storedUpdatedAt = barcodeCycleUpdatedAt;
      let storedResetTime = barcodeResetTime;
      try {
        storedToken = localStorage.getItem('sipres_barcode_cycle_token') || barcodeCycleToken;
        storedUpdatedAt = localStorage.getItem('sipres_barcode_cycle_updated_at') || barcodeCycleUpdatedAt;
        storedResetTime = localStorage.getItem('sipres_barcode_reset_time') || barcodeResetTime;
      } catch {
        // fallback to context values
      }
      const effectiveCycle = resolveEffectiveBarcodeCycle({
        now,
        storedToken,
        storedUpdatedAt,
        resetTime: storedResetTime,
      });

      if (scannedDateKey !== todayKey) {
        setCameraError(
          `QR Code kemarin (${scannedDateKey}) sudah hangus dan tidak berlaku! Karyawan wajib memindai barcode terbaru hari ini (${todayKey}).`
        );
        showToast(
          'QR Code Kemarin Tidak Berlaku',
          'Barcode kemarin otomatis tidak dapat digunakan lagi. Buka Kartu ID Digital hari ini.',
          'warning'
        );
        setTimeout(() => {
          isCooldownRef.current = false;
        }, 3000);
        return;
      }

      if (!effectiveCycle.token || scannedCycleToken !== effectiveCycle.token) {
        setCameraError(
          `Barcode sudah kedaluwarsa karena jadwal pergantian otomatis (${effectiveCycle.resetTime} WIB) atau pembaruan Admin! Silakan muat ulang Kartu ID Digital Karyawan.`
        );
        showToast(
          'Barcode Sudah Berganti',
          'Gunakan barcode terbaru pada Kartu ID Digital Karyawan.',
          'warning'
        );
        setTimeout(() => {
          isCooldownRef.current = false;
        }, 3000);
        return;
      }

      // Strictly match registered active user by NIK or ID (no fallback user)
      const normalizedScanned = parsedNik.replace(/\s+/g, '').toLowerCase();
      const matchedUser = users.find((u) => {
        const cleanUserNik = (u.nik || '').replace(/\s+/g, '').toLowerCase();
        const cleanUserId = (u.id || '').replace(/\s+/g, '').toLowerCase();
        return (
          (cleanUserNik && cleanUserNik === normalizedScanned) ||
          cleanUserId === normalizedScanned
        );
      });

      if (!matchedUser) {
        setCameraError(
          `Akun pegawai dengan identitas "${parsedNik}" tidak ditemukan atau sudah dinonaktifkan.`
        );
        showToast(
          'Akun Tidak Ditemukan',
          'QR Code tidak cocok dengan pegawai aktif mana pun.',
          'warning'
        );
        setTimeout(() => {
          isCooldownRef.current = false;
        }, 3000);
        return;
      }

      // Enforce single-day completion guard (cannot reuse after Clock In & Clock Out finished)
      const activeDateStr = todayDate || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const existingTodayAtt = attendances.find(
        (a) => a.userId === matchedUser.id && a.date === activeDateStr
      );
      if (existingTodayAtt && existingTodayAtt.clockIn && existingTodayAtt.clockOut) {
        setCameraError(
          `Barcode ${matchedUser.name} untuk hari ini sudah selesai dipakai (Absen Masuk & Pulang tercatat). Barcode baru akan aktif besok.`
        );
        showToast(
          'Barcode Sudah Dipakai Hari Ini',
          `${matchedUser.name} sudah melakukan Clock In & Clock Out hari ini.`,
          'warning'
        );
        setTimeout(() => {
          isCooldownRef.current = false;
        }, 3000);
        return;
      }

      setCameraError(null);

      const result = recordKioskAttendance({
        id: matchedUser.id,
        name: matchedUser.name,
        nik: matchedUser.nik,
        department: matchedUser.department,
        avatar: matchedUser.avatar,
      });

      if (result.action === 'alreadyCompleted') {
        setCameraError(
          `Barcode ${matchedUser.name} untuk hari ini sudah selesai dipakai (Masuk & Pulang tercatat).`
        );
      } else {
        playSuccessSound();
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
        });
      }

      // Cooldown 3.5s before reading next QR
      setTimeout(() => {
        isCooldownRef.current = false;
      }, 3500);
    } catch (err) {
      console.warn('Error processing QR code:', err);
      setTimeout(() => {
        isCooldownRef.current = false;
      }, 2000);
    }
  };

  // Start webcam scanner with multi-strategy fallbacks
  const startCamera = async (overrideCameraId?: string) => {
    setIsStartingCamera(true);
    setCameraError(null);
    try {
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode('kiosk-reader');
      } else if (scannerRef.current.isScanning) {
        try {
          await scannerRef.current.stop();
        } catch {
          // ignore
        }
      }

      // Query available camera hardware
      let cameras: Array<{ id: string; label: string }> = [];
      try {
        const devices = await Html5Qrcode.getCameras();
        if (devices && devices.length > 0) {
          cameras = devices;
          setAvailableCameras(devices);
        }
      } catch (camErr) {
        console.warn('Camera device enumeration:', camErr);
      }

      const qrConfig = {
        fps: 15,
        qrbox: { width: 260, height: 260 },
        disableFlip: false,
      };

      // Enhance active video track resolution, sharpness & continuous autofocus after stream starts
      const enhanceActiveCameraQuality = async () => {
        try {
          const videoElem = document.querySelector('#kiosk-reader video') as HTMLVideoElement | null;
          const stream = videoElem?.srcObject as MediaStream | null;
          const track = stream?.getVideoTracks?.()?.[0];
          if (!track) return;

          const caps = (typeof track.getCapabilities === 'function'
            ? track.getCapabilities()
            : {}) as MediaTrackCapabilities & {
            focusMode?: string[];
            exposureMode?: string[];
            whiteBalanceMode?: string[];
          };

          const advanced: Array<Record<string, unknown>> = [];
          if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
            advanced.push({ focusMode: 'continuous' });
          }
          if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) {
            advanced.push({ exposureMode: 'continuous' });
          }
          if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes('continuous')) {
            advanced.push({ whiteBalanceMode: 'continuous' });
          }

          try {
            await track.applyConstraints({
              width: { ideal: 1920, min: 1280 },
              height: { ideal: 1080, min: 720 },
              frameRate: { ideal: 30 },
              ...(advanced.length > 0 ? { advanced: advanced as MediaTrackConstraintSet[] } : {}),
            });
          } catch {
            try {
              await track.applyConstraints({
                width: { ideal: 1280 },
                height: { ideal: 720 },
                ...(advanced.length > 0 ? { advanced: advanced as MediaTrackConstraintSet[] } : {}),
              });
            } catch {
              // Keep hardware defaults if device rejects higher constraints
            }
          }
        } catch {
          // Safe fallback
        }
      };

      const qrSuccessCallback = (decodedText: string) => {
        triggerBarcodeDetectedState(2400);
        handleDecodedText(decodedText);
      };

      // Strategy 1: Specific camera requested by user
      if (overrideCameraId) {
        await scannerRef.current.start(overrideCameraId, qrConfig, qrSuccessCallback, () => {});
        await enhanceActiveCameraQuality();
        setIsScannerRunning(true);
        setIsStartingCamera(false);
        return;
      }

      // Strategy 2: If physical devices listed, pick rear/primary camera
      if (cameras.length > 0) {
        const backCamIndex = cameras.findIndex((d) => {
          const l = d.label.toLowerCase();
          return (
            l.includes('back') ||
            l.includes('rear') ||
            l.includes('belakang') ||
            l.includes('environment')
          );
        });
        const chosenIndex = backCamIndex !== -1 ? backCamIndex : 0;
        const chosenCamera = cameras[chosenIndex];

        try {
          await scannerRef.current.start(chosenCamera.id, qrConfig, qrSuccessCallback, () => {});
          await enhanceActiveCameraQuality();
          setCurrentCameraIndex(chosenIndex);
          setIsScannerRunning(true);
          setIsStartingCamera(false);
          return;
        } catch (deviceStartErr) {
          console.warn('Could not start enumerated camera device, trying facingMode constraints:', deviceStartErr);
        }
      }

      // Strategy 3: Try standard mobile environment (rear) camera
      try {
        await scannerRef.current.start(
          { facingMode: 'environment' },
          qrConfig,
          qrSuccessCallback,
          () => {}
        );
        await enhanceActiveCameraQuality();
        setIsScannerRunning(true);
        setIsStartingCamera(false);
        return;
      } catch (envErr) {
        console.warn('Environment facingMode unavailable, attempting standard front/webcam:', envErr);
      }

      // Strategy 4: Try standard front/user webcam (laptops, PCs, desktops)
      try {
        await scannerRef.current.start(
          { facingMode: 'user' },
          qrConfig,
          qrSuccessCallback,
          () => {}
        );
        await enhanceActiveCameraQuality();
        setIsScannerRunning(true);
        setIsStartingCamera(false);
        return;
      } catch (userErr) {
        console.warn('User facingMode failed, trying generic video constraint:', userErr);
      }

      // Strategy 5: Generic default video feed
      await scannerRef.current.start(
        true as any,
        qrConfig,
        qrSuccessCallback,
        () => {}
      );
      await enhanceActiveCameraQuality();
      setIsScannerRunning(true);
      setIsStartingCamera(false);
    } catch (err: any) {
      console.warn('Webcam start error:', err);
      const errMsg = String(err?.message || err).toLowerCase();
      if (
        errMsg.includes('notallowed') ||
        errMsg.includes('permission') ||
        errMsg.includes('denied')
      ) {
        setCameraError(
          'Izin kamera belum diberikan. Klik ikon gembok / kamera di sebelah kiri URL browser, ubah izin Kamera ke "Izinkan" (Allow), lalu klik tombol Aktifkan Kamera.'
        );
        setShowPermissionGuide(true);
      } else if (
        errMsg.includes('notfound') ||
        errMsg.includes('devicesnotfound') ||
        errMsg.includes('no camera')
      ) {
        setCameraError(
          'Perangkat kamera/webcam tidak terdeteksi pada sistem ini. Silakan sambungkan kamera perangkat Anda lalu klik "Aktifkan Kamera".'
        );
      } else {
        setCameraError(
          'Kamera belum dapat dinyalakan (sedang digunakan aplikasi lain atau butuh izin browser). Silakan klik "Aktifkan Kamera" lagi.'
        );
      }
      setIsScannerRunning(false);
    } finally {
      setIsStartingCamera(false);
    }
  };

  // Stop camera and explicitly release hardware video stream tracks
  const stopCamera = async () => {
    if (detectTimerRef.current) {
      window.clearTimeout(detectTimerRef.current);
      detectTimerRef.current = null;
    }
    setIsBarcodeDetected(false);

    try {
      if (scannerRef.current && scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
    } catch (err) {
      console.warn('Stop camera error:', err);
    }

    // Explicitly shut down hardware webcam tracks so camera indicator light turns off
    try {
      const videoElem = document.querySelector('#kiosk-reader video') as HTMLVideoElement | null;
      if (videoElem && videoElem.srcObject) {
        const stream = videoElem.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
        videoElem.srcObject = null;
      }
    } catch {
      // ignore
    }

    setIsScannerRunning(false);
  };

  // Switch between front/back or multiple cameras
  const handleSwitchCamera = async () => {
    if (availableCameras.length < 2) return;
    const nextIndex = (currentCameraIndex + 1) % availableCameras.length;
    setCurrentCameraIndex(nextIndex);
    const nextCam = availableCameras[nextIndex];
    await startCamera(nextCam.id);
  };

  useEffect(() => {
    // Make sure camera is cleanly terminated whenever component unmounts
    return () => {
      stopCamera();
    };
  }, []);

  // Only Admin can access Kiosk & view Today's Kiosk Activity feed
  const isAdminViewer = isAdminAuthenticated && isAdminRole;

  // Filter today's attendances recorded today (limit display to latest 3 entries)
  const activeTodayDate = todayDate || '2026-09-28';
  const todayScans = attendances.filter((a) => a.date === activeTodayDate);
  const recentThreeScans = todayScans.slice(0, 3);

  if (!hasAdminKioskAccess) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4 animate-in fade-in duration-200">
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl p-6 sm:p-8 max-w-sm w-full space-y-5 text-white">
          <div className="text-center space-y-2.5">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black tracking-tight">
              Kiosk Scanner Terkunci
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Karyawan tidak diperbolehkan mengakses Kiosk Scanner secara mandiri. Masuk dengan ID Admin dan Password Admin untuk membuka terminal ini.
            </p>
          </div>

          <form onSubmit={handleUnlockKiosk} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                ID Admin:
              </label>
              <div className="relative">
                <Shield className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={kioskAdminIdInput}
                  onChange={(e) => {
                    setKioskAdminIdInput(e.target.value);
                    if (kioskPinError) setKioskPinError('');
                  }}
                  placeholder="Masukkan ID Admin"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950 border border-slate-700 text-sm font-mono text-white placeholder:text-slate-600 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 font-bold"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Password:
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showKioskPassword ? 'text' : 'password'}
                  value={kioskPasswordInput}
                  onChange={(e) => {
                    setKioskPasswordInput(e.target.value);
                    if (kioskPinError) setKioskPinError('');
                  }}
                  placeholder="Masukkan Password Admin"
                  className="w-full pl-10 pr-11 py-3 rounded-2xl bg-slate-950 border border-slate-700 text-sm font-mono text-white placeholder:text-slate-600 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 font-bold"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowKioskPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 cursor-pointer"
                  aria-label="Toggle kiosk password visibility"
                >
                  {showKioskPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {kioskPinError && (
              <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-800 text-xs text-rose-300 flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{kioskPinError}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex-1 py-2.5 px-3 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </button>
              <button
                type="submit"
                disabled={isVerifyingKioskPin}
                className="flex-1 py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-lg shadow-amber-600/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{isVerifyingKioskPin ? 'Memeriksa...' : 'Buka Kiosk'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-200 pb-12">
      {/* Top Tablet Navigation Banner */}
      <div className="p-4 sm:p-6 rounded-3xl bg-slate-900 text-white shadow-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 min-w-0">
          <button
            onClick={async () => {
              await stopCamera();
              navigate('/');
            }}
            className="p-2.5 sm:px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0 border border-white/10 cursor-pointer"
            title="Kembali ke Beranda"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Kembali ke Beranda</span>
            <span className="sm:hidden">Beranda</span>
          </button>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-indigo-600/30 border border-indigo-400/20 text-indigo-300 flex items-center justify-center shrink-0">
            <QrCode className="w-6 h-6 sm:w-7 sm:h-7 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs sm:text-sm font-black text-white">
                Kiosk Terminal Scanner SIPRES
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Lobby Terminal #01
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
              <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{hqOffice.name} • Pintu Masuk Karyawan</span>
            </p>
          </div>
        </div>

        {/* Digital Clock Display */}
        <div className="flex items-center justify-between sm:justify-end gap-4 bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/10 shrink-0">
          <div className="sm:text-right">
            <div className="text-xl sm:text-2xl font-black font-mono tracking-wider tabular-nums text-white">
              {currentTime || '08:00:00'}{' '}
              <span className="text-xs font-sans font-bold text-indigo-300">WIB</span>
            </div>
            <p className="text-[11px] text-slate-300">{currentDate}</p>
          </div>
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
        </div>
      </div>

      {/* Main Kiosk Content (Enlarged Scanner + Scanner-Only Zoom Mode + 3-Item Feed Below) */}
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Scanner Card (Switches seamlessly to full-viewport Zoom Mode without unmounting #kiosk-reader) */}
        <div
          className={
            isScannerZoomed
              ? 'fixed inset-0 z-50 bg-slate-950 p-4 sm:p-6 flex flex-col gap-4 overflow-hidden'
              : 'p-5 sm:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-5'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <h2
                className={`text-base sm:text-lg font-black flex items-center gap-2 ${
                  isScannerZoomed ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                <Camera className="w-5 h-5 text-indigo-500" />
                <span>
                  {isScannerZoomed
                    ? 'Mode Zoom — Pemindai QR Kiosk'
                    : 'Arahkan QR Code Karyawan ke Kamera'}
                </span>
              </h2>
              {!isScannerZoomed && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tunjukkan QR Code dari Kartu ID Digital di Layanan Mandiri Karyawan
                </p>
              )}
            </div>

            {/* Camera Actions Bar */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsMirrorOn((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  isMirrorOn
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                    : isScannerZoomed
                    ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
                title="Klik untuk mengubah mode mirror kamera (Mirror : On / Mirror : Off)"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                <span>{isMirrorOn ? 'Mirror : On' : 'Mirror : Off'}</span>
              </button>

              {availableCameras.length > 1 && isScannerRunning && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  className={`px-2.5 py-1.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isScannerZoomed
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                  title="Ganti kamera (Depan/Belakang)"
                >
                  <SwitchCamera className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="hidden sm:inline">Ganti Kamera</span>
                </button>
              )}

              {isScannerRunning ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-rose-500" />
                  <span>Matikan Kamera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startCamera()}
                  disabled={isStartingCamera}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                >
                  {isStartingCamera ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menghubungkan...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Aktifkan Kamera</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsScannerZoomed((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  isScannerZoomed
                    ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-400'
                    : 'bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                }`}
                title={isScannerZoomed ? 'Keluar dari Mode Zoom Scanner' : 'Perbesar layar khusus untuk scanner'}
              >
                {isScannerZoomed ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Tutup Zoom</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Zoom Scanner</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Enlarged Viewfinder Camera Box */}
          <div
            className={`relative overflow-hidden rounded-2xl bg-slate-950 flex items-center justify-center border-2 border-slate-800 ${
              isScannerZoomed
                ? 'flex-1 w-full max-w-6xl mx-auto min-h-0'
                : 'aspect-16/10 sm:aspect-video w-full min-h-[340px] sm:min-h-[440px]'
            }`}
          >
            {/* Toggleable camera mirror transform, HD sharpness & full-cover video */}
            <style>{`
              #kiosk-reader video, #kiosk-reader canvas {
                transform: ${isMirrorOn ? 'scaleX(1)' : 'scaleX(-1)'} !important;
                -webkit-transform: ${isMirrorOn ? 'scaleX(1)' : 'scaleX(-1)'} !important;
                object-fit: cover !important;
                width: 100% !important;
                height: 100% !important;
                filter: contrast(1.06) brightness(1.03) saturate(1.05) !important;
                image-rendering: auto !important;
              }
            `}</style>

            {/* HTML5 QR Container */}
            <div
              id="kiosk-reader"
              className="w-full h-full overflow-hidden"
            />

            {/* Status Badge when Active */}
            {isScannerRunning && (
              <div
                className={`absolute top-3 left-3 z-10 flex items-center gap-1.5 text-white px-2.5 py-1 rounded-full text-[11px] font-bold shadow-md backdrop-blur-xs transition-colors ${
                  isBarcodeDetected ? 'bg-cyan-600/95' : 'bg-emerald-500/90'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                <span>
                  {isBarcodeDetected ? 'Barcode Terdeteksi — Memindai...' : 'Kamera HD Aktif & Memindai'}
                </span>
              </div>
            )}

            {/* Viewfinder Overlay Lines (Visible when scanning) */}
            {isScannerRunning && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                <div
                  className={`border-2 rounded-2xl relative overflow-hidden transition-colors duration-200 ${
                    isBarcodeDetected
                      ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.45)]'
                      : 'border-indigo-400/80'
                  } ${
                    isScannerZoomed ? 'w-72 h-72 sm:w-80 sm:h-80' : 'w-60 h-60 sm:w-72 sm:h-72'
                  }`}
                >
                  <span
                    className={`absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 rounded-tl-md transition-colors ${
                      isBarcodeDetected ? 'border-emerald-400' : 'border-indigo-500'
                    }`}
                  />
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 rounded-tr-md transition-colors ${
                      isBarcodeDetected ? 'border-emerald-400' : 'border-indigo-500'
                    }`}
                  />
                  <span
                    className={`absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 rounded-bl-md transition-colors ${
                      isBarcodeDetected ? 'border-emerald-400' : 'border-indigo-500'
                    }`}
                  />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 rounded-br-md transition-colors ${
                      isBarcodeDetected ? 'border-emerald-400' : 'border-indigo-500'
                    }`}
                  />

                  {/* Laser line: animates smoothly up & down when barcode is detected */}
                  {isBarcodeDetected ? (
                    <div className="animate-kiosk-scanline absolute left-2 right-2 -translate-y-1/2">
                      <div className="h-1 rounded-full bg-gradient-to-r from-emerald-300 via-cyan-300 to-emerald-300 shadow-[0_0_16px_4px_rgba(52,211,153,0.85)]" />
                    </div>
                  ) : (
                    <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-indigo-400/80 to-transparent absolute top-1/2 -translate-y-1/2" />
                  )}
                </div>
                <p className="text-[11px] text-indigo-100 font-semibold mt-3 px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-xs">
                  {isBarcodeDetected
                    ? 'QR Code Terdeteksi — Sedang Memverifikasi...'
                    : 'Posisikan QR ID Card di dalam bingkai'}
                </p>
              </div>
            )}

            {/* Big Centered Turn On Button Overlay when camera is NOT running */}
            {!isScannerRunning && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-xs">
                <div className="w-16 h-16 rounded-3xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center mb-3 ring-8 ring-indigo-500/10 animate-pulse">
                  <Camera className="w-8 h-8" />
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white mb-1">
                  Kamera Sedang Tidak Aktif
                </h3>
                <p className="text-xs text-slate-300 max-w-xs mb-4 leading-relaxed">
                  Nyalakan kamera perangkat untuk memindai QR Code dari Kartu ID Digital karyawan secara instan.
                </p>
                <div className="flex flex-col sm:flex-row items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    disabled={isStartingCamera}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    {isStartingCamera ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Menghubungkan Kamera...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-white" />
                        <span>Nyalakan Kamera Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Camera Error / QR Validation Notice */}
          {cameraError && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 space-y-3 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in shrink-0">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <p className="font-bold text-xs text-amber-900 dark:text-amber-200">
                    {cameraError.toLowerCase().includes('kamera') ? 'Kendala Akses Kamera' : 'Verifikasi Barcode Kiosk'}
                  </p>
                  <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                    {cameraError}
                  </p>
                </div>
                {cameraError.toLowerCase().includes('kamera') && (
                  <button
                    type="button"
                    onClick={() => setShowPermissionGuide(!showPermissionGuide)}
                    className="px-2.5 py-1 rounded-lg bg-amber-200/60 dark:bg-amber-900/60 hover:bg-amber-300/60 text-amber-900 dark:text-amber-200 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{showPermissionGuide ? 'Tutup Panduan' : 'Lihat Cara Izinkan'}</span>
                  </button>
                )}
              </div>

              {/* Collapsible Step-by-Step Guide */}
              {showPermissionGuide && (
                <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-amber-200/70 dark:border-amber-800/60 space-y-2 text-[11px] text-slate-700 dark:text-slate-300">
                  <p className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
                    <Lock className="w-3.5 h-3.5 text-indigo-500" />
                    Cara Menghidupkan &amp; Mengizinkan Kamera di Browser:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 pl-1 text-[11px] leading-relaxed">
                    <li>
                      Lihat <strong>ikon gembok / kamera</strong> di bilah alamat browser (sebelah kiri link website / URL).
                    </li>
                    <li>
                      Klik ikon tersebut, temukan menu <strong>&ldquo;Kamera&rdquo;</strong> (Camera), lalu ubah menjadi <strong>&ldquo;Izinkan&rdquo; (Allow)</strong>.
                    </li>
                    <li>
                      Jika muncul jendela pop-up &ldquo;Ingin menggunakan kamera Anda&rdquo;, klik tombol <strong>Izinkan</strong>.
                    </li>
                    <li>
                      Setelah izin diberikan, klik tombol <strong>&ldquo;Nyalakan Kamera Sekarang&rdquo;</strong> di atas atau muat ulang halaman.
                    </li>
                  </ol>
                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startCamera()}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Coba Nyalakan Lagi</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Today's Kiosk Scans Log Feed BELOW Scanner (Max 3 Entries, Admin Only) */}
        {isAdminViewer && !isScannerZoomed && (
          <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Aktivitas Kiosk Hari Ini ({recentThreeScans.length})</span>
              </h3>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-800/60">
                3 Aktivitas Terbaru
              </span>
            </div>

            {recentThreeScans.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {recentThreeScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar
                        src={scan.userAvatar}
                        alt={scan.userName}
                        className="w-9 h-9 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {scan.userName}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {scan.userDepartment}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {scan.clockIn} WIB
                      </p>
                      <span className="text-[9px] uppercase tracking-wider font-semibold text-slate-400">
                        {scan.clockOut ? `Out: ${scan.clockOut}` : 'Di Kantor'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-6 text-xs text-slate-400">
                Belum ada catatan presensi kiosk hari ini.
              </p>
            )}

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
              <span>Terminal: Lobby Sentral Cyber 2</span>
              <button
                onClick={async () => {
                  await stopCamera();
                  setActiveView('dashboard');
                  navigate('/admin');
                }}
                className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
              >
                Lihat di Admin Dashboard &rarr;
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
