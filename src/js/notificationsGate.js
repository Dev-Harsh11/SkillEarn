/* SkillEarn — Strict YouTube / PW Notification Gate & Scheduler */
import { safeReadJson, safeWriteJson, localTodayKey, parseMinutesHHMM } from './storage.js';
import { notificationMessages } from './notificationMessages.js';
import { getServiceWorkerReg } from './pwaUpdate.js';

export const NOTIF_LOG_KEY = 'skillearn_notif_log';

const VALID_VIEWS = new Set(['home', 'skills', 'mistakes', 'timer', 'portfolio', 'settings', 'help']);

let intervalId = null;
let getContextFn = null;

function isValidLog(obj) {
  return Boolean(obj && typeof obj === 'object' && !Array.isArray(obj));
}

export function isAppInForeground() {
  const visible = document.visibilityState === 'visible';
  const focused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  return visible && focused;
}

/**
 * Single strict gate function:
 * Returns true ONLY when in-app toggle is ON AND OS Notification permission is granted.
 */
export function canSendSystemNotification() {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;
  const ctx = typeof getContextFn === 'function' ? getContextFn() : {};
  return Boolean(ctx?.notificationsEnabled);
}

function wasSentToday(slotKey) {
  const log = safeReadJson(NOTIF_LOG_KEY, {}, isValidLog);
  return Boolean(log[localTodayKey()]?.[slotKey]);
}

function markSentToday(slotKey) {
  const log = safeReadJson(NOTIF_LOG_KEY, {}, isValidLog);
  const today = localTodayKey();
  const pruned = { [today]: { ...(log[today] || {}), [slotKey]: Date.now() } };
  safeWriteJson(NOTIF_LOG_KEY, pruned);
}

/**
 * Central gated notification dispatcher — ALL system/SW notifications route through here.
 */
export async function dispatchSystemNotification({
  title,
  body,
  tag = 'sklearn-alert',
  route = 'home',
  url = '',
  renotify = false,
  requireInteraction = false
}) {
  if (!canSendSystemNotification()) return false;
  // Never fire OS/system popups while the user is actively using the app in foreground
  if (isAppInForeground()) return false;

  const safeRoute = VALID_VIEWS.has(route) ? route : 'home';
  const targetUrl = url || `./index.html#${encodeURIComponent(safeRoute)}`;
  const opts = {
    body,
    icon: './assets/logo-192.png',
    badge: './assets/logo-192.png',
    tag,
    renotify,
    requireInteraction,
    data: { route: safeRoute, url: targetUrl }
  };

  try {
    const reg = getServiceWorkerReg() || (await navigator.serviceWorker?.getRegistration?.());
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, opts);
      return true;
    }
    const n = new Notification(title, opts);
    n.onclick = () => {
      try { window.focus(); } catch {}
      const ctx = typeof getContextFn === 'function' ? getContextFn() : {};
      if (typeof ctx?.onNavigate === 'function') ctx.onNavigate(safeRoute, targetUrl);
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Bridge used by Alarm Calls when app is backgrounded/hidden.
 */
export async function dispatchAlarmNotification(slot, subtitle) {
  return dispatchSystemNotification({
    title: `SkillEarn Alarm · ${slot.label || 'Study Call'}`,
    body: subtitle || 'Lecture call alarm baj raha hai! Tap karke open kare.',
    tag: `sklearn-alarm-${slot.id}`,
    route: 'home',
    url: `./?alarm=${encodeURIComponent(slot.id)}`,
    renotify: true,
    requireInteraction: true
  });
}

/**
 * Scheduled rules (gated + backgrounded only + deduplicated per local day + NO auto-flush on open).
 */
export function runNotificationCheck() {
  if (!canSendSystemNotification()) return;
  if (isAppInForeground()) return;

  const ctx = typeof getContextFn === 'function' ? getContextFn() : {};
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const msgCtx = {
    streak: ctx.streak || 0,
    pendingTodos: ctx.pendingTodos || 0,
    goalTime: ctx.dailyGoalTime || '18:00',
    label: ctx.activeSkillName || 'Lecture'
  };

  // 1. dailyGoal: At/after selected daily goal time, up to 4x/day (spaced 2h apart before 7 PM)
  if (!ctx.todayGoalCompleted) {
    const startMin = parseMinutesHHMM(ctx.dailyGoalTime || '18:00', 18 * 60);
    const slots = [0, 120, 240, 360].map((offset) => startMin + offset).filter((m) => m < 19 * 60 + 1);
    for (let i = 0; i < slots.length; i++) {
      if (nowMin >= slots[i] && nowMin < slots[i] + 15) {
        const key = `dailyGoal_${i}`;
        if (!wasSentToday(key)) {
          markSentToday(key);
          dispatchSystemNotification({
            title: 'SkillEarn · Daily Goal Reminder',
            body: notificationMessages.pick('dailyGoal', msgCtx),
            tag: key,
            route: 'home'
          });
        }
        break;
      }
    }
  }

  // 2. streak7pm: At/after 19:00 if todayGoalCompleted === false
  if (nowMin >= 19 * 60 && !ctx.todayGoalCompleted) {
    if (!wasSentToday('streak7pm')) {
      markSentToday('streak7pm');
      dispatchSystemNotification({
        title: 'SkillEarn · Streak Warning',
        body: `⚠️ ${notificationMessages.pick('streak7pm', msgCtx)}`,
        tag: 'streak7pm',
        route: 'skills'
      });
    }
  }

  // 3. todo8pm: At/after 20:00 if any unchecked todo exists
  if (nowMin >= 20 * 60 && ctx.hasUncheckedTodos) {
    if (!wasSentToday('todo8pm')) {
      markSentToday('todo8pm');
      dispatchSystemNotification({
        title: 'SkillEarn · Pending To-Do Alert',
        body: notificationMessages.pick('todo8pm', msgCtx),
        tag: 'todo8pm',
        route: 'home'
      });
    }
  }

  // 4. sundayMistakes: On Sundays at/after 10:00
  if (now.getDay() === 0 && nowMin >= 10 * 60) {
    if (!wasSentToday('sundayMistakes')) {
      markSentToday('sundayMistakes');
      dispatchSystemNotification({
        title: 'SkillEarn · Sunday Mistake Revision',
        body: notificationMessages.pick('sundayMistakes', msgCtx),
        tag: 'sundayMistakes',
        route: 'mistakes'
      });
    }
  }
}

export function initNotificationGate(contextGetter) {
  getContextFn = contextGetter;
  destroyNotificationGate();
  // Never auto-flush missed notifications immediately when opening the app!
  if (!canSendSystemNotification()) return;
  intervalId = setInterval(runNotificationCheck, 30000);
}

export function destroyNotificationGate() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
