/* SkillEarn — Personalized Psychological Hinglish Message Bank + Anti-Repeat Rotation + Gemini Refresh */
import { safeReadJson, safeWriteJson } from './storage.js';

export const MESSAGE_BANK_KEY = 'skillearn_message_bank_v1';
export const RECENT_IDS_KEY = 'skillearn_recent_message_ids_v1';
export const MESSAGE_CATEGORIES = ['dailyGoal', 'streak7pm', 'todo8pm', 'sundayMistakes'];

const MAX_RECENT_PER_CATEGORY = 4;

/**
 * Seeded punchy Hinglish psychological messages spanning:
 * - Loss Aversion
 * - Micro-Step (5-minute start rule)
 * - Identity & Future Self (Polytechnic electrical branch / creator discipline)
 * - Direct Reality Check
 */
export const DEFAULT_MESSAGE_BANK = {
  dailyGoal: [
    { id: 'dg_1', text: 'Bas 5 minute lecture khol lo — momentum khud ban jayega. Aaj ka target {goalTime} se pehle lock karo.' },
    { id: 'dg_2', text: 'Kal pe chhodoge toh kal double load padega. Aaj ka daily goal abhi nipatao.' },
    { id: 'dg_3', text: 'Future Himanshu (skillful engineer & creator) aaj ke is ek focused session ka wait kar raha hai.' },
    { id: 'dg_4', text: 'Scroll karne se skill nahi badhti. {label} shuru karo — sirf ek chhota step.' },
    { id: 'dg_5', text: '{streak}d ki mehnat mat tootne do. Lecture start karo, daily goal khatam karo.' },
    { id: 'dg_6', text: 'Seedha sach: agar aaj nahi padha, toh kal bhi wahi bahaana hoga. Abhi open karo.' },
    { id: 'dg_7', text: 'Ek lecture + short notes = real progress. Apna {goalTime} target time miss mat karo.' }
  ],
  streak7pm: [
    { id: 'st_1', text: 'aapne aaj ka lecture complete nahi kiya hai jaldi se apna target pura karke streak bachaye.' },
    { id: 'st_2', text: '{streak}d ki streak line pe hai! Raat hone se pehle ek lecture finish karke safe karo.' },
    { id: 'st_3', text: 'Sirf 5 min start karo, par aaj zero mat hone do. Streak bachane ka last window chal raha hai.' },
    { id: 'st_4', text: 'Zero day = reset button. Ek focused lecture dekho aur apni {streak}d consistency zinda rakho.' },
    { id: 'st_5', text: 'Top learners tired hone par bhi chhota step lete hain. Aaj ka target abhi close karo.' },
    { id: 'st_6', text: 'Din khatam hone wala hai — phone scroll band karo aur ek lecture mark done karo.' },
    { id: 'st_7', text: 'Kal afsos karne se accha hai abhi 15 minute dekar streak save kar lo.' }
  ],
  todo8pm: [
    { id: 'td_1', text: 'aapne ye kaam khatam nahi kiya hai and be disciplined and consistent towards your target.' },
    { id: 'td_2', text: '{pendingTodos} task abhi bhi pending hain! Chhota sa task abhi tick karke list clean karo.' },
    { id: 'td_3', text: 'Pending list kal ki tension badhati hai. {pendingTodos} item mein se kam se kam ek abhi niptao.' },
    { id: 'td_4', text: 'Discipline wahi hai jab mann na ho tab bhi to-do finish ho. Ek task uthao aur done karo.' },
    { id: 'td_5', text: 'Sirf 5 minute dekar ek pending kaam khatam karo — sone se pehle guilt-free neend milegi.' },
    { id: 'td_6', text: 'Real builder apni checklist khud close karta hai. {pendingTodos} task pending — move now.' },
    { id: 'td_7', text: 'Aaj ka adhoora kaam kal ke focus ko khaa jata hai. Quick check-off session shuru karo.' }
  ],
  sundayMistakes: [
    { id: 'sm_1', text: 'aapne apne mistake apne mistaken question ko check out karke aur aage na ho isliye revision kar le.' },
    { id: 'sm_2', text: 'Same galti dobara karna optional hai. Sunday ko 10 min Mistake Bank revise kar lo.' },
    { id: 'sm_3', text: 'Engineers apni failures debug karte hain. Apne mistaken questions abhi clear karo.' },
    { id: 'sm_4', text: 'Ek Sunday revision = hafte bhar ki padhai double strong. Chalo Mistake Bank kholte hain.' },
    { id: 'sm_5', text: 'Bas 3 purani galtiyan review karo — momentum khud mil jayega.' },
    { id: 'sm_6', text: 'Jo galti aaj revise nahi hui, wahi exam aur real project mein wapas aayegi. Clear it today.' },
    { id: 'sm_7', text: 'Weekly upgrade check: Mistake Bank clean karo aur Monday stronger start karo.' }
  ]
};

function isValidBank(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return MESSAGE_CATEGORIES.every((cat) =>
    Array.isArray(obj[cat]) &&
    obj[cat].length > 0 &&
    obj[cat].every((item) => item && typeof item.id === 'string' && typeof item.text === 'string' && item.text.trim().length > 0)
  );
}

function isValidRecent(obj) {
  return Boolean(obj && typeof obj === 'object' && !Array.isArray(obj));
}

export function loadMessageBank() {
  return safeReadJson(MESSAGE_BANK_KEY, DEFAULT_MESSAGE_BANK, isValidBank);
}

export function saveMessageBank(bank) {
  if (!isValidBank(bank)) return false;
  return safeWriteJson(MESSAGE_BANK_KEY, bank);
}

