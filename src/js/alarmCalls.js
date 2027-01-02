/* SkillEarn — Full-Screen Alarm Calling Notification System (Max 10 Slots) */
import {
  safeReadJson,
  safeWriteJson,
  localTodayKey,
  localTimeHHMM,
  localTimeHHMMSS,
  localMinuteKey
} from './storage.js';
import { notificationMessages } from './notificationMessages.js';
import { dispatchAlarmNotification, isAppInForeground } from './notificationsGate.js';

export const ALARM_MASTER_KEY = 'skillearn_alarm_master_enabled';
export const ALARM_SLOTS_KEY = 'skillearn_alarm_slots';
export const MAX_ALARM_SLOTS = 10;

const SNOOZE_MS = 5 * 60 * 1000;
const AUTO_RING_CAP_MS = 75000;

let audioCtx = null;
let audioLoopTimer = null;
let vibrateTimer = null;
let clockTimer = null;
let autoCapTimer = null;
let alignTimeout = null;
let minuteInterval = null;
let gestureBound = false;
let lifecycleBound = false;

let activeAlarmSlot = null;
let activeAlarmIsTest = false;
let lastTriggeredMinuteKey = '';
let getContextFn = null;
let onSlotsChangedFn = null;

/* ---------- Safe Store ---------- */
export function getAlarmMasterEnabled() {
  return Boolean(safeReadJson(ALARM_MASTER_KEY, false, (v) => typeof v === 'boolean'));
}

export function setAlarmMasterEnabled(enabled) {
  const next = Boolean(enabled);
  safeWriteJson(ALARM_MASTER_KEY, next);
  if (!next) {
    silenceAndHideModal();
  }
  if (typeof onSlotsChangedFn === 'function') onSlotsChangedFn();
  return next;
}

function normalizeSlot(slot, idx = 0) {
  if (!slot || typeof slot !== 'object') return null;
  const time = /^\d{2}:\d{2}$/.test(String(slot.time || '')) ? String(slot.time) : '07:00';
  return {
    id: typeof slot.id === 'string' && slot.id.trim() ? slot.id.trim() : `alarm_${Date.now()}_${idx}`,
    time,
    label: String(slot.label || 'Lecture Call').trim().slice(0, 60) || 'Lecture Call',
    enabled: slot.enabled !== false,
    lastTriggeredDate: typeof slot.lastTriggeredDate === 'string' ? slot.lastTriggeredDate : null,
    snoozedUntil: Number.isFinite(Number(slot.snoozedUntil)) && Number(slot.snoozedUntil) > 0
      ? Number(slot.snoozedUntil)
      : null
  };
}

export function getAlarmSlots() {
  const raw = safeReadJson(ALARM_SLOTS_KEY, [], (arr) => Array.isArray(arr));
  return raw.slice(0, MAX_ALARM_SLOTS).map((s, i) => normalizeSlot(s, i)).filter(Boolean);
}

export function saveAlarmSlots(slots) {
  const clean = (Array.isArray(slots) ? slots : [])
    .slice(0, MAX_ALARM_SLOTS)
    .map((s, i) => normalizeSlot(s, i))
    .filter(Boolean);
  safeWriteJson(ALARM_SLOTS_KEY, clean);
  if (typeof onSlotsChangedFn === 'function') onSlotsChangedFn();
  return clean;
}

