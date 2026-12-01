export const DEFAULT_BARCODE_RESET_TIME = '05:30';

export function normalizeResetTime(hhmm?: string): string {
  if (!hhmm || typeof hhmm !== 'string') return DEFAULT_BARCODE_RESET_TIME;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return DEFAULT_BARCODE_RESET_TIME;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return DEFAULT_BARCODE_RESET_TIME;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseResetTimeMinutes(hhmm?: string): number {
  const clean = normalizeResetTime(hhmm);
  const [hStr, mStr] = clean.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

export function getLocalDateKey(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

export function resolveEffectiveBarcodeCycle(params: {
  now?: Date;
  storedToken?: string;
  storedUpdatedAt?: string;
  resetTime?: string;
}): { token: string; updatedAt: string; resetTime: string; didAutoRotate: boolean } {
  const now = params.now || new Date();
  const cleanReset = normalizeResetTime(params.resetTime);
  const resetCode = cleanReset.replace(':', '');
  const resetMins = parseResetTimeMinutes(cleanReset);
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const todayKey = getLocalDateKey(now);

  const storedToken = (params.storedToken || '').trim();
  const storedUpdatedAt = (params.storedUpdatedAt || '').trim();
  const tokenMatch = storedToken.match(/^CYC-(\d{8})-(.+)$/);
  const tokenDateKey = tokenMatch?.[1] || '';
  const tokenSuffix = tokenMatch?.[2] || '';

  const autoTokenToday = `CYC-${todayKey}-AUTO-${resetCode}`;
  const autoUpdatedToday = `Otomatis Hari Ini, ${cleanReset} WIB`;
  const preTokenToday = `CYC-${todayKey}-PRE-${resetCode}`;
  const preUpdatedToday = `Menunggu Jadwal Rotasi ${cleanReset} WIB`;

  // Past or at today's scheduled rotation time (default 05:30 WIB)
  if (nowMins >= resetMins) {
    if (tokenDateKey !== todayKey) {
      return {
        token: autoTokenToday,
        updatedAt: autoUpdatedToday,
        resetTime: cleanReset,
        didAutoRotate: true,
      };
    }

    // If previous token today was pre-reset (PRE- or manual HHMMSS earlier than resetMins), rotate now
    if (tokenSuffix.startsWith('PRE-')) {
      return {
        token: autoTokenToday,
        updatedAt: autoUpdatedToday,
        resetTime: cleanReset,
        didAutoRotate: true,
      };
    }

    if (tokenSuffix.startsWith('AUTO-') && tokenSuffix !== `AUTO-${resetCode}`) {
      return {
        token: autoTokenToday,
        updatedAt: autoUpdatedToday,
        resetTime: cleanReset,
        didAutoRotate: true,
      };
    }

    const manualTimeMatch = tokenSuffix.match(/^(\d{2})(\d{2})(\d{2})$/);
    if (manualTimeMatch) {
      const manualMins = Number(manualTimeMatch[1]) * 60 + Number(manualTimeMatch[2]);
      if (manualMins < resetMins) {
        return {
          token: autoTokenToday,
          updatedAt: autoUpdatedToday,
          resetTime: cleanReset,
          didAutoRotate: true,
        };
      }
    }

    return {
      token: storedToken || autoTokenToday,
      updatedAt: storedUpdatedAt || autoUpdatedToday,
      resetTime: cleanReset,
      didAutoRotate: false,
    };
  }

  // Before today's scheduled rotation time (e.g. 00:00 - 05:29): invalidate yesterday's token immediately
  if (tokenDateKey !== todayKey) {
    return {
      token: preTokenToday,
      updatedAt: preUpdatedToday,
      resetTime: cleanReset,
      didAutoRotate: true,
    };
  }

  if (tokenSuffix.startsWith('PRE-') && tokenSuffix !== `PRE-${resetCode}`) {
    return {
      token: preTokenToday,
      updatedAt: preUpdatedToday,
      resetTime: cleanReset,
      didAutoRotate: true,
    };
  }

  return {
    token: storedToken || preTokenToday,
    updatedAt: storedUpdatedAt || preUpdatedToday,
    resetTime: cleanReset,
    didAutoRotate: false,
  };
}
