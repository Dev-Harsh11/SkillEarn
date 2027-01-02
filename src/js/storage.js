/* SkillEarn — Safe localStorage & local-timezone helpers */

/**
 * Safely read & parse JSON from localStorage with schema validation / fallback.
 */
export function safeReadJson(key, fallback, validator = null) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === '') return cloneFallback(fallback);
    const parsed = JSON.parse(raw);
    if (typeof validator === 'function' && !validator(parsed)) {
      return cloneFallback(fallback);
    }
    return parsed;
  } catch {
    return cloneFallback(fallback);
  }
}

/**
 * Safely serialize & write JSON to localStorage. Returns boolean success.
 */
export function safeWriteJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely read a raw string from localStorage.
 */
export function safeReadString(key, fallback = '') {
  try {
    const val = window.localStorage.getItem(key);
    return typeof val === 'string' ? val : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Safely write a raw string to localStorage.
 */
export function safeWriteString(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely remove a key from localStorage.
 */
export function safeRemoveKey(key) {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function cloneFallback(val) {
  if (typeof structuredClone === 'function') {
    try { return structuredClone(val); } catch {}
  }
  try { return JSON.parse(JSON.stringify(val)); } catch { return val; }
}

/**
 * Local calendar date key "YYYY-MM-DD" (never uses UTC toISOString()).
 */
export function localTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Local 24-hour clock string "HH:MM".
 */
export function localTimeHHMM(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/**
 * Local clock string with seconds "HH:MM:SS".
 */
export function localTimeHHMMSS(date = new Date()) {
  return `${localTimeHHMM(date)}:${String(date.getSeconds()).padStart(2, '0')}`;
}

/**
 * Unique local minute key "YYYY-MM-DDTHH:MM" (safe across DST/tab switches).
 */
export function localMinuteKey(date = new Date()) {
  return `${localTodayKey(date)}T${localTimeHHMM(date)}`;
}

/**
 * Convert "HH:MM" into minutes since local midnight.
 */
export function parseMinutesHHMM(hhmm = '18:00', fallbackMin = 18 * 60) {
  const match = String(hhmm).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallbackMin;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return fallbackMin;
  return h * 60 + m;
}

/**
 * Format seconds into MM:SS or H:MM:SS.
 */
export function formatTimestamp(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