export function resetMessageBank() {
  return safeWriteJson(MESSAGE_BANK_KEY, DEFAULT_MESSAGE_BANK);
}

function loadRecentMap() {
  return safeReadJson(RECENT_IDS_KEY, {}, isValidRecent);
}

function saveRecentMap(map) {
  return safeWriteJson(RECENT_IDS_KEY, map);
}

/**
 * Safely interpolate tokens like {streak}, {pendingTodos}, {goalTime}, {label}.
 */
export function interpolateMessage(template = '', context = {}) {
  const safe = {
    streak: Number.isFinite(Number(context.streak)) ? String(context.streak) : '0',
    pendingTodos: Number.isFinite(Number(context.pendingTodos)) ? String(context.pendingTodos) : '0',
    goalTime: context.goalTime ? String(context.goalTime) : '18:00',
    label: context.label ? String(context.label) : 'Lecture'
  };
  return String(template).replace(/\{(streak|pendingTodos|goalTime|label)\}/g, (_, key) => safe[key]);
}

/**
 * Pick a non-repeating message from the specified category using a ring buffer.
 */
export function pick(category = 'dailyGoal', context = {}) {
  const bank = loadMessageBank();
  const safeCategory = MESSAGE_CATEGORIES.includes(category) ? category : 'dailyGoal';
  const items = Array.isArray(bank[safeCategory]) && bank[safeCategory].length
    ? bank[safeCategory]
    : DEFAULT_MESSAGE_BANK[safeCategory];

  const recentMap = loadRecentMap();
  const recent = Array.isArray(recentMap[safeCategory]) ? recentMap[safeCategory] : [];
  let candidates = items.filter((it) => !recent.includes(it.id));
  if (!candidates.length) candidates = items;

  const chosen = candidates[Math.floor(Math.random() * candidates.length)] || items[0];
  const updatedRecent = [...recent.filter((id) => id !== chosen.id), chosen.id].slice(-Math.min(MAX_RECENT_PER_CATEGORY, Math.max(1, items.length - 1)));
  recentMap[safeCategory] = updatedRecent;
  saveRecentMap(recentMap);

  return interpolateMessage(chosen.text, context);
}

/**
 * Validate & normalize a raw AI JSON bank payload.
 */
export function validateAiBankPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const normalized = {};
  for (const cat of MESSAGE_CATEGORIES) {
    const arr = raw[cat];
    if (!Array.isArray(arr) || arr.length < 3) return null;
    const cleaned = arr
      .map((entry, idx) => {
        const text = typeof entry === 'string' ? entry.trim() : (typeof entry?.text === 'string' ? entry.text.trim() : '');
        if (!text || text.length > 220) return null;
        const id = (typeof entry?.id === 'string' && entry.id.trim()) ? entry.id.trim().slice(0, 40) : `ai_${cat}_${Date.now()}_${idx}`;
        return { id, text };
      })
      .filter(Boolean);
    if (cleaned.length < 3) return null;
    normalized[cat] = cleaned;
  }
  return normalized;
}

/**
 * Optional batched Gemini API refresh (online only; never hardcodes secrets).
 * Accepts caller's `callGeminiFn` and context. Preserves existing bank on any failure.
 */
export async function refreshAiMessages({ callGeminiFn, context = {}, hasApiKey = false }) {
  if (!navigator.onLine) {
    return { ok: false, reason: 'offline', message: 'Offline — keeping your saved Hinglish message bank.' };
  }
  if (!hasApiKey || typeof callGeminiFn !== 'function') {
    return { ok: false, reason: 'no_key', message: 'Add a Gemini API key in Settings first to refresh AI messages.' };
  }

  const prompt = [
    'Generate a JSON object with exactly 4 keys: "dailyGoal", "streak7pm", "todo8pm", "sundayMistakes".',
    'Each key maps to an array of 6 to 7 short, punchy Hinglish motivational/reminder lines (max 1-2 lines each, no emojis except optional warning on streak7pm).',
    'Cover psychology angles: loss aversion, 5-minute micro-step, identity/future self (Polytechnic Electrical student & mobile creator building discipline), and direct reality checks.',
    `Optional tokens allowed: {streak}, {pendingTodos}, {goalTime}, {label}.`,
    `Current context: streak=${context.streak || 0} days, pendingTodos=${context.pendingTodos || 0}, goalTime=${context.goalTime || '18:00'}.`,
    'Return ONLY valid JSON matching schema: {"dailyGoal":["..."],"streak7pm":["..."],"todo8pm":["..."],"sundayMistakes":["..."]}'
  ].join('\n');

  try {
    const rawText = await callGeminiFn(prompt, null, null, 'application/json');
    const cleanedJson = String(rawText).replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleanedJson);
    const validated = validateAiBankPayload(parsed);
    if (!validated) {
      return { ok: false, reason: 'invalid_schema', message: 'AI response did not match schema — kept existing messages.' };
    }
    saveMessageBank(validated);
    saveRecentMap({});
    const total = MESSAGE_CATEGORIES.reduce((acc, c) => acc + validated[c].length, 0);
    return { ok: true, count: total, message: `Refreshed ${total} personalized Hinglish messages!` };
  } catch (err) {
    return { ok: false, reason: 'error', message: `AI refresh skipped: ${err?.message || 'Unknown error'} — existing bank kept.` };
  }
}

export const notificationMessages = {
  pick,
  loadMessageBank,
  saveMessageBank,
  resetMessageBank,
  refreshAiMessages,
  interpolateMessage,
  DEFAULT_MESSAGE_BANK,
  MESSAGE_CATEGORIES
};
