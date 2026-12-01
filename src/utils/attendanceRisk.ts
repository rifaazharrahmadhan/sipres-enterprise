import { AttendanceRecord } from '../types/attendance';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface AttendanceRiskInfo {
  level: RiskLevel;
  label: string;
  badgeBg: string;
  borderLeftClass: string;
  reason: string;
}

export function isAttendanceFlagged(att?: AttendanceRecord | null): boolean {
  if (!att) return false;
  const vb = (att.verifiedBy || '').toLowerCase();
  return (
    att.isVerified === false &&
    Boolean(
      vb.includes('tolak') ||
      vb.includes('anomali') ||
      vb.includes('flag') ||
      vb.includes('peringatan') ||
      vb.includes('dicek ulang') ||
      vb.includes('perlu konfirmasi')
    )
  );
}

/**
 * Extract the clean custom note inside "Reviewer Name (note)" if present
 */
export function extractVerificationNote(verifiedBy?: string): string {
  if (!verifiedBy) return '';
  const match = verifiedBy.match(/\(([^)]+)\)\s*$/);
  return match ? match[1].trim() : verifiedBy.trim();
}

/**
 * Build simple, clear Indonesian guidance for the Employee Portal when their attendance is flagged.
 */
export function getSimpleFlagMessage(att: AttendanceRecord): {
  summary: string;
  actionHint: string;
  reviewerLabel: string;
} {
  const rawNote = extractVerificationNote(att.verifiedBy);
  const reviewerName = att.verifiedBy
    ? att.verifiedBy.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Admin / HRD'
    : 'Admin / HRD';

  const isLegacyGeneric =
    !rawNote ||
    rawNote.toLowerCase().includes('ditandai anomali') ||
    rawNote.toLowerCase().includes('di-flag') ||
    rawNote.toLowerCase().includes('peringatan: absensi perlu dicek ulang');

  let summary = rawNote;
  if (isLegacyGeneric) {
    if (!att.clockInIsInRadius && att.workMode !== 'WFH' && att.workMode !== 'WFA') {
      summary = `Lokasi absen Anda tercatat di luar area kantor (jarak ${att.clockInDistanceMtr ?? 0} meter dari kantor).`;
    } else if (att.status === 'terlambat') {
      summary = `Jam masuk Anda tercatat terlambat ${att.lateMinutes} menit dan perlu dicek ulang.`;
    } else {
      summary = 'Catatan absen Anda sedang ditandai untuk dicek ulang oleh Admin/HRD.';
    }
  }

  return {
    summary,
    actionHint:
      'Mohon segera hubungi Admin/HRD untuk konfirmasi, atau kirim surat izin/keterangan melalui tombol di bawah jika ada kendala.',
    reviewerLabel: reviewerName,
  };
}

export function evaluateAttendanceRisk(att: AttendanceRecord): AttendanceRiskInfo {
  const isFlagged = isAttendanceFlagged(att);

  // 1. Sudah disetujui / sah oleh Admin atau HRD
  if (att.isVerified === true) {
    const isOutOfRadiusApproved = !att.clockInIsInRadius && att.workMode !== 'WFH' && att.workMode !== 'WFA';
    const isLateApproved = att.status === 'terlambat';

    let reason = 'Sudah benar (Di area kantor & tepat waktu)';
    if (isOutOfRadiusApproved) {
      reason = `Disetujui Admin/HRD (Absen di luar kantor, ${att.clockInDistanceMtr ?? 0}m)`;
    } else if (isLateApproved) {
      reason = `Disetujui Admin/HRD (Terlambat ${att.lateMinutes} menit dimaklumi)`;
    } else if (att.workMode === 'WFH' || att.workMode === 'WFA') {
      reason = `Disetujui Admin/HRD (Izin ${att.workMode})`;
    }

    return {
      level: 'low',
      label: 'Aman / Sah',
      badgeBg:
        'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      borderLeftClass: 'border-l-4 border-l-emerald-500',
      reason,
    };
  }

  // 2. Diberi tanda peringatan oleh Admin / HRD
  if (isFlagged) {
    const cleanNote = extractVerificationNote(att.verifiedBy);
    const simpleNote =
      cleanNote &&
      !cleanNote.toLowerCase().includes('ditandai anomali') &&
      !cleanNote.toLowerCase().includes('di-flag')
        ? cleanNote
        : 'Ada peringatan — Absen perlu dicek ulang';

    return {
      level: 'high',
      label: 'Peringatan',
      badgeBg:
        'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      borderLeftClass: 'border-l-4 border-l-rose-500',
      reason: simpleNote,
    };
  }

  // 3. Belum dicek & di luar area kantor
  const isOutOfRadius = !att.clockInIsInRadius && att.workMode !== 'WFH' && att.workMode !== 'WFA';
  if (isOutOfRadius) {
    return {
      level: 'high',
      label: 'Di Luar Kantor',
      badgeBg:
        'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      borderLeftClass: 'border-l-4 border-l-rose-500',
      reason: `Lokasi absen di luar area kantor (+${att.clockInDistanceMtr ?? 0}m)`,
    };
  }

  // 4. Belum dicek & terlambat / WFH / WFA
  if (att.status === 'terlambat' || att.workMode === 'WFH' || att.workMode === 'WFA') {
    return {
      level: 'medium',
      label: 'Perlu Dicek',
      badgeBg:
        'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      borderLeftClass: 'border-l-4 border-l-amber-500',
      reason:
        att.status === 'terlambat'
          ? `Masuk terlambat +${att.lateMinutes} menit (${att.notes || 'Perlu dicek'})`
          : `Izin kerja ${att.workMode} — menunggu dicek`,
    };
  }

  // 5. Menunggu dicek
  return {
    level: 'medium',
    label: 'Menunggu Dicek',
    badgeBg:
      'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    borderLeftClass: 'border-l-4 border-l-amber-500',
    reason: 'Menunggu dicek Admin/HRD',
  };
}