export function addAlarmSlot({ time, label }) {
  const slots = getAlarmSlots();
  if (slots.length >= MAX_ALARM_SLOTS) {
    return { ok: false, error: `Maximum ${MAX_ALARM_SLOTS}/${MAX_ALARM_SLOTS} alarms limit reached.` };
  }
  if (!/^\d{2}:\d{2}$/.test(String(time || ''))) {
    return { ok: false, error: 'Please select a valid HH:MM time.' };
  }
  const slot = normalizeSlot({
    id: `alarm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    time,
    label: (label || 'Morning Lecture Call').trim() || 'Morning Lecture Call',
    enabled: true,
    lastTriggeredDate: null,
    snoozedUntil: null
  });
  slots.push(slot);
  saveAlarmSlots(slots);
  return { ok: true, slot, slots };
}

export function updateAlarmSlot(id, patch = {}) {
  const slots = getAlarmSlots();
  const target = slots.find((s) => s.id === id);
  if (!target) return false;
  if (typeof patch.enabled === 'boolean') target.enabled = patch.enabled;
  if (typeof patch.time === 'string' && /^\d{2}:\d{2}$/.test(patch.time)) {
    target.time = patch.time;
    target.lastTriggeredDate = null;
    target.snoozedUntil = null;
  }
  if (typeof patch.label === 'string') target.label = patch.label.trim().slice(0, 60) || 'Lecture Call';
  if ('lastTriggeredDate' in patch) target.lastTriggeredDate = patch.lastTriggeredDate;
  if ('snoozedUntil' in patch) target.snoozedUntil = patch.snoozedUntil;
  saveAlarmSlots(slots);
  return true;
}

export function deleteAlarmSlot(id) {
  const next = getAlarmSlots().filter((s) => s.id !== id);
  saveAlarmSlots(next);
  if (activeAlarmSlot?.id === id) silenceAndHideModal();
  return next;
}

/* ---------- Web Audio Synthesizer ---------- */
function ensureAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

export function unlockAudio() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().then(() => {
      updateUnmuteHint();
    }).catch(() => {});
  } else {
    updateUnmuteHint();
  }
}

function playDualToneBurst() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    updateUnmuteHint();
    return;
  }
  updateUnmuteHint();
  const now = ctx.currentTime;
  [
    { f1: 784, f2: 1046.5, start: 0, dur: 0.28 },
    { f1: 880, f2: 1174.66, start: 0.34, dur: 0.28 },
    { f1: 784, f2: 1046.5, start: 0.68, dur: 0.34 }
  ].forEach(({ f1, f2, start, dur }) => {
    [f1, f2].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.03);
    });
  });
}

function startAlarmAudioAndVibration() {
  stopAlarmAudioAndVibration();
  unlockAudio();
  playDualToneBurst();
  audioLoopTimer = setInterval(playDualToneBurst, 1600);

  if (typeof navigator.vibrate === 'function') {
    const canVibrate = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
    if (canVibrate()) {
      try { navigator.vibrate([600, 300, 600, 300]); } catch {}
    }
    vibrateTimer = setInterval(() => {
      if (canVibrate()) {
        try { navigator.vibrate([600, 300, 600, 300]); } catch {}
      }
    }, 2000);
  }
}

function stopAlarmAudioAndVibration() {
  if (audioLoopTimer) { clearInterval(audioLoopTimer); audioLoopTimer = null; }
  if (vibrateTimer) { clearInterval(vibrateTimer); vibrateTimer = null; }
  if (autoCapTimer) { clearTimeout(autoCapTimer); autoCapTimer = null; }
  if (typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(0); } catch {}
  }
}

function updateUnmuteHint() {
  const hint = document.getElementById('alarmUnmuteHint');
  if (!hint) return;
  const suspended = !audioCtx || audioCtx.state === 'suspended';
  hint.classList.toggle('hidden', !suspended || !activeAlarmSlot);
}

/* ---------- Full-Screen Modal Control ---------- */
function getModalEl() {
  return document.getElementById('fullScreenAlarmModal');
}

export function silenceAndHideModal() {
  stopAlarmAudioAndVibration();
  if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  const modal = getModalEl();
  if (modal) {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
    modal.classList.remove('is-silenced');
  }
  activeAlarmSlot = null;
  activeAlarmIsTest = false;
}

export function triggerFullScreenAlarm(slot, { isTest = false, slotIndex = -1 } = {}) {
  if (!slot) return;
  const modal = getModalEl();
  if (!modal) return;

  activeAlarmSlot = slot;
  activeAlarmIsTest = isTest;

  const ctx = typeof getContextFn === 'function' ? getContextFn() : {};
  const subtitle = notificationMessages.pick('dailyGoal', {
    streak: ctx.streak || 0,
    pendingTodos: ctx.pendingTodos || 0,
    goalTime: ctx.dailyGoalTime || slot.time || '18:00',
    label: slot.label || 'Lecture Call'
  });

  const badgeEl = document.getElementById('alarmSlotBadge');
  if (badgeEl) {
    if (isTest) badgeEl.textContent = 'Test Alarm';
    else {
      const idx = slotIndex >= 0 ? slotIndex + 1 : 1;
      badgeEl.textContent = `Alarm ${idx} / ${MAX_ALARM_SLOTS}`;
    }
  }
  const labelEl = document.getElementById('alarmCallLabel');
  if (labelEl) labelEl.textContent = slot.label || 'Study Call';
  const subEl = document.getElementById('alarmCallSubtitle');
  if (subEl) subEl.textContent = subtitle;
  const statusEl = document.getElementById('alarmCallStatus');
  if (statusEl) statusEl.textContent = isTest ? 'PREVIEW RINGING...' : 'RINGING...';

  const clockEl = document.getElementById('alarmLiveClock');
  const updateClock = () => { if (clockEl) clockEl.textContent = localTimeHHMMSS(); };
  updateClock();
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = setInterval(updateClock, 1000);

  modal.classList.remove('hidden', 'is-silenced');
  modal.setAttribute('aria-hidden', 'false');

  startAlarmAudioAndVibration();
  updateUnmuteHint();

  // Battery & thermal safeguard: hard 75-second auto-ring cap
  autoCapTimer = setTimeout(() => {
    stopAlarmAudioAndVibration();
    modal.classList.add('is-silenced');
    if (statusEl) statusEl.textContent = 'Missed / Auto-Silenced (75s safeguard)';
    const hint = document.getElementById('alarmUnmuteHint');
    if (hint) hint.classList.add('hidden');
  }, AUTO_RING_CAP_MS);
}

export function triggerTestAlarm() {
  unlockAudio();
  triggerFullScreenAlarm({
    id: 'test_alarm',
    time: localTimeHHMM(),
    label: 'Morning Lecture Call (Test)'
  }, { isTest: true });
}

export function dismissActiveAlarm() {
  const slot = activeAlarmSlot;
  const isTest = activeAlarmIsTest;
  silenceAndHideModal();
  if (!isTest && slot?.id) {
    updateAlarmSlot(slot.id, { lastTriggeredDate: localTodayKey(), snoozedUntil: null });
  }
}

export function snoozeActiveAlarm() {
  const slot = activeAlarmSlot;
  const isTest = activeAlarmIsTest;
  silenceAndHideModal();
  if (!isTest && slot?.id) {
    updateAlarmSlot(slot.id, { snoozedUntil: Date.now() + SNOOZE_MS });
  }
}

/* ---------- Timezone/DST-Safe Minute Scheduler ---------- */
function checkDueAlarms() {
  if (!getAlarmMasterEnabled()) return;
  if (activeAlarmSlot) return;

  const now = new Date();
  const today = localTodayKey(now);
  const hhmm = localTimeHHMM(now);
  const minuteKey = localMinuteKey(now);
  const nowMs = now.getTime();
  const slots = getAlarmSlots();

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (!slot.enabled) continue;

    // Snooze trigger takes priority (survives reload)
    const snoozeDue = slot.snoozedUntil && nowMs >= slot.snoozedUntil;
    const regularDue = slot.time === hhmm && slot.lastTriggeredDate !== today && lastTriggeredMinuteKey !== minuteKey;

    if (snoozeDue || regularDue) {
      lastTriggeredMinuteKey = minuteKey;
      if (snoozeDue) {
        updateAlarmSlot(slot.id, { snoozedUntil: null });
      } else {
        updateAlarmSlot(slot.id, { lastTriggeredDate: today });
      }

      const ctx = typeof getContextFn === 'function' ? getContextFn() : {};
      const subtitle = notificationMessages.pick('dailyGoal', {
        streak: ctx.streak || 0,
        pendingTodos: ctx.pendingTodos || 0,
        goalTime: ctx.dailyGoalTime || slot.time,
        label: slot.label
      });

      if (isAppInForeground()) {
        triggerFullScreenAlarm(slot, { slotIndex: i });
      } else {
        // Also prep modal in case user brings tab forward, AND bridge via gated SW notification
        triggerFullScreenAlarm(slot, { slotIndex: i });
        dispatchAlarmNotification(slot, subtitle);
      }
      break;
    }
  }
}

function handleDeepLinkAlarmParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    const alarmId = params.get('alarm');
    if (!alarmId) return;
    // Strip ?alarm=... cleanly so page reloads don't re-trigger
    params.delete('alarm');
    const cleanQuery = params.toString();
    const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);

    if (!getAlarmMasterEnabled()) return;
    const slots = getAlarmSlots();
    const idx = slots.findIndex((s) => s.id === alarmId);
    if (idx >= 0) {
      triggerFullScreenAlarm(slots[idx], { slotIndex: idx });
    }
  } catch {}
}

function bindAlarmDomEvents() {
  const modal = getModalEl();
  if (!modal) return;
  modal.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    unlockAudio();
  });
  document.getElementById('alarmDismissBtn')?.addEventListener('click', dismissActiveAlarm);
  document.getElementById('alarmSnoozeBtn')?.addEventListener('click', snoozeActiveAlarm);
}

function handleGestureUnlock() {
  unlockAudio();
}

function handleWakeRecheck() {
  if (document.visibilityState === 'visible') {
    checkDueAlarms();
  }
}

export function initAlarmCalls({ getContext = null, onSlotsChanged = null } = {}) {
  getContextFn = getContext;
  onSlotsChangedFn = onSlotsChanged;

  destroyAlarmCalls();
  bindAlarmDomEvents();

  if (!gestureBound) {
    gestureBound = true;
    ['pointerdown', 'keydown', 'click'].forEach((evt) => {
      document.addEventListener(evt, handleGestureUnlock, { passive: true });
    });
  }

  if (!lifecycleBound) {
    lifecycleBound = true;
    document.addEventListener('visibilitychange', handleWakeRecheck);
    window.addEventListener('online', checkDueAlarms);
  }

  // Align single interval precisely to the next local minute boundary
  const now = new Date();
  const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 250;
  alignTimeout = setTimeout(() => {
    checkDueAlarms();
    minuteInterval = setInterval(checkDueAlarms, 60000);
  }, msToNextMinute);

  // Also check any persisted snoozed alarm or ?alarm=<id> deep-link
  handleDeepLinkAlarmParam();
  if ('launchQueue' in window && typeof window.launchQueue.setConsumer === 'function') {
    try {
      window.launchQueue.setConsumer((launchParams) => {
        if (launchParams?.targetURL) handleDeepLinkAlarmParam();
      });
    } catch {}
  }
  const hasDueSnooze = getAlarmSlots().some((s) => s.enabled && s.snoozedUntil && Date.now() >= s.snoozedUntil);
  if (hasDueSnooze) checkDueAlarms();
}

export function destroyAlarmCalls() {
  if (alignTimeout) { clearTimeout(alignTimeout); alignTimeout = null; }
  if (minuteInterval) { clearInterval(minuteInterval); minuteInterval = null; }
  stopAlarmAudioAndVibration();
  if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
}
