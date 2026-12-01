import { User } from '../types/attendance';
import { normalizeNikValue } from '../context/AttendanceContext';

export const EMPLOYEE_NIK_HISTORY_KEY = 'sipres_employee_nik_history';
export const NIK_HISTORY_UPDATED_EVENT = 'sipres_nik_history_updated';

export interface NikHistoryEntry {
  nik: string;
  name: string;
  lastUsedAt: string;
}

function readRawHistory(): NikHistoryEntry[] {
  try {
    const raw = localStorage.getItem(EMPLOYEE_NIK_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is NikHistoryEntry =>
        Boolean(item && typeof item.nik === 'string' && item.nik.trim())
    );
  } catch {
    return [];
  }
}

function writeRawHistory(entries: NikHistoryEntry[]) {
  try {
    localStorage.setItem(EMPLOYEE_NIK_HISTORY_KEY, JSON.stringify(entries));
  } catch {}
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('sipres_realtime_sync');
      ch.postMessage({ type: 'sipres-sync', key: EMPLOYEE_NIK_HISTORY_KEY, ts: Date.now() });
      ch.close();
    }
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent(NIK_HISTORY_UPDATED_EVENT));
  } catch {}
}

export function loadNikHistory(users: User[] = []): NikHistoryEntry[] {
  let entries = readRawHistory();

  // Seed automatically from active/previous employee session NIK if not in history yet
  try {
    const sessionNik =
      localStorage.getItem('sipres_employee_nik') ||
      sessionStorage.getItem('sipres_employee_nik') ||
      '';
    const cleanSessionNik = sessionNik.trim();
    if (
      cleanSessionNik &&
      !entries.some((e) => normalizeNikValue(e.nik) === normalizeNikValue(cleanSessionNik))
    ) {
      const matched = users.find(
        (u) => u.role === 'employee' && normalizeNikValue(u.nik) === normalizeNikValue(cleanSessionNik)
      );
      if (matched || /^\d{4,}$/.test(cleanSessionNik)) {
        entries = [
          {
            nik: cleanSessionNik,
            name: matched?.name || 'Pegawai',
            lastUsedAt: new Date().toISOString(),
          },
          ...entries,
        ].slice(0, 6);
        try {
          localStorage.setItem(EMPLOYEE_NIK_HISTORY_KEY, JSON.stringify(entries));
        } catch {}
      }
    }
  } catch {}

  if (users.length === 0) return entries;

  return entries.map((item) => {
    const activeUser = users.find(
      (u) => u.role === 'employee' && normalizeNikValue(u.nik) === normalizeNikValue(item.nik)
    );
    return activeUser ? { ...item, name: activeUser.name } : item;
  });
}

export function saveNikToHistory(
  nikValue: string,
  nameValue?: string,
  users: User[] = []
): NikHistoryEntry[] {
  const cleanNik = nikValue.trim();
  if (!cleanNik) return loadNikHistory(users);

  const matchedUser = users.find(
    (u) => normalizeNikValue(u.nik) === normalizeNikValue(cleanNik)
  );
  const displayName = (nameValue || matchedUser?.name || 'Pegawai').trim() || 'Pegawai';
  const prev = readRawHistory();
  const next = [
    { nik: cleanNik, name: displayName, lastUsedAt: new Date().toISOString() },
    ...prev.filter((item) => normalizeNikValue(item.nik) !== normalizeNikValue(cleanNik)),
  ].slice(0, 6);

  writeRawHistory(next);
  return next;
}

export function removeNikFromHistory(nikValue: string): NikHistoryEntry[] {
  const prev = readRawHistory();
  const next = prev.filter(
    (item) => normalizeNikValue(item.nik) !== normalizeNikValue(nikValue)
  );
  writeRawHistory(next);
  return next;
}
