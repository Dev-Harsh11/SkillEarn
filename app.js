/* SkillEarn PWA — Offline-first IndexedDB + BYOK Gemini Client */
(() => {
  'use strict';

  const DB_NAME = 'SkillEarnDB';
  const DB_VERSION = 2;

  const LS_KEYS = {
    THEME: 'skillearn_theme',
    SETTINGS: 'skillearn_settings',
    GEMINI_KEY: 'skillearn_gemini_api_key',
    GAMIFICATION: 'skillearn_gamification',
    RESUME: 'skillearn_last_resume',
    SUPPORT_CHAT: 'skillearn_skillup_tech_chat',
    VIDEO_PROGRESS: 'skillearn_video_progress',
    TODOS: 'skillearn_todos',
    NOTIF_LOG: 'skillearn_notif_log'
  };

  const DEFAULT_SETTINGS = {
    geminiModel: 'gemini-2.5-flash',
    dailyGoalXp: 200,
    dailyGoalTime: '18:00',
    notificationsEnabled: false,
    timerPreset: '25/5',
    streakFreeze: true,
    lowDataMode: false,
    autoplayNext: false,
    soundChime: true
  };

  const DEFAULT_GAMIFICATION = {
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    lastLectureCompleteDate: null,
    dailyXp: 0,
    dailyXpDate: todayKey(),
    freezeUsedWeek: null,
    completedVideos: 0,
    completedDpps: 0,
    completedSessions: 0,
    reviewedMistakes: 0
  };

  const NOTIF_MESSAGES = {
    dailyGoal: 'aapka lecture dekhne ka time ho gaya hai jaldi se selected daily goal complete karke aaj ka target pura kare.',
    streakWarning: '⚠️ aapne aaj ka lecture complete nahi kiya hai jaldi se apna target pura karke streak bachaye.',
    todoAlert: 'aapne ye kaam khatam nahi kiya hai and be disciplined and consistent towards your target.',
    sundayMistake: 'aapne apne mistake apne mistaken question ko check out karke aur aage na ho isliye revision kar le.'
  };

  const TIMER_PRESETS = {
    '15/3': { focus: 15, short: 3, long: 10 },
    '25/5': { focus: 25, short: 5, long: 15 },
    '45/15': { focus: 45, short: 15, long: 25 },
    '50/10': { focus: 50, short: 10, long: 20 }
  };

  const OLD_DEMO_VIDEO_IDS = new Set(['aqz-KE-bpKQ', 'ysz5S6PUM-U', 'jNQXAC9IVRw']);

  const STARTER_PRESETS = [
    {
      name: 'Mobile Video Editing',
      playlistUrl: '',
      videos: [
        '1,VN Video Editor Tutorial 1 (Shadab Alam),https://www.youtube.com/watch?v=vBhhWMEGy58&pp=ygUcc2hhZGFiIGFsYW0gdm4gdmlkZW8gZWRpdGluZw%3D%3D,,',
        '2,VN Mobile Editing Tutorial 2,https://www.youtube.com/watch?v=qQdcYdFM17k&pp=ygURdm4gbW9iaWxlIGVkaXRpbmc%3D,,',
        '3,VN Mobile Editing Tutorial 3,https://www.youtube.com/watch?v=EB7I0ADlBsg&pp=ygURdm4gbW9iaWxlIGVkaXRpbmc%3D,,'
      ]
    },
    {
      name: 'Graphic Design & Thumbnails',
      playlistUrl: '',
      videos: [
        '1,Canva + Gemini Graphic Design & Thumbnails (Mobile),https://www.youtube.com/watch?v=mD4apr7XPKg&pp=ygU0Q2FudmEgKyBnZW1pbmkgR3JhcGhpYyBEZXNpZ24gJiBUaHVtYm5haWxzIGluIG1vYmlsZQ%3D%3D,,',
        '2,Canva + Gemini Graphic Design & Thumbnails (Overview),https://www.youtube.com/watch?v=QUAA0JD-upg&pp=ygUqQ2FudmEgKyBnZW1pbmkgR3JhcGhpYyBEZXNpZ24gJiBUaHVtYm5haWxz,,'
      ]
    },
    {
      name: 'AI Workflows & Prompting',
      playlistUrl: '',
      videos: [
        '1,AI Workflows & Prompting in Mobile (Resource 1),https://www.youtube.com/watch?v=YhRfgYH_AoU&pp=ygUiQUkgV29ya2Zsb3dzICYgUHJvbXB0aW5nIGluIG1vYmlsZQ%3D%3D,,',
        '2,AI Workflows & Prompting in Mobile (Resource 2),https://www.youtube.com/watch?v=OJUWY9RdzI4&pp=ygUiQUkgV29ya2Zsb3dzICYgUHJvbXB0aW5nIGluIG1vYmlsZQ%3D%3D,,'
      ]
    },
    {
      name: 'YouTube Growth Strategy',
      playlistUrl: '',
      videos: [
        '1,YouTube Growth Strategy (Resource 1),https://www.youtube.com/watch?v=IrALTVrlTUM&pp=ygUXWW91VHViZSBHcm93dGggU3RyYXRlZ3k%3D,,',
        '2,YouTube Growth Strategy (Resource 2),https://www.youtube.com/watch?v=K9JkxAohK_c&pp=ygUXWW91VHViZSBHcm93dGggU3RyYXRlZ3k%3D,,'
      ]
    },
    {
      name: 'Spoken & Technical English',
      playlistUrl: 'https://www.youtube.com/playlist?list=PLhrnHPBcOqMlCnD1WcVR94ZF80K23rI8-',
      videos: [
        '[Spoken English Playlist](https://www.youtube.com/playlist?list=PLhrnHPBcOqMlCnD1WcVR94ZF80K23rI8-)',
        '[English Grammar Playlist](https://www.youtube.com/playlist?list=PLXElOPlscbYE)'
      ]
    }
  ];

  const SR_INTERVALS_DAYS = [1, 3, 7, 14];

  const ICONS = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.4l-1.9-5.8L4 10.7l6.1-1.9z"/><path d="M19 3v4M21 5h-4"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.5-4.5 2.5-6 0 2 1.5 2.5 2.5 2 0-2.5-.5-4.5 0-7z"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  };

  const state = {
    db: null,
    view: 'home',
    previousView: 'home',
    skills: [],
    mistakes: [],
    notesCount: 0,
    settings: loadJson(LS_KEYS.SETTINGS, DEFAULT_SETTINGS),
    gamification: loadJson(LS_KEYS.GAMIFICATION, DEFAULT_GAMIFICATION),
    resume: loadJson(LS_KEYS.RESUME, null),
    supportChat: (() => {
      try {
        const parsed = JSON.parse(localStorage.getItem(LS_KEYS.SUPPORT_CHAT) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })(),
    supportLoading: false,
    todos: (() => {
      try {
        const parsed = JSON.parse(localStorage.getItem(LS_KEYS.TODOS) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })(),
    skillsFilter: { query: '', status: 'all', sort: 'newest' },
    mistakeFilter: 'due',
    mistakeRevealed: new Set(),
    showAddMistakeForm: false,
    portfolioFilterSkillId: 'all',
    portfolioIncludeNotes: true,
    player: {
      skillId: null,
      videoIndex: 0,
      tab: 'notes',
      useNoCookie: false,
      embedFailed: false,
      transcript: '',
      showTranscript: false,
      notes: '',
      previousNotes: '',
      chat: [],
      chatLoading: false,
      aiLoading: '',
      dpp: null,
      dppAnswers: {},
      dppSubmitted: false,
      retryWrongOnly: false,
      lessonQuery: '',
      lessonFilter: 'all',
      showAppendBox: false,
      resumedFromSec: 0
    },
    playerMountKey: null,
    lastProgressSaveAt: 0,
    ytPlayer: null,
    ytApiPromise: null,
    ytPollId: null,
    swReg: null,
    swUpdateWaiting: null,
    swRefreshing: false,
    notifIntervalId: null,
    timer: {
      mode: 'focus',
      totalSec: 25 * 60,
      remainingSec: 25 * 60,
      running: false,
      intervalId: null
    },
    pendingGeminiAction: null,
    confirmResolver: null,
    notesSaveTimer: null
  };

  /* ---------- Utilities ---------- */
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addDaysKey(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function weekKey() {
    const d = new Date();
    const oneJan = new Date(d.getFullYear(), 0, 1);
    const days = Math.floor((d - oneJan) / 86400000);
    return `${d.getFullYear()}-W${Math.ceil((days + oneJan.getDay() + 1) / 7)}`;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  function saveJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<span>${escapeHtml(message)}</span><div class="toast-progress"></div>`;
    const remove = () => {
      if (el.dataset.leaving) return;
      el.dataset.leaving = '1';
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 220);
    };
    el.addEventListener('click', remove);
    container.appendChild(el);
    setTimeout(remove, 3600);
  }

  function escapeHtml(str = '') {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function renderMiniMarkdown(text = '') {
    let html = escapeHtml(text);
    // Code blocks
    html = html.replace(/```[\w-]*\n?([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);
    // Inline code
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    // Bold & Italic
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    // Safe https links
    html = html.replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    // Bullet lists & paragraphs
    const lines = html.split(/\r?\n/);
    const out = [];
    let inList = false;
    for (const raw of lines) {
      const m = raw.match(/^\s*[-*•]\s+(.+)$/);
      if (m) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${m[1]}</li>`);
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        if (raw.trim()) out.push(`<p>${raw}</p>`);
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  }

  function downloadText(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function copyToClipboard(text, msg = 'Copied to clipboard.') {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => toast(msg, 'success'))
        .catch(() => fallbackCopy(text, msg));
    } else {
      fallbackCopy(text, msg);
    }
  }

  function fallbackCopy(text, msg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      toast(msg, 'success');
    } catch {
      toast('Clipboard blocked; please copy manually.', 'warning');
    }
    ta.remove();
  }

  function spawnXpBurst(label, anchorEl = null) {
    const layer = document.getElementById('fxLayer');
    if (!layer) return;
    const rect = anchorEl?.getBoundingClientRect?.();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top : Math.min(200, window.innerHeight * 0.3);
    const el = document.createElement('div');
    el.className = 'xp-burst-el';
    el.textContent = label;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function spawnConfetti(anchorEl = null) {
    const layer = document.getElementById('fxLayer');
    if (!layer) return;
    const rect = anchorEl?.getBoundingClientRect?.();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.32;
    const colors = ['#5A4BDA', '#7C3AED', '#10B981', '#F59E0B', '#EC4899', '#38BDF8'];
    for (let i = 0; i < 18; i++) {
      const dot = document.createElement('div');
      dot.className = 'confetti-dot';
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.3;
      const dist = 55 + Math.random() * 85;
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      dot.style.setProperty('--ty', `${Math.sin(angle) * dist - 20}px`);
      dot.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
      layer.appendChild(dot);
      setTimeout(() => dot.remove(), 900);
    }
  }

  function playChime() {
    if (!state.settings.soundChime) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.6);
      });
    } catch { /* audio blocked */ }
  }

  function confirmAction(title, message, okLabel = 'Confirm') {
    return new Promise((resolve) => {
      state.confirmResolver = resolve;
      document.getElementById('confirmModalTitle').textContent = title;
      document.getElementById('confirmModalMessage').textContent = message;
      document.getElementById('okConfirmBtn').textContent = okLabel;
      document.getElementById('confirmModal').classList.remove('hidden');
    });
  }

  function resolveConfirm(val) {
    document.getElementById('confirmModal').classList.add('hidden');
    const fn = state.confirmResolver;
    state.confirmResolver = null;
    if (fn) fn(val);
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  /* ---------- IndexedDB ---------- */
  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('skills')) db.createObjectStore('skills', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'videoKey' });
        if (!db.objectStoreNames.contains('transcripts')) db.createObjectStore('transcripts', { keyPath: 'videoKey' });
        if (!db.objectStoreNames.contains('mistakes')) {
          const mStore = db.createObjectStore('mistakes', { keyPath: 'id' });
          mStore.createIndex('dueDate', 'dueDate', { unique: false });
        }
        if (!db.objectStoreNames.contains('submissions')) db.createObjectStore('submissions', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('chats')) db.createObjectStore('chats', { keyPath: 'videoKey' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    });
  }

  function idbGet(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = state.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(storeName, value) {
    return new Promise((resolve, reject) => {
      const tx = state.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(value);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbDelete(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = state.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = state.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function idbClear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = state.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async function refreshAllStores() {
    const [skills, mistakes, notes] = await Promise.all([
      idbGetAll('skills'),
      idbGetAll('mistakes'),
      idbGetAll('notes')
    ]);
    state.skills = skills.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    state.mistakes = mistakes.sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
    state.notesCount = notes.filter((n) => (n.text || '').trim().length > 0).length;
    updateNavBadges();
  }

  function countDueMistakes() {
    const today = todayKey();
    return state.mistakes.filter((m) => !m.mastered && (!m.dueDate || m.dueDate <= today)).length;
  }

  function updateNavBadges() {
    const skillsBadge = document.getElementById('navSkillsCount');
    if (skillsBadge) {
      skillsBadge.textContent = String(state.skills.length);
      skillsBadge.classList.toggle('hidden', state.skills.length === 0);
    }
    const due = countDueMistakes();
    const mistakesBadge = document.getElementById('navMistakesDue');
    if (mistakesBadge) {
      mistakesBadge.textContent = String(due);
      mistakesBadge.classList.toggle('hidden', due === 0);
    }
  }

  /* ---------- YouTube & CSV Parsers ---------- */
  function parsePlaylistId(rawUrl = '') {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    try {
      const url = new URL(trimmed);
      return url.searchParams.get('list') || null;
    } catch {
      const m = trimmed.match(/[?&]list=([A-Za-z0-9_-]+)/);
      return m ? m[1] : null;
    }
  }

  function parseVideoId(rawInput = '') {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;
    if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const patterns = [
      /(?:youtube\.com\/watch\?.*v=)([A-Za-z0-9_-]{11})/,
      /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/
    ];
    for (const re of patterns) {
      const m = trimmed.match(re);
      if (m) return m[1];
    }
    return null;
  }

  function splitCsvRow(line = '') {
    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else current += ch;
    }
    cols.push(current.trim());
    return cols;
  }

  function parseVideoEntry(rawLine = '') {
    const line = rawLine.trim();
    if (!line) return null;
    if (/^number\s*,\s*title\s*,\s*url\b/i.test(line)) return null;

    const mdMatch = line.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdMatch) {
      const targetUrl = mdMatch[2].trim();
      const videoId = parseVideoId(targetUrl);
      if (videoId) {
        return { order: null, videoId, title: mdMatch[1].trim(), duration: '', published: '', completed: false, skipped: false };
      }
      const plId = parsePlaylistId(targetUrl);
      if (plId) {
        return { order: null, videoId: '', playlistId: plId, title: mdMatch[1].trim(), duration: '', published: '', completed: false, skipped: false };
      }
      return null;
    }

    const cols = splitCsvRow(line);
    if (cols.length >= 3) {
      const urlCol = cols.find((c) => parseVideoId(c)) || cols[2];
      const videoId = parseVideoId(urlCol);
      if (videoId) {
        const orderNum = Number(cols[0]);
        const titleCol = cols[1] || `Lesson (${videoId})`;
        const durationCol = cols[3] && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(cols[3]) ? cols[3] : '';
        const publishedCol = cols[4] && /^\d{4}-\d{2}-\d{2}$/.test(cols[4]) ? cols[4] : '';
        return {
          order: Number.isFinite(orderNum) && cols[0] !== '' ? orderNum : null,
          videoId,
          title: titleCol,
          duration: durationCol,
          published: publishedCol,
          completed: false,
          skipped: false
        };
      }
      const plCol = cols.find((c) => parsePlaylistId(c));
      const plId = plCol ? parsePlaylistId(plCol) : null;
      if (plId) {
        const orderNum = Number(cols[0]);
        return {
          order: Number.isFinite(orderNum) && cols[0] !== '' ? orderNum : null,
          videoId: '',
          playlistId: plId,
          title: cols[1] || `Playlist (${plId})`,
          duration: '',
          published: '',
          completed: false,
          skipped: false
        };
      }
    }

    const videoId = parseVideoId(line);
    if (videoId) {
      return { order: null, videoId, title: `Lesson (${videoId})`, duration: '', published: '', completed: false, skipped: false };
    }
    const plId = parsePlaylistId(line);
    if (plId) {
      return { order: null, videoId: '', playlistId: plId, title: `Playlist (${plId})`, duration: '', published: '', completed: false, skipped: false };
    }
    return null;
  }

  function parseDurationSeconds(dur = '') {
    const parts = String(dur).split(':').map(Number);
    if (parts.some((n) => !Number.isFinite(n))) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
  }

  function formatTotalDuration(videos = []) {
    const totalSec = videos.reduce((acc, v) => acc + parseDurationSeconds(v.duration), 0);
    if (!totalSec) return '';
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  function buildEmbedUrl(video, playlistId, useNoCookie = false, startSec = 0) {
    const host = useNoCookie ? 'www.youtube-nocookie.com' : 'www.youtube.com';
    const params = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1', enablejsapi: '1' });
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') params.set('origin', window.location.origin);
    if (startSec > 1) params.set('start', String(Math.floor(startSec)));
    if (video && !video.isPlaylistPlaceholder && video.videoId) return `https://${host}/embed/${encodeURIComponent(video.videoId)}?${params.toString()}`;
    const targetList = video?.playlistId || playlistId;
    if (targetList) return `https://${host}/embed/videoseries?list=${encodeURIComponent(targetList)}&${params.toString()}`;
    return '';
  }

  /* ---------- Video Resume Persistence (localStorage) ---------- */
  function loadVideoProgressMap() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEYS.VIDEO_PROGRESS) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function getProgressStorageId(skill, video, idx) {
    return video?.videoId || getVideoKey(skill, video, idx);
  }

  function getSavedVideoTime(storageId) {
    const map = loadVideoProgressMap();
    const rec = map[storageId];
    if (!rec) return 0;
    const t = typeof rec === 'number' ? rec : Number(rec.time || 0);
    const dur = typeof rec === 'object' ? Number(rec.duration || 0) : 0;
    if (!Number.isFinite(t) || t <= 1) return 0;
    if (dur > 0 && t / dur >= 0.97) return 0;
    return t;
  }

  function saveVideoTime(storageId, currentTime, duration = 0) {
    if (!storageId || !Number.isFinite(currentTime)) return;
    const map = loadVideoProgressMap();
    if (currentTime <= 1 || (duration > 0 && currentTime / duration >= 0.97)) {
      delete map[storageId];
    } else {
      map[storageId] = { time: Math.floor(currentTime * 10) / 10, duration: Number(duration || 0), updatedAt: Date.now() };
    }
    try { localStorage.setItem(LS_KEYS.VIDEO_PROGRESS, JSON.stringify(map)); } catch {}
  }

  function clearVideoTime(storageId) {
    if (!storageId) return;
    const map = loadVideoProgressMap();
    if (storageId in map) {
      delete map[storageId];
      try { localStorage.setItem(LS_KEYS.VIDEO_PROGRESS, JSON.stringify(map)); } catch {}
    }
  }

  function formatTimestamp(sec = 0) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  async function handlePlaybackProgress(skill, video, idx, currentTime, duration, force = false) {
    const now = Date.now();
    if (!force && now - state.lastProgressSaveAt < 3800) return;
    state.lastProgressSaveAt = now;
    const storageId = getProgressStorageId(skill, video, idx);

    if (duration > 0 && currentTime / duration >= 0.97) {
      clearVideoTime(storageId);
      if (!video.completed) {
        video.completed = true;
        video.skipped = false;
        await idbPut('skills', skill);
        awardXp(50, 'video');
        spawnConfetti();
        toast('Lesson finished (97%+)! Marked completed +50 XP.', 'success');
        syncPlayerHeaderAndMeta(skill, video, idx);
      }
      return;
    }
    if (currentTime > 1) saveVideoTime(storageId, currentTime, duration);
  }

  function flushActiveVideoProgress() {
    if (state.view !== 'player') return;
    const skill = state.skills.find((s) => s.id === state.player.skillId);
    const video = skill?.videos?.[state.player.videoIndex];
    if (!skill || !video) return;

    const html5Vid = document.querySelector('#playerVideoFrame video');
    if (html5Vid && !Number.isNaN(html5Vid.currentTime)) {
      handlePlaybackProgress(skill, video, state.player.videoIndex, html5Vid.currentTime, html5Vid.duration || 0, true);
      return;
    }
    if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === 'function') {
      try {
        const cur = Number(state.ytPlayer.getCurrentTime() || 0);
        const dur = Number(state.ytPlayer.getDuration?.() || 0);
        handlePlaybackProgress(skill, video, state.player.videoIndex, cur, dur, true);
      } catch {}
    }
  }

  function teardownYouTubeTracker() {
    if (state.ytPollId) {
      clearInterval(state.ytPollId);
      state.ytPollId = null;
    }
    if (state.ytPlayer) {
      try { state.ytPlayer.destroy?.(); } catch {}
      state.ytPlayer = null;
    }
  }

  function ensureYouTubeIframeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (state.ytApiPromise) return state.ytApiPromise;
    state.ytApiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        resolve(window.YT || null);
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => resolve(null);
      document.head.appendChild(tag);
      setTimeout(() => resolve(window.YT?.Player ? window.YT : null), 7000);
    });
    return state.ytApiPromise;
  }

  function bindHtml5VideoPersistence(videoEl, skill, video, idx) {
    if (!videoEl) return;
    const storageId = getProgressStorageId(skill, video, idx);
    videoEl.addEventListener('loadedmetadata', () => {
      const saved = getSavedVideoTime(storageId);
      const dur = videoEl.duration || 0;
      if (saved > 1 && (!dur || saved / dur < 0.97)) {
        try { videoEl.currentTime = saved; } catch {}
        state.player.resumedFromSec = saved;
        syncPlayerHeaderAndMeta(skill, video, idx);
      }
    });
    videoEl.addEventListener('timeupdate', () => {
      handlePlaybackProgress(skill, video, idx, videoEl.currentTime, videoEl.duration || 0, false);
    });
    videoEl.addEventListener('pause', () => {
      handlePlaybackProgress(skill, video, idx, videoEl.currentTime, videoEl.duration || 0, true);
    });
    videoEl.addEventListener('ended', () => {
      handlePlaybackProgress(skill, video, idx, videoEl.duration || 1, videoEl.duration || 1, true);
    });
  }

  async function initYouTubeProgressTracker(skill, video, idx) {
    teardownYouTubeTracker();
    const iframe = document.getElementById('ytIframe');
    if (!iframe || !video.videoId) return;
    const YT = await ensureYouTubeIframeApi();
    if (!YT || !YT.Player || !document.getElementById('ytIframe')) return;
    const storageId = getProgressStorageId(skill, video, idx);
    const saved = getSavedVideoTime(storageId);

    try {
      state.ytPlayer = new YT.Player('ytIframe', {
        events: {
          onReady: (ev) => {
            const dur = Number(ev.target.getDuration?.() || 0);
            if (saved > 1 && (!dur || saved / dur < 0.97)) {
              const cur = Number(ev.target.getCurrentTime?.() || 0);
              if (Math.abs(cur - saved) > 2) {
                try { ev.target.seekTo(saved, true); } catch {}
              }
            }
          },
          onStateChange: (ev) => {
            if (ev.data === YT.PlayerState.PLAYING) {
              if (state.ytPollId) clearInterval(state.ytPollId);
              state.ytPollId = setInterval(() => {
                try {
                  const cur = Number(ev.target.getCurrentTime?.() || 0);
                  const dur = Number(ev.target.getDuration?.() || 0);
                  handlePlaybackProgress(skill, video, idx, cur, dur, false);
                } catch {}
              }, 4000);
            } else if (ev.data === YT.PlayerState.PAUSED) {
              if (state.ytPollId) { clearInterval(state.ytPollId); state.ytPollId = null; }
              try {
                handlePlaybackProgress(skill, video, idx, Number(ev.target.getCurrentTime?.() || 0), Number(ev.target.getDuration?.() || 0), true);
              } catch {}
            } else if (ev.data === YT.PlayerState.ENDED) {
              if (state.ytPollId) { clearInterval(state.ytPollId); state.ytPollId = null; }
              const dur = Number(ev.target.getDuration?.() || 1);
              handlePlaybackProgress(skill, video, idx, dur, dur, true);
            }
          }
        }
      });
    } catch {
      /* Gracefully fall back to URL start= resume if JS API is blocked */
    }
  }

  function parseLinesToUniqueVideos(lines) {
    const seen = new Set();
    const videos = [];
    for (const line of lines) {
      const entry = parseVideoEntry(line);
      const key = entry ? (entry.videoId || (entry.playlistId ? `pl:${entry.playlistId}` : '')) : '';
      if (entry && key && !seen.has(key)) {
        seen.add(key);
        videos.push(entry);
      }
    }
    videos.sort((a, b) => (a.order ?? 999999) - (b.order ?? 999999));
    return videos;
  }

  function getNextIncompleteIndex(skill) {
    const idx = (skill?.videos || []).findIndex((v) => !v.completed && !v.skipped);
    return idx >= 0 ? idx : 0;
  }

  function computeSkillProgress(skill) {
    const vids = skill?.videos || [];
    if (!vids.length) return 0;
    return Math.round((vids.filter((v) => v.completed || v.skipped).length / vids.length) * 100);
  }

  function getVideoKey(skill, video, idx) {
    return `${skill.id}::${video.videoId || video.playlistId || skill.playlistId || 'playlist'}::${idx}`;
  }

  /* ---------- Gamification & Theme ---------- */
  function syncDailyGamification() {
    const today = todayKey();
    const g = state.gamification;
    if (g.dailyXpDate !== today) {
      if (g.lastStudyDate && g.lastStudyDate !== today) {
        const diffDays = Math.round((new Date(`${today}T00:00:00`) - new Date(`${g.lastStudyDate}T00:00:00`)) / 86400000);
        if (diffDays === 2 && state.settings.streakFreeze && g.freezeUsedWeek !== weekKey()) {
          g.freezeUsedWeek = weekKey();
          toast('Weekly streak freeze protected your streak!', 'info');
        } else if (diffDays > 1) {
          g.streak = 0;
        }
      }
      g.dailyXp = 0;
      g.dailyXpDate = today;
      saveJson(LS_KEYS.GAMIFICATION, g);
    }
  }

  function awardXp(amount, reason = '', anchorEl = null) {
    syncDailyGamification();
    const today = todayKey();
    const g = state.gamification;
    if (g.lastStudyDate !== today) {
      g.streak = (g.streak || 0) + 1;
      g.lastStudyDate = today;
    }
    g.xp = (g.xp || 0) + amount;
    g.dailyXp = (g.dailyXp || 0) + amount;
    if (reason === 'video') {
      g.completedVideos = (g.completedVideos || 0) + 1;
      g.lastLectureCompleteDate = today;
    }
    if (reason === 'dpp') g.completedDpps = (g.completedDpps || 0) + 1;
    if (reason === 'session') g.completedSessions = (g.completedSessions || 0) + 1;
    if (reason === 'mistake') g.reviewedMistakes = (g.reviewedMistakes || 0) + 1;
    saveJson(LS_KEYS.GAMIFICATION, g);
    renderTopbarStats(true);
    spawnXpBurst(`+${amount} XP`, anchorEl);
  }

  /* ---------- To-Do List (Top Dropdown + Home Center Sidebar) ---------- */
  function saveTodos() {
    try { localStorage.setItem(LS_KEYS.TODOS, JSON.stringify(state.todos)); } catch {}
  }

  function addTodo(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return false;
    state.todos.unshift({ id: `td_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text, createdAt: Date.now() });
    saveTodos();
    syncAllTodoUis();
    toast('Task added to To-Do list.', 'success');
    return true;
  }

  function completeAndDeleteTodo(todoId, rowEl = null) {
    const idx = state.todos.findIndex((t) => t.id === todoId);
    if (idx === -1) return;
    const finishDelete = () => {
      state.todos = state.todos.filter((t) => t.id !== todoId);
      saveTodos();
      syncAllTodoUis();
      toast('Task completed & removed!', 'success');
    };
    if (rowEl) {
      rowEl.classList.add('is-removing');
      setTimeout(finishDelete, 180);
    } else {
      finishDelete();
    }
  }

  function renderTodoListInto(listEl) {
    if (!listEl) return;
    if (!state.todos.length) {
      listEl.innerHTML = '<div class="todo-empty">No pending tasks. Checking a box auto-removes it!</div>';
      return;
    }
    listEl.innerHTML = state.todos.map((t) => `
      <label class="todo-item" data-todo-id="${escapeHtml(t.id)}">
        <input type="checkbox" aria-label="Complete ${escapeHtml(t.text)}" />
        <span class="todo-item-text">${escapeHtml(t.text)}</span>
      </label>
    `).join('');
    listEl.querySelectorAll('.todo-item input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        if (!e.target.checked) return;
        const row = e.target.closest('.todo-item');
        completeAndDeleteTodo(row?.dataset.todoId, row);
      });
    });
  }

  function syncAllTodoUis() {
    const count = state.todos.length;
    const badge = document.getElementById('todoTopBadge');
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count === 0);
    }
    const ddCount = document.getElementById('todoDropdownCount');
    if (ddCount) ddCount.textContent = `${count} left`;
    const homeCount = document.getElementById('homeTodoCount');
    if (homeCount) homeCount.textContent = `${count} left`;
    renderTodoListInto(document.getElementById('todoDropdownList'));
    renderTodoListInto(document.getElementById('homeTodoList'));
  }

  /* ---------- Smart Notification System (YouTube / PW Model) ---------- */
  const VALID_ROUTE_VIEWS = new Set(['home', 'skills', 'mistakes', 'timer', 'portfolio', 'settings', 'help']);

  function isNotificationsEnabled() {
    return Boolean(state.settings.notificationsEnabled);
  }

  function canSendSystemNotifications() {
    if (typeof Notification === 'undefined') return false;
    return isNotificationsEnabled() && Notification.permission === 'granted';
  }

  function isAppInForeground() {
    const visible = document.visibilityState === 'visible';
    const focused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
    return visible && focused;
  }

  function loadNotifLog() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEYS.NOTIF_LOG) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function wasNotifSentToday(slotKey) {
    const log = loadNotifLog();
    return Boolean(log[todayKey()]?.[slotKey]);
  }

  function markNotifSentToday(slotKey) {
    const log = loadNotifLog();
    const today = todayKey();
    // Prune older days so localStorage stays tiny
    const pruned = { [today]: { ...(log[today] || {}), [slotKey]: Date.now() } };
    try { localStorage.setItem(LS_KEYS.NOTIF_LOG, JSON.stringify(pruned)); } catch {}
  }

  async function showSmartNotification(title, body, tag = 'skillearn', route = 'home') {
    // Strict YouTube / PW gate: require BOTH in-app toggle ON and OS permission granted
    if (!canSendSystemNotifications()) return false;
    // Never pop OS/system notifications while the user is actively using the app in foreground
    if (isAppInForeground()) return false;

    const opts = {
      body,
      icon: './assets/logo-192.png',
      badge: './assets/logo-192.png',
      tag,
      data: { route: VALID_ROUTE_VIEWS.has(route) ? route : 'home' }
    };
    try {
      const reg = state.swReg || (await navigator.serviceWorker?.getRegistration?.());
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, opts);
        return true;
      }
      const n = new Notification(title, opts);
      n.onclick = () => {
        try { window.focus(); } catch {}
        if (VALID_ROUTE_VIEWS.has(opts.data.route)) setView(opts.data.route);
        n.close();
      };
      return true;
    } catch {
      return false;
    }
  }

  function parseMinutesFromTimeStr(hhmm = '18:00') {
    const [h, m] = String(hhmm).split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 18 * 60;
    return h * 60 + m;
  }

  function checkSmartNotifications() {
    // Strict gate + foreground suppression: never auto-flush or spam while app is open
    if (!canSendSystemNotifications()) return;
    if (isAppInForeground()) return;

    syncDailyGamification();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const today = todayKey();
    const g = state.gamification;
    const goal = Math.max(50, Number(state.settings.dailyGoalXp) || 200);
    const goalCompleted = (g.dailyXp || 0) >= goal;

    // 1. User-Selected Daily Goal Time (up to 4x/day, ~2h apart; stops once goal is completed)
    // Only fire within a 15-minute window of each slot so missed hours never burst on reopen.
    if (!goalCompleted) {
      const startMin = parseMinutesFromTimeStr(state.settings.dailyGoalTime || '18:00');
      const slots = [0, 120, 240, 360].map((offset) => startMin + offset).filter((m) => m < 24 * 60);
      for (let i = 0; i < slots.length; i++) {
        if (nowMin >= slots[i] && nowMin < slots[i] + 15) {
          const slotKey = `daily_goal_${i}`;
          if (!wasNotifSentToday(slotKey)) {
            markNotifSentToday(slotKey);
            showSmartNotification('SkillEarn · Daily Goal Reminder', NOTIF_MESSAGES.dailyGoal, slotKey, 'home');
          }
          break;
        }
      }
    }

    // 2. 7:00 PM Streak Warning (if today's lecture isn't completed)
    if (nowMin >= 19 * 60 && nowMin < 23 * 60 + 59 && g.lastLectureCompleteDate !== today) {
      if (!wasNotifSentToday('streak_warning_7pm')) {
        markNotifSentToday('streak_warning_7pm');
        showSmartNotification('SkillEarn · Streak Warning', NOTIF_MESSAGES.streakWarning, 'streak_warning_7pm', 'skills');
      }
    }

    // 3. 8:00 PM Unchecked To-Do Alert
    if (nowMin >= 20 * 60 && nowMin < 23 * 60 + 59 && state.todos.length > 0) {
      if (!wasNotifSentToday('todo_alert_8pm')) {
        markNotifSentToday('todo_alert_8pm');
        showSmartNotification('SkillEarn · Pending To-Do Reminder', NOTIF_MESSAGES.todoAlert, 'todo_alert_8pm', 'home');
      }
    }

    // 4. Sunday Mistake Revision Alert (once every Sunday, starting 10:00 AM)
    if (now.getDay() === 0 && nowMin >= 10 * 60 && !wasNotifSentToday('sunday_mistake_revision')) {
      markNotifSentToday('sunday_mistake_revision');
      showSmartNotification('SkillEarn · Sunday Mistake Revision', NOTIF_MESSAGES.sundayMistake, 'sunday_mistake_revision', 'mistakes');
    }
  }

  function stopNotificationScheduler() {
    if (state.notifIntervalId) {
      clearInterval(state.notifIntervalId);
      state.notifIntervalId = null;
    }
  }

  function startNotificationScheduler() {
    stopNotificationScheduler();
    // Never run an immediate auto-flush check when opening the app!
    if (!canSendSystemNotifications()) return;
    state.notifIntervalId = setInterval(checkSmartNotifications, 30000);
  }

  /* ---------- PWA Update Button Helper ---------- */
  function syncUpdateButtonUi() {
    const btn = document.getElementById('updateAppBtn');
    const row = document.getElementById('updateAppRow');
    const hasUpdate = Boolean(state.swUpdateWaiting);
    if (btn) btn.classList.toggle('hidden', !hasUpdate);
    if (row) row.classList.toggle('hidden', !hasUpdate);
  }

  function registerServiceWorkerUpdates() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'NOTIFICATION_NAVIGATE' && VALID_ROUTE_VIEWS.has(event.data.route)) {
        setView(event.data.route);
      }
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (state.swRefreshing) return;
      state.swRefreshing = true;
      window.location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      state.swReg = reg;
      if (reg.waiting) {
        state.swUpdateWaiting = reg.waiting;
        syncUpdateButtonUi();
      }
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            state.swUpdateWaiting = newWorker;
            syncUpdateButtonUi();
            toast('App update ready! Open Settings → Update App.', 'info');
          }
        });
      });
    }).catch(() => {});
  }

  function renderTopbarStats(animate = false) {
    syncDailyGamification();
    const g = state.gamification;
    const goal = Math.max(50, Number(state.settings.dailyGoalXp) || 200);
    const pct = Math.min(1, (g.dailyXp || 0) / goal);
    document.getElementById('streakVal').textContent = `${g.streak || 0}d`;
    document.getElementById('xpVal').textContent = `${g.xp || 0} XP`;
    document.getElementById('goalVal').textContent = `${g.dailyXp || 0}/${goal}`;
    const ringFg = document.getElementById('goalRingFg');
    if (ringFg) ringFg.style.strokeDashoffset = String(56.55 * (1 - pct));
    if (animate) {
      ['xpPill', 'goalPill'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      });
    }
  }

  function applyTheme(theme) {
    const valid = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', valid);
    localStorage.setItem(LS_KEYS.THEME, valid);
    document.getElementById('themeIconMoon')?.classList.toggle('hidden', valid === 'dark');
    document.getElementById('themeIconSun')?.classList.toggle('hidden', valid !== 'dark');
    const meta = document.getElementById('metaThemeColor');
    if (meta) meta.setAttribute('content', valid === 'dark' ? '#0B1120' : '#5A4BDA');
  }

  function updateNetworkBadge() {
    const badge = document.getElementById('networkStatus');
    if (!badge) return;
    const online = navigator.onLine;
    badge.classList.toggle('is-offline', !online);
    const txt = badge.querySelector('.status-text');
    if (txt) txt.textContent = online ? 'Online · Offline-Ready' : 'Offline Mode · Local DB';
  }

  /* ---------- Gemini BYOK ---------- */
  function getGeminiKey() {
    return (localStorage.getItem(LS_KEYS.GEMINI_KEY) || '').trim();
  }

  function requireGeminiKey(actionFn) {
    if (getGeminiKey()) return actionFn();
    state.pendingGeminiAction = actionFn;
    document.getElementById('modalGeminiKeyInput').value = '';
    document.getElementById('geminiKeyModal').classList.remove('hidden');
  }

  async function callGemini(prompt, inlineImage = null, youtubeUrl = null, responseMimeType = null) {
    const apiKey = getGeminiKey();
    if (!apiKey) throw new Error('Missing Gemini API key.');
    const model = state.settings.geminiModel || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const parts = [];
    if (youtubeUrl) parts.push({ file_data: { file_uri: youtubeUrl } });
    if (inlineImage?.base64 && inlineImage?.mimeType) parts.push({ inline_data: { mime_type: inlineImage.mimeType, data: inlineImage.base64 } });
    parts.push({ text: prompt });

    const body = { contents: [{ parts }] };
    if (responseMimeType) body.generationConfig = { response_mime_type: responseMimeType };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n').trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  }

  /* ---------- Navigation ---------- */
  function setView(viewName, extra = {}) {
    if (state.view === 'player' && viewName !== 'player') {
      flushActiveVideoProgress();
      teardownYouTubeTracker();
      state.playerMountKey = null;
    }
    if (state.view !== viewName && viewName !== 'player') {
      state.previousView = state.view;
    }
    if (viewName === 'player' && state.view !== 'player') {
      state.previousView = state.view;
    }
    state.view = viewName;

    const titles = {
      home: 'Home / Study',
      skills: 'My Skills',
      mistakes: 'Mistake Bank',
      timer: 'Focus Timer',
      portfolio: 'Portfolio',
      settings: 'Settings',
      help: 'Help & SkillUp Tech',
      player: extra.title || 'Video Player'
    };

    document.getElementById('viewTitle').textContent = titles[viewName] || 'SkillEarn';
    const subEl = document.getElementById('viewSubtitle');
    if (subEl) {
      if (extra.subtitle) {
        subEl.textContent = extra.subtitle;
        subEl.classList.remove('hidden');
      } else {
        subEl.classList.add('hidden');
      }
    }

    const backBtn = document.getElementById('headerBackBtn');
    if (backBtn) backBtn.classList.toggle('hidden', viewName !== 'player');

    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach((btn) => {
      const target = viewName === 'player' ? 'skills' : viewName;
      btn.classList.toggle('active', btn.dataset.view === target);
    });

    renderResumeBanner();
    renderMainView(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderResumeBanner() {
    const banner = document.getElementById('resumeBanner');
    if (!state.resume || state.view === 'player') return banner.classList.add('hidden');
    const skill = state.skills.find((s) => s.id === state.resume.skillId);
    const video = skill?.videos?.[state.resume.videoIndex];
    if (!skill || !video) return banner.classList.add('hidden');
    document.getElementById('resumeTitle').textContent = video.title;
    document.getElementById('resumeMeta').textContent = `${skill.name} · Lesson ${state.resume.videoIndex + 1} of ${skill.videos.length}`;
    banner.classList.remove('hidden');
  }

  function renderMainView(animate = false) {
    const main = document.getElementById('mainContent');
    if (animate) {
      main.classList.remove('view-enter');
      void main.offsetWidth;
      main.classList.add('view-enter');
    }
    if (state.view === 'home') return renderHomeView(main);
    if (state.view === 'skills') return renderSkillsView(main);
    if (state.view === 'mistakes') return renderMistakesView(main);
    if (state.view === 'timer') return renderTimerView(main);
    if (state.view === 'portfolio') return renderPortfolioView(main);
    if (state.view === 'settings') return renderSettingsView(main);
    if (state.view === 'help') return renderHelpView(main);
    if (state.view === 'player') return renderPlayerView(main);
  }

  /* ---------- Home View ---------- */
  function renderHomeView(container) {
    syncDailyGamification();
    const g = state.gamification;
    const goal = Math.max(50, Number(state.settings.dailyGoalXp) || 200);
    const dailyPct = Math.min(100, Math.round(((g.dailyXp || 0) / goal) * 100));
    const dueMistakes = countDueMistakes();
    const activeSkill = (state.resume && state.skills.find((s) => s.id === state.resume.skillId)) || state.skills[0] || null;
    const activeIdx = activeSkill
      ? (state.resume && state.resume.skillId === activeSkill.id ? state.resume.videoIndex : getNextIncompleteIndex(activeSkill))
      : 0;
    const activePct = activeSkill ? computeSkillProgress(activeSkill) : 0;

    const heroHtml = `
      <section class="hero-banner">
        <div class="hero-content">
          <div class="hero-eyebrow">${activeSkill ? 'ACTIVE SKILL TRACK' : 'WELCOME TO SKILLEARN'}</div>
          <h2 class="hero-title">${activeSkill ? escapeHtml(activeSkill.name) : 'Turn YouTube Playlists into Real Mastery'}</h2>
          <p class="hero-subtitle">
            ${activeSkill
              ? `${activeSkill.videos.filter((v) => v.completed || v.skipped).length} of ${activeSkill.videos.length} lessons done · Ruled lecture-copy notes, AI DPP quizzes & offline study tracking ready.`
              : 'Import any YouTube playlist, CSV from getplaylistlinks.com, or video links with zero YouTube API key required.'}
          </p>
          ${activeSkill ? `
            <div class="hero-progress-wrap">
              <div class="progress-track"><div class="progress-fill" style="width:${activePct}%"></div></div>
              <span class="hero-progress-label">${activePct}%</span>
            </div>
          ` : ''}
        </div>
        <div class="hero-actions row-gap">
          ${activeSkill ? `<button class="btn btn-amber" type="button" id="heroContinueBtn">${ICONS.play}<span>Continue Lesson ${activeIdx + 1}</span></button>` : ''}
          <button class="btn ${activeSkill ? 'btn-secondary' : 'btn-amber'}" type="button" id="openAddSkillHeroBtn">${ICONS.plus}<span>Add Skill Playlist</span></button>
        </div>
      </section>
    `;

    const statsStripHtml = `
      <section class="stats-strip" aria-label="Study Stats">
        <div class="kpi-card" style="animation-delay:0.04s">
          <div class="kpi-icon indigo">${ICONS.zap}</div>
          <div><div class="kpi-value">${g.xp || 0}</div><div class="kpi-label">Total XP Earned</div></div>
        </div>
        <div class="kpi-card" style="animation-delay:0.08s">
          <div class="kpi-icon green">${ICONS.target}</div>
          <div><div class="kpi-value">${dailyPct}%</div><div class="kpi-label">Daily Goal (${g.dailyXp || 0}/${goal})</div></div>
        </div>
        <div class="kpi-card" style="animation-delay:0.12s">
          <div class="kpi-icon amber">${ICONS.flame}</div>
          <div><div class="kpi-value">${g.streak || 0}d</div><div class="kpi-label">Study Streak</div></div>
        </div>
        <div class="kpi-card is-clickable" id="kpiMistakesCard" style="animation-delay:0.16s">
          <div class="kpi-icon ${dueMistakes > 0 ? 'red' : 'indigo'}">${ICONS.reset}</div>
          <div><div class="kpi-value">${dueMistakes}</div><div class="kpi-label">Mistakes Due</div></div>
        </div>
        <div class="kpi-card is-clickable" id="kpiTimerCard" style="animation-delay:0.20s">
          <div class="kpi-icon green">${ICONS.clock}</div>
          <div><div class="kpi-value">${g.completedSessions || 0}</div><div class="kpi-label">Focus Sessions</div></div>
        </div>
      </section>
    `;

    const skillsHtml = state.skills.length
      ? `
        <div class="section-header" style="margin-top:0">
          <h2>My Skills <span class="count-pill">${state.skills.length}</span></h2>
          <button class="btn btn-secondary btn-sm" type="button" id="openAddSkillSectionBtn">${ICONS.plus}<span>Add Skill</span></button>
        </div>
        <div class="grid-cards">${state.skills.map((s, i) => renderSkillCard(s, i)).join('')}</div>
      `
      : `
        <div class="empty-state" style="margin:0">
          <div class="empty-icon">${ICONS.layers}</div>
          <h3>Start Your First Skill Track</h3>
          <p>Paste a YouTube playlist URL, upload a CSV exported from getplaylistlinks.com, or tap a starter preset below to explore instantly.</p>
          <div class="preset-grid">
            ${STARTER_PRESETS.map((p, idx) => `<button class="preset-chip" type="button" data-preset-idx="${idx}">+ ${escapeHtml(p.name)}</button>`).join('')}
          </div>
        </div>
      `;

    const homeTodoSidebarHtml = `
      <aside class="card home-todo-sidebar" aria-label="Today's To-Do Sidebar">
        <div class="todo-dropdown-head">
          <strong style="font-size:0.98rem">Today's To-Do</strong>
          <span class="todo-count-label" id="homeTodoCount">${state.todos.length} left</span>
        </div>
        <form class="todo-add-form" id="homeTodoForm">
          <input class="input" id="homeTodoInput" type="text" placeholder="Add a study task..." maxlength="140" autocomplete="off" />
          <button class="btn btn-primary btn-sm" type="submit" aria-label="Add task">+</button>
        </form>
        <div class="todo-list" id="homeTodoList"></div>
      </aside>
    `;

    container.innerHTML = `${heroHtml}${statsStripHtml}<div class="home-workspace-grid"><div class="home-main-col">${skillsHtml}</div>${homeTodoSidebarHtml}</div>`;
    document.getElementById('homeTodoForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('homeTodoInput');
      if (addTodo(inp?.value)) inp.value = '';
    });
    syncAllTodoUis();
    document.getElementById('kpiMistakesCard')?.addEventListener('click', () => setView('mistakes'));
    document.getElementById('kpiTimerCard')?.addEventListener('click', () => setView('timer'));
    bindSkillCardEvents(container, activeSkill, activeIdx);
  }

  /* ---------- Skills View ---------- */
  function renderSkillsView(container) {
    const { query, status, sort } = state.skillsFilter;
    let filtered = state.skills.slice();

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      filtered = filtered.filter((s) => s.name.toLowerCase().includes(q) || s.videos.some((v) => v.title.toLowerCase().includes(q)));
    }
    if (status === 'active') filtered = filtered.filter((s) => computeSkillProgress(s) < 100);
    if (status === 'completed') filtered = filtered.filter((s) => computeSkillProgress(s) === 100 && s.videos.length > 0);

    if (sort === 'progress') filtered.sort((a, b) => computeSkillProgress(b) - computeSkillProgress(a));
    else if (sort === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
    else filtered.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    container.innerHTML = `
      <div class="section-header">
        <h2>All Skills <span class="count-pill">${state.skills.length}</span></h2>
        <button class="btn btn-primary btn-sm" type="button" id="openAddSkillSectionBtn">${ICONS.plus}<span>Add Skill Playlist</span></button>
      </div>

      ${state.skills.length ? `
        <div class="filter-toolbar">
          <div class="search-wrap">
            ${ICONS.search}
            <input class="input" id="skillsSearchInput" type="search" placeholder="Search skills or lessons..." value="${escapeHtml(query)}" />
          </div>
          <select class="select" id="skillsStatusFilter" style="width:auto;min-width:140px">
            <option value="all" ${status === 'all' ? 'selected' : ''}>All Status</option>
            <option value="active" ${status === 'active' ? 'selected' : ''}>In Progress</option>
            <option value="completed" ${status === 'completed' ? 'selected' : ''}>Completed</option>
          </select>
          <select class="select" id="skillsSortFilter" style="width:auto;min-width:140px">
            <option value="newest" ${sort === 'newest' ? 'selected' : ''}>Newest First</option>
            <option value="progress" ${sort === 'progress' ? 'selected' : ''}>Highest Progress</option>
            <option value="name" ${sort === 'name' ? 'selected' : ''}>Name A–Z</option>
          </select>
        </div>
        ${filtered.length
          ? `<div class="grid-cards">${filtered.map((s, i) => renderSkillCard(s, i)).join('')}</div>`
          : `<div class="empty-state"><h3>No matching skills</h3><p>Try clearing your search or status filter.</p></div>`}
      ` : `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.book}</div>
          <h3>No skills yet</h3>
          <p>Add your first YouTube playlist or CSV file to build a structured study track.</p>
          <div class="preset-grid">
            ${STARTER_PRESETS.map((p, idx) => `<button class="preset-chip" type="button" data-preset-idx="${idx}">+ ${escapeHtml(p.name)}</button>`).join('')}
          </div>
        </div>
      `}
    `;

    document.getElementById('skillsSearchInput')?.addEventListener('input', (e) => {
      state.skillsFilter.query = e.target.value;
      renderSkillsView(container);
      const inp = document.getElementById('skillsSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.getElementById('skillsStatusFilter')?.addEventListener('change', (e) => {
      state.skillsFilter.status = e.target.value;
      renderSkillsView(container);
    });
    document.getElementById('skillsSortFilter')?.addEventListener('change', (e) => {
      state.skillsFilter.sort = e.target.value;
      renderSkillsView(container);
    });

    bindSkillCardEvents(container, null, 0);
  }

  function renderSkillCard(skill, index = 0) {
    const pct = computeSkillProgress(skill);
    const doneCount = skill.videos.filter((v) => v.completed || v.skipped).length;
    const totalDur = formatTotalDuration(skill.videos);
    const nextIdx = getNextIncompleteIndex(skill);
    const nextVid = skill.videos[nextIdx];
    const isDone = pct === 100 && skill.videos.length > 0;
    const delay = Math.min(index * 0.05, 0.35);

    return `
      <article class="card skill-card" data-skill-id="${escapeHtml(skill.id)}" style="animation-delay:${delay}s">
        <div class="skill-card-top">
          <h3>${escapeHtml(skill.name)}</h3>
          <span class="skill-pct-badge ${isDone ? 'is-done' : ''}">${isDone ? '✓ Done' : `${pct}%`}</span>
        </div>
        <div class="skill-meta">
          <span>${doneCount}/${skill.videos.length} lessons</span>
          ${totalDur ? `<span>· ${totalDur}</span>` : ''}
          ${skill.playlistId ? `<span>· Playlist</span>` : ''}
        </div>
        <div class="progress-track">
          <div class="progress-fill ${isDone ? '' : 'is-primary'}" style="width:${pct}%"></div>
        </div>
        ${nextVid ? `<div class="skill-next-lesson" title="${escapeHtml(nextVid.title)}">${isDone ? 'All completed — Review:' : 'Up next:'} <strong>${escapeHtml(nextVid.title)}</strong></div>` : ''}
        <div class="card-actions">
          <button class="btn btn-primary btn-sm" data-action="continue" type="button">${ICONS.play}<span>${isDone ? 'Review' : 'Continue'}</span></button>
          <button class="btn btn-secondary btn-sm" data-action="rename" type="button" title="Rename">${ICONS.edit}</button>
          <button class="btn btn-secondary btn-sm" data-action="portfolio" type="button" title="Export Portfolio">${ICONS.file}</button>
          <button class="btn btn-danger btn-sm" data-action="delete" type="button" title="Delete Skill">${ICONS.trash}</button>
        </div>
      </article>
    `;
  }

  function bindSkillCardEvents(container, activeSkill, activeIdx) {
    document.getElementById('openAddSkillHeroBtn')?.addEventListener('click', openAddSkillModal);
    document.getElementById('openAddSkillSectionBtn')?.addEventListener('click', openAddSkillModal);
    document.getElementById('heroContinueBtn')?.addEventListener('click', () => activeSkill && openPlayer(activeSkill.id, activeIdx));
    container.querySelectorAll('[data-preset-idx]').forEach((btn) => btn.addEventListener('click', async () => {
      const p = STARTER_PRESETS[Number(btn.dataset.presetIdx)];
      if (p) await createSkillFromInput(p.name, p.playlistUrl, p.videos);
    }));
    container.querySelectorAll('.skill-card').forEach((card) => {
      const id = card.dataset.skillId;
      const skill = state.skills.find((s) => s.id === id);
      card.querySelector('[data-action="continue"]')?.addEventListener('click', () => openPlayer(id, getNextIncompleteIndex(skill)));
      card.querySelector('[data-action="rename"]')?.addEventListener('click', () => openRenameModal(id));
      card.querySelector('[data-action="portfolio"]')?.addEventListener('click', () => openPortfolioModal(id));
      card.querySelector('[data-action="delete"]')?.addEventListener('click', async () => {
        if (!skill) return;
        const ok = await confirmAction('Delete Skill?', `This will permanently delete "${skill.name}" and its lesson progress. Notes won't be recoverable.`, 'Delete Skill');
        if (!ok) return;
        await idbDelete('skills', id);
        if (state.resume?.skillId === id) {
          state.resume = null;
          localStorage.removeItem(LS_KEYS.RESUME);
        }
        await refreshAllStores();
        toast(`Deleted "${skill.name}".`, 'info');
        renderResumeBanner();
        renderMainView();
      });
    });
  }

  /* ---------- Player View ---------- */
  async function openPlayer(skillId, videoIndex = 0) {
    flushActiveVideoProgress();
    teardownYouTubeTracker();
    const skill = state.skills.find((s) => s.id === skillId);
    if (!skill) return;
    if (!skill.videos.length) {
      skill.videos.push({ videoId: '', isPlaylistPlaceholder: true, title: skill.name, completed: false, skipped: false });
      await idbPut('skills', skill);
    }
    const idx = Math.max(0, Math.min(videoIndex, skill.videos.length - 1));
    const video = skill.videos[idx];
    const videoKey = getVideoKey(skill, video, idx);
    const savedSec = getSavedVideoTime(getProgressStorageId(skill, video, idx));
    const [noteRec, transRec, chatRec] = await Promise.all([
      idbGet('notes', videoKey),
      idbGet('transcripts', videoKey),
      idbGet('chats', videoKey)
    ]);
    state.player = {
      skillId: skill.id,
      videoIndex: idx,
      tab: state.player.skillId === skill.id ? state.player.tab : 'notes',
      useNoCookie: state.settings.lowDataMode ? true : false,
      embedFailed: false,
      notes: noteRec?.text || '',
      previousNotes: noteRec?.previousText || '',
      transcript: transRec?.text || '',
      showTranscript: false,
      chat: chatRec?.messages || [],
      chatLoading: false,
      aiLoading: '',
      dpp: null,
      dppAnswers: {},
      dppSubmitted: false,
      retryWrongOnly: false,
      lessonQuery: '',
      lessonFilter: 'all',
      showAppendBox: false,
      resumedFromSec: savedSec
    };
    state.playerMountKey = null;
    state.resume = { skillId: skill.id, videoIndex: idx };
    saveJson(LS_KEYS.RESUME, state.resume);
    setView('player', { title: video.title, subtitle: `${skill.name} · Lesson ${idx + 1} of ${skill.videos.length}` });
  }

  function syncPlayerHeaderAndMeta(skill, video, idx) {
    const pct = computeSkillProgress(skill);
    const markBtn = document.getElementById('markDoneBtn');
    if (markBtn) {
      markBtn.className = `btn ${video.completed ? 'btn-green' : 'btn-primary'} btn-sm`;
      markBtn.innerHTML = video.completed
        ? `${ICONS.check}<span>Completed</span>`
        : `${ICONS.check}<span>Mark Done (+50 XP)</span>`;
    }
    const skipBtn = document.getElementById('toggleSkipBtn');
    if (skipBtn) skipBtn.textContent = video.skipped ? 'Unskip' : 'Skip';
    const trackEl = document.getElementById('playerTrackPct');
    if (trackEl) trackEl.textContent = `· Track ${pct}%`;
    const barEl = document.getElementById('playerTrackFill');
    if (barEl) barEl.style.width = `${pct}%`;
    const vidsTab = document.getElementById('playerVideosTabBtn');
    if (vidsTab) vidsTab.innerHTML = `${ICONS.layers}<span>Videos (${skill.videos.length})</span>`;
    const resumeBadge = document.getElementById('resumedPosBadge');
    if (resumeBadge) {
      if (state.player.resumedFromSec > 1) {
        resumeBadge.textContent = `Resumed at ${formatTimestamp(state.player.resumedFromSec)}`;
        resumeBadge.classList.remove('hidden');
      } else {
        resumeBadge.classList.add('hidden');
      }
    }
  }

  function switchPlayerTab(tabName) {
    state.player.tab = tabName;
    const skill = state.skills.find((s) => s.id === state.player.skillId);
    if (!skill) return;
    const idx = state.player.videoIndex;
    const video = skill.videos[idx] || skill.videos[0];
    document.querySelectorAll('#playerTabsBar .pill-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    // Swap ONLY the panel underneath — video iframe / <video> stays mounted & playing!
    renderPlayerTabPanel(skill, video, idx);
  }

  function renderPlayerView(container) {
    const skill = state.skills.find((s) => s.id === state.player.skillId);
    if (!skill) return renderHomeView(container);
    const idx = state.player.videoIndex;
    const video = skill.videos[idx] || skill.videos[0];
    const desiredMountKey = `${skill.id}::${idx}::${state.player.useNoCookie ? 'nc' : 'yt'}::${state.player.embedFailed ? 'err' : 'ok'}`;

    // If the video shell for this exact lesson is already mounted, NEVER unmount/reset the player!
    if (state.playerMountKey === desiredMountKey && document.getElementById('playerVideoCol')) {
      syncPlayerHeaderAndMeta(skill, video, idx);
      switchPlayerTab(state.player.tab);
      return;
    }

    state.playerMountKey = desiredMountKey;
    const savedSec = getSavedVideoTime(getProgressStorageId(skill, video, idx));
    state.player.resumedFromSec = savedSec;
    const isDirectVideo = Boolean(video.directUrl && /\.(mp4|webm|ogg)(\?|$)/i.test(video.directUrl));
    const embedUrl = isDirectVideo ? '' : buildEmbedUrl(video, skill.playlistId, state.player.useNoCookie, savedSec);
    const watchUrl = video.videoId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`
      : `https://www.youtube.com/playlist?list=${encodeURIComponent(video.playlistId || skill.playlistId || '')}`;
    const hasPrev = idx > 0;
    const hasNext = idx < skill.videos.length - 1;

    container.innerHTML = `
      <div class="player-toolbar">
        <div class="row-gap">
          <button class="btn btn-secondary btn-sm" id="backToSkillsBtn" type="button">${ICONS.back}<span>Back</span></button>
          <button class="btn btn-secondary btn-sm" id="prevLessonBtn" type="button" ${hasPrev ? '' : 'disabled'}>${ICONS.prev}<span>Prev</span></button>
          <button class="btn btn-secondary btn-sm" id="nextLessonBtn" type="button" ${hasNext ? '' : 'disabled'}><span>Next</span>${ICONS.skip}</button>
          <button class="btn btn-secondary btn-sm" id="toggleNoCookieBtn" type="button">${state.player.useNoCookie ? 'Host: nocookie' : 'Error 153 Fix'}</button>
        </div>
        <div class="row-gap">
          <button class="btn btn-secondary btn-sm" id="toggleSkipBtn" type="button">${video.skipped ? 'Unskip' : 'Skip'}</button>
          <button class="btn ${video.completed ? 'btn-green' : 'btn-primary'} btn-sm" id="markDoneBtn" type="button">
            ${video.completed ? `${ICONS.check}<span>Completed</span>` : `${ICONS.check}<span>Mark Done (+50 XP)</span>`}
          </button>
          <a class="btn btn-youtube btn-sm" href="${watchUrl}" target="_blank" rel="noopener noreferrer">${ICONS.external}<span>YouTube</span></a>
        </div>
      </div>

      <div class="player-grid">
        <div class="player-video-col" id="playerVideoCol">
          <div class="video-frame-wrap" id="playerVideoFrame">
            ${isDirectVideo
              ? `<video id="directVideoEl" src="${escapeHtml(video.directUrl)}" controls playsinline></video>`
              : (state.player.embedFailed || !embedUrl
                ? `<div class="embed-fallback"><strong>Video embed restricted or unavailable</strong><span style="opacity:.8;font-size:.86rem">Try switching to nocookie mode or watch on YouTube while keeping notes here.</span><div class="row-gap"><button class="btn btn-secondary btn-sm" id="fallbackNoCookieBtn" type="button">Try nocookie</button><a class="btn btn-youtube btn-sm" href="${watchUrl}" target="_blank" rel="noopener noreferrer">Open on YouTube</a></div></div>`
                : `<iframe id="ytIframe" src="${embedUrl}" title="${escapeHtml(video.title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`)}
          </div>
          <div class="video-meta-card">
            <div style="min-width:0;flex:1">
              <h3>${idx + 1}. ${escapeHtml(video.title)}</h3>
              <div class="skill-meta">
                <span>${escapeHtml(skill.name)}</span>
                ${video.duration ? `<span>· ${escapeHtml(video.duration)}</span>` : ''}
                ${video.published ? `<span>· ${escapeHtml(video.published)}</span>` : ''}
                <span id="playerTrackPct">· Track ${computeSkillProgress(skill)}%</span>
                <span class="resume-pos-badge ${savedSec > 1 ? '' : 'hidden'}" id="resumedPosBadge">${savedSec > 1 ? `Resumed at ${formatTimestamp(savedSec)}` : ''}</span>
              </div>
            </div>
            <div class="progress-track" style="max-width:120px">
              <div class="progress-fill" id="playerTrackFill" style="width:${computeSkillProgress(skill)}%"></div>
            </div>
          </div>
        </div>

        <div class="player-side-col">
          <div class="pill-tabs" id="playerTabsBar" role="tablist">
            <button class="pill-tab ${state.player.tab === 'notes' ? 'active' : ''}" data-tab="notes" type="button">${ICONS.edit}<span>Notes</span></button>
            <button class="pill-tab ${state.player.tab === 'ai' ? 'active' : ''}" data-tab="ai" type="button">${ICONS.sparkles}<span>AI &amp; DPP</span></button>
            <button class="pill-tab ${state.player.tab === 'videos' ? 'active' : ''}" id="playerVideosTabBtn" data-tab="videos" type="button">${ICONS.layers}<span>Videos (${skill.videos.length})</span></button>
          </div>
          <div class="card" id="playerTabPanel"></div>
        </div>
      </div>
    `;

    document.getElementById('backToSkillsBtn').addEventListener('click', () => setView(state.previousView === 'player' ? 'skills' : (state.previousView || 'home')));
    document.getElementById('prevLessonBtn').addEventListener('click', () => hasPrev && openPlayer(skill.id, idx - 1));
    document.getElementById('nextLessonBtn').addEventListener('click', () => hasNext && openPlayer(skill.id, idx + 1));
    document.getElementById('toggleNoCookieBtn').addEventListener('click', () => {
      flushActiveVideoProgress();
      state.player.useNoCookie = !state.player.useNoCookie;
      state.player.embedFailed = false;
      state.playerMountKey = null;
      toast(state.player.useNoCookie ? 'Switched to youtube-nocookie.com' : 'Switched to youtube.com', 'info');
      renderPlayerView(container);
    });
    document.getElementById('fallbackNoCookieBtn')?.addEventListener('click', () => {
      state.player.useNoCookie = true;
      state.player.embedFailed = false;
      state.playerMountKey = null;
      renderPlayerView(container);
    });
    document.getElementById('toggleSkipBtn').addEventListener('click', async () => {
      video.skipped = !video.skipped;
      await idbPut('skills', skill);
      toast(video.skipped ? 'Lesson marked skipped.' : 'Lesson unskipped.', 'info');
      syncPlayerHeaderAndMeta(skill, video, idx);
      if (state.player.tab === 'videos') renderPlayerTabPanel(skill, video, idx);
    });
    document.getElementById('markDoneBtn').addEventListener('click', async (e) => {
      if (!video.completed) {
        video.completed = true;
        video.skipped = false;
        clearVideoTime(getProgressStorageId(skill, video, idx));
        state.player.resumedFromSec = 0;
        await idbPut('skills', skill);
        awardXp(50, 'video', e.currentTarget);
        spawnConfetti(e.currentTarget);
        toast('Lesson complete! +50 XP earned.', 'success');
        if (state.settings.autoplayNext && hasNext) {
          setTimeout(() => openPlayer(skill.id, idx + 1), 650);
        } else {
          syncPlayerHeaderAndMeta(skill, video, idx);
          if (state.player.tab === 'videos') renderPlayerTabPanel(skill, video, idx);
        }
      } else {
        video.completed = false;
        await idbPut('skills', skill);
        toast('Marked incomplete.', 'info');
        syncPlayerHeaderAndMeta(skill, video, idx);
        if (state.player.tab === 'videos') renderPlayerTabPanel(skill, video, idx);
      }
    });
    document.querySelectorAll('#playerTabsBar .pill-tab').forEach((b) => b.addEventListener('click', () => {
      switchPlayerTab(b.dataset.tab);
    }));

    renderPlayerTabPanel(skill, video, idx);
    if (isDirectVideo) {
      bindHtml5VideoPersistence(document.getElementById('directVideoEl'), skill, video, idx);
    } else if (!state.player.embedFailed && embedUrl) {
      initYouTubeProgressTracker(skill, video, idx);
    }
  }

  function renderPlayerTabPanel(skill, video, videoIndex) {
    const panel = document.getElementById('playerTabPanel');
    const videoKey = getVideoKey(skill, video, videoIndex);

    /* NOTES TAB */
    if (state.player.tab === 'notes') {
      const words = state.player.notes.trim() ? state.player.notes.trim().split(/\s+/).length : 0;
      panel.innerHTML = `
        <div class="notes-toolbar">
          <div class="notes-tools-left">
            <button class="tool-btn" data-insert="\n## " type="button" title="Heading">H2</button>
            <button class="tool-btn" data-insert="\n• " type="button" title="Bullet Point">• List</button>
            <button class="tool-btn" data-insert="\n★ Key Takeaway: " type="button" title="Key Takeaway">★ Key</button>
            <button class="tool-btn" data-insert="\n---\n" type="button" title="Divider">Line</button>
            ${state.player.previousNotes ? `<button class="tool-btn" id="undoAiNotesBtn" type="button" title="Restore previous notes">${ICONS.undo} Undo</button>` : ''}
          </div>
          <div class="notes-tools-right">
            <span class="save-status" id="notesSaveStatus">● Saved</span>
            <button class="tool-btn" id="exportNoteMdBtn" type="button" title="Download note as Markdown">${ICONS.download} .md</button>
          </div>
        </div>
        <textarea class="textarea copy-editor" id="notesArea" rows="13" placeholder="Write your lecture-copy notes here... Auto-saves offline to IndexedDB.">${escapeHtml(state.player.notes)}</textarea>
        <div class="notes-meta-bar">
          <span id="notesWordCount">${words} word${words === 1 ? '' : 's'} · ${state.player.notes.length} chars</span>
          <button class="tool-btn" id="toggleTranscriptBtn" type="button">${state.player.showTranscript ? 'Hide Transcript' : '+ Transcript / Captions'}</button>
        </div>
        ${state.player.showTranscript ? `
          <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
            <label class="field-label" for="transcriptArea" style="margin-top:0">Saved Transcript (used as context for AI notes &amp; DPP)</label>
            <textarea class="textarea mono-area" id="transcriptArea" rows="5" placeholder="Paste YouTube transcript or captions here...">${escapeHtml(state.player.transcript)}</textarea>
          </div>
        ` : ''}
      `;

      const notesArea = document.getElementById('notesArea');
      const statusEl = document.getElementById('notesSaveStatus');
      const countEl = document.getElementById('notesWordCount');

      const persistNotes = () => {
        statusEl.textContent = '● Saving...';
        statusEl.classList.add('is-saving');
        clearTimeout(state.notesSaveTimer);
        state.notesSaveTimer = setTimeout(async () => {
          await idbPut('notes', { videoKey, text: state.player.notes, previousText: state.player.previousNotes, updatedAt: Date.now() });
          statusEl.textContent = '● Saved';
          statusEl.classList.remove('is-saving');
          refreshAllStores().catch(() => {});
        }, 320);
      };

      notesArea.addEventListener('input', (e) => {
        state.player.notes = e.target.value;
        const w = state.player.notes.trim() ? state.player.notes.trim().split(/\s+/).length : 0;
        countEl.textContent = `${w} word${w === 1 ? '' : 's'} · ${state.player.notes.length} chars`;
        persistNotes();
      });

      panel.querySelectorAll('[data-insert]').forEach((btn) => btn.addEventListener('click', () => {
        const val = btn.dataset.insert;
        const start = notesArea.selectionStart ?? notesArea.value.length;
        const end = notesArea.selectionEnd ?? notesArea.value.length;
        notesArea.value = notesArea.value.slice(0, start) + val + notesArea.value.slice(end);
        notesArea.focus();
        notesArea.selectionStart = notesArea.selectionEnd = start + val.length;
        state.player.notes = notesArea.value;
        persistNotes();
      }));

      document.getElementById('undoAiNotesBtn')?.addEventListener('click', async () => {
        const temp = state.player.notes;
        state.player.notes = state.player.previousNotes;
        state.player.previousNotes = temp;
        await idbPut('notes', { videoKey, text: state.player.notes, previousText: state.player.previousNotes, updatedAt: Date.now() });
        toast('Previous notes restored.', 'info');
        renderPlayerTabPanel(skill, video, videoIndex);
      });

      document.getElementById('exportNoteMdBtn')?.addEventListener('click', () => {
        const safe = (video.title || 'lesson').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
        const content = `# ${video.title}\n\n**Skill:** ${skill.name}\n\n${state.player.notes}`;
        downloadText(`${safe}.md`, content, 'text/markdown');
      });

      document.getElementById('toggleTranscriptBtn')?.addEventListener('click', () => {
        state.player.showTranscript = !state.player.showTranscript;
        renderPlayerTabPanel(skill, video, videoIndex);
      });

      document.getElementById('transcriptArea')?.addEventListener('input', async (e) => {
        state.player.transcript = e.target.value;
        await idbPut('transcripts', { videoKey, text: state.player.transcript, updatedAt: Date.now() });
      });
      return;
    }

    /* AI & DPP TAB */
    if (state.player.tab === 'ai') {
      const loadingNotes = state.player.aiLoading === 'notes';
      const loadingDpp = state.player.aiLoading === 'dpp';
      const dppQuestions = state.player.dpp || [];
      const displayedQuestions = state.player.retryWrongOnly
        ? dppQuestions.filter((q, qi) => state.player.dppAnswers[qi] !== q.answerIndex)
        : dppQuestions;

      let dppScoreHtml = '';
      if (state.player.dppSubmitted && dppQuestions.length) {
        const correct = dppQuestions.filter((q, qi) => state.player.dppAnswers[qi] === q.answerIndex).length;
        const wrongCount = dppQuestions.length - correct;
        dppScoreHtml = `
          <div class="dpp-score-banner">
            <span>Score: ${correct}/${dppQuestions.length} (${Math.round((correct / dppQuestions.length) * 100)}%)</span>
            <div class="row-gap">
              ${wrongCount > 0 ? `<button class="btn btn-amber btn-sm" id="saveWrongMistakesBtn" type="button">Save ${wrongCount} Wrong to Mistake Bank</button>` : ''}
              ${wrongCount > 0 ? `<button class="btn btn-secondary btn-sm" id="retryWrongBtn" type="button">${state.player.retryWrongOnly ? 'Show All' : 'Retry Wrong'}</button>` : ''}
            </div>
          </div>
        `;
      }

      panel.innerHTML = `
        <div class="ai-action-grid">
          <button class="btn btn-primary btn-sm" id="analyzeNotesBtn" type="button" ${state.player.aiLoading ? 'disabled' : ''}>
            ${loadingNotes ? '<span class="spinner"></span> Generating...' : `${ICONS.sparkles}<span>Make Copy Notes</span>`}
          </button>
          <button class="btn btn-amber btn-sm" id="generateDppBtn" type="button" ${state.player.aiLoading ? 'disabled' : ''}>
            ${loadingDpp ? '<span class="spinner"></span> Building Quiz...' : `${ICONS.zap}<span>Generate 5-Q DPP</span>`}
          </button>
        </div>

        ${dppQuestions.length ? `
          <div style="margin-bottom:18px;padding-bottom:16px;border-bottom:1px solid var(--border)">
            <div class="row-gap" style="justify-content:space-between;margin-bottom:10px">
              <strong style="font-size:.94rem">Daily Practice Problems (DPP)</strong>
              <button class="tool-btn" id="clearDppBtn" type="button">Clear Quiz</button>
            </div>
            ${dppScoreHtml}
            ${displayedQuestions.map((q) => {
              const qi = dppQuestions.indexOf(q);
              const picked = state.player.dppAnswers[qi];
              return `
                <div class="dpp-card">
                  <p class="dpp-question">${qi + 1}. ${escapeHtml(q.question)}</p>
                  <div class="dpp-options">
                    ${(q.options || []).map((opt, oi) => {
                      let cls = 'dpp-option';
                      if (state.player.dppSubmitted) {
                        if (oi === q.answerIndex) cls += ' correct';
                        else if (picked === oi) cls += ' wrong';
                      } else if (picked === oi) cls += ' selected';
                      return `<button class="${cls}" type="button" data-dpp-q="${qi}" data-dpp-o="${oi}" ${state.player.dppSubmitted ? 'disabled' : ''}><span>${String.fromCharCode(65 + oi)}.</span><span>${escapeHtml(opt)}</span></button>`;
                    }).join('')}
                  </div>
                  ${state.player.dppSubmitted && q.explanation ? `<div class="dpp-explanation"><strong>Why:</strong> ${escapeHtml(q.explanation)}</div>` : ''}
                </div>
              `;
            }).join('')}
            ${!state.player.dppSubmitted ? `<button class="btn btn-green btn-sm" id="submitDppBtn" type="button">${ICONS.check}<span>Submit &amp; Grade DPP (+30 XP)</span></button>` : ''}
          </div>
        ` : ''}

        <div>
          <div class="row-gap" style="justify-content:space-between">
            <strong style="font-size:.94rem">AI Video Tutor</strong>
            ${state.player.chat.length ? `<button class="tool-btn" id="clearVideoChatBtn" type="button">Clear</button>` : ''}
          </div>
          <div class="chip-row">
            <button class="chip" data-tutor-q="Summarize this lesson in 5 crisp bullet points." type="button">5-bullet summary</button>
            <button class="chip" data-tutor-q="Give me one practical exercise to practice right now." type="button">Practice task</button>
            <button class="chip" data-tutor-q="Explain the hardest concept here like I'm a beginner." type="button">ELI5</button>
          </div>
          <div class="chat-log" id="videoChatLog">
            ${state.player.chat.length
              ? state.player.chat.map((m) => `<div class="chat-msg ${m.role}">${m.role === 'assistant' ? renderMiniMarkdown(m.text) : escapeHtml(m.text)}</div>`).join('')
              : `<div class="chat-empty">Ask anything about "${escapeHtml(video.title)}" — saved offline to this lesson.</div>`}
            ${state.player.chatLoading ? `<div class="chat-msg assistant"><div class="typing-dots"><span></span><span></span><span></span></div></div>` : ''}
          </div>
          <div class="chat-input-row">
            <input class="input" id="videoChatInput" type="text" placeholder="Ask a question about this video..." ${state.player.chatLoading ? 'disabled' : ''} />
            <button class="btn btn-primary btn-sm" id="sendVideoChatBtn" type="button" ${state.player.chatLoading ? 'disabled' : ''}>${ICONS.send}</button>
          </div>
        </div>
      `;

      const chatLog = document.getElementById('videoChatLog');
      if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;

      document.getElementById('analyzeNotesBtn')?.addEventListener('click', () => requireGeminiKey(async () => {
        const ytUrl = video.videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}` : null;
        if (!ytUrl && !state.player.transcript.trim()) return toast('No video ID or transcript found.', 'error');
        state.player.aiLoading = 'notes';
        renderPlayerTabPanel(skill, video, videoIndex);
        try {
          const ctx = state.player.transcript.trim() ? `\n\nTranscript context:\n${state.player.transcript.slice(0, 12000)}` : '';
          const out = await callGemini(
            `Create clean, structured lecture-copy notes for "${video.title}" in skill "${skill.name}". Use clear headings, bullet points, key definitions, and 3 quick revision takeaways.${ctx}`,
            null,
            state.player.transcript.trim() ? null : ytUrl
          );
          state.player.previousNotes = state.player.notes;
          state.player.notes = out;
          await idbPut('notes', { videoKey, text: out, previousText: state.player.previousNotes, updatedAt: Date.now() });
          await refreshAllStores();
          state.player.aiLoading = '';
          toast('Lecture-copy notes generated! (Undo available)', 'success');
          switchPlayerTab('notes');
        } catch (err) {
          state.player.aiLoading = '';
          toast(err.message, 'error');
          renderPlayerTabPanel(skill, video, videoIndex);
        }
      }));

      document.getElementById('generateDppBtn')?.addEventListener('click', () => requireGeminiKey(async () => {
        const ytUrl = video.videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}` : null;
        state.player.aiLoading = 'dpp';
        renderPlayerTabPanel(skill, video, videoIndex);
        try {
          const ctx = state.player.transcript.trim() ? `\n\nTranscript:\n${state.player.transcript.slice(0, 10000)}` : '';
          const prompt = `Generate exactly 5 multiple-choice practice questions (DPP) for the lesson "${video.title}" (skill: "${skill.name}").${ctx}\nReturn ONLY a JSON array of objects with schema: [{"question":"string","options":["A","B","C","D"],"answerIndex":0,"explanation":"string"}]`;
          const raw = await callGemini(prompt, null, state.player.transcript.trim() ? null : ytUrl, 'application/json');
          const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
          const parsed = JSON.parse(cleaned);
          if (!Array.isArray(parsed) || !parsed.length) throw new Error('Could not parse DPP questions.');
          state.player.dpp = parsed.slice(0, 5);
          state.player.dppAnswers = {};
          state.player.dppSubmitted = false;
          state.player.retryWrongOnly = false;
          state.player.aiLoading = '';
          toast('5-question DPP ready! Test your mastery.', 'success');
          renderPlayerTabPanel(skill, video, videoIndex);
        } catch (err) {
          state.player.aiLoading = '';
          toast(err.message, 'error');
          renderPlayerTabPanel(skill, video, videoIndex);
        }
      }));

      panel.querySelectorAll('[data-dpp-q]').forEach((btn) => btn.addEventListener('click', () => {
        state.player.dppAnswers[Number(btn.dataset.dppQ)] = Number(btn.dataset.dppO);
        renderPlayerTabPanel(skill, video, videoIndex);
      }));

      document.getElementById('submitDppBtn')?.addEventListener('click', (e) => {
        const answered = Object.keys(state.player.dppAnswers).length;
        if (answered < dppQuestions.length) {
          return toast(`Please answer all ${dppQuestions.length} questions (${answered} answered).`, 'warning');
        }
        state.player.dppSubmitted = true;
        const correct = dppQuestions.filter((q, qi) => state.player.dppAnswers[qi] === q.answerIndex).length;
        awardXp(30, 'dpp', e.currentTarget);
        if (correct === dppQuestions.length) {
          spawnConfetti(e.currentTarget);
          toast(`Perfect score ${correct}/${dppQuestions.length}! +30 XP`, 'success');
        } else {
          toast(`Graded: ${correct}/${dppQuestions.length}. Save wrong answers to Mistake Bank!`, 'info');
        }
        renderPlayerTabPanel(skill, video, videoIndex);
      });

      document.getElementById('saveWrongMistakesBtn')?.addEventListener('click', async () => {
        const wrong = dppQuestions.filter((q, qi) => state.player.dppAnswers[qi] !== q.answerIndex);
        for (const q of wrong) {
          await idbPut('mistakes', {
            id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            skillName: skill.name,
            lessonTitle: video.title,
            question: q.question,
            answer: `${q.options?.[q.answerIndex] || ''}${q.explanation ? `\n\n${q.explanation}` : ''}`,
            intervalIdx: 0,
            dueDate: addDaysKey(SR_INTERVALS_DAYS[0]),
            mastered: false,
            createdAt: Date.now()
          });
        }
        await refreshAllStores();
        toast(`Saved ${wrong.length} mistake${wrong.length === 1 ? '' : 's'} for spaced repetition.`, 'success');
      });

      document.getElementById('retryWrongBtn')?.addEventListener('click', () => {
        state.player.retryWrongOnly = !state.player.retryWrongOnly;
        renderPlayerTabPanel(skill, video, videoIndex);
      });

      document.getElementById('clearDppBtn')?.addEventListener('click', () => {
        state.player.dpp = null;
        state.player.dppAnswers = {};
        state.player.dppSubmitted = false;
        renderPlayerTabPanel(skill, video, videoIndex);
      });

      const sendTutorMsg = (msg) => {
        const q = (msg || '').trim();
        if (!q || state.player.chatLoading) return;
        requireGeminiKey(async () => {
          state.player.chat.push({ role: 'user', text: q });
          state.player.chatLoading = true;
          await idbPut('chats', { videoKey, messages: state.player.chat, updatedAt: Date.now() });
          renderPlayerTabPanel(skill, video, videoIndex);
          try {
            const ytUrl = video.videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}` : null;
            const ctx = state.player.transcript.trim() ? `\nTranscript:\n${state.player.transcript.slice(0, 8000)}` : '';
            const reply = await callGemini(
              `You are an encouraging tutor for the lesson "${video.title}" in skill "${skill.name}". Keep answers concise, clear, and actionable.${ctx}\n\nStudent question: ${q}`,
              null,
              state.player.transcript.trim() ? null : ytUrl
            );
            state.player.chat.push({ role: 'assistant', text: reply });
            await idbPut('chats', { videoKey, messages: state.player.chat, updatedAt: Date.now() });
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            state.player.chatLoading = false;
            renderPlayerTabPanel(skill, video, videoIndex);
          }
        });
      };

      document.getElementById('sendVideoChatBtn')?.addEventListener('click', () => sendTutorMsg(document.getElementById('videoChatInput')?.value));
      document.getElementById('videoChatInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendTutorMsg(e.target.value);
        }
      });
      panel.querySelectorAll('[data-tutor-q]').forEach((c) => c.addEventListener('click', () => sendTutorMsg(c.dataset.tutorQ)));
      document.getElementById('clearVideoChatBtn')?.addEventListener('click', async () => {
        state.player.chat = [];
        await idbPut('chats', { videoKey, messages: [], updatedAt: Date.now() });
        renderPlayerTabPanel(skill, video, videoIndex);
      });
      return;
    }

    /* VIDEOS TAB */
    const lq = state.player.lessonQuery.trim().toLowerCase();
    const lf = state.player.lessonFilter;
    const filteredVids = skill.videos.map((v, i) => ({ v, i })).filter(({ v }) => {
      if (lq && !v.title.toLowerCase().includes(lq)) return false;
      if (lf === 'remaining' && (v.completed || v.skipped)) return false;
      if (lf === 'done' && !(v.completed || v.skipped)) return false;
      return true;
    });

    panel.innerHTML = `
      <div class="row-gap" style="margin-bottom:10px">
        <div class="search-wrap" style="flex:1">
          ${ICONS.search}
          <input class="input" id="lessonSearchInput" type="search" placeholder="Filter lessons..." value="${escapeHtml(state.player.lessonQuery)}" />
        </div>
        <select class="select" id="lessonStatusFilter" style="width:auto">
          <option value="all" ${lf === 'all' ? 'selected' : ''}>All</option>
          <option value="remaining" ${lf === 'remaining' ? 'selected' : ''}>Remaining</option>
          <option value="done" ${lf === 'done' ? 'selected' : ''}>Done</option>
        </select>
        <button class="btn btn-secondary btn-sm" id="toggleAppendBoxBtn" type="button">${ICONS.plus}<span>Add</span></button>
      </div>

      ${state.player.showAppendBox ? `
        <div style="margin-bottom:12px;padding:12px;background:var(--bg);border:1px solid var(--border);border-radius:12px">
          <textarea class="textarea mono-area" id="appendVideoInput" rows="3" placeholder="Paste CSV rows, Markdown [Title](URL), or URLs..."></textarea>
          <button class="btn btn-primary btn-sm" id="appendVideoBtn" style="margin-top:8px" type="button">Append Videos</button>
        </div>
      ` : ''}

      <div class="chapter-list">
        ${filteredVids.length ? filteredVids.map(({ v, i }) => `
          <div class="chapter-item ${i === videoIndex ? 'active' : ''} ${v.completed ? 'is-done' : ''}">
            <div class="chapter-left">
              <button class="chapter-check ${v.completed ? 'checked' : (v.skipped ? 'skipped' : '')}" type="button" data-toggle-done="${i}" title="Toggle complete">
                ${v.completed ? ICONS.check : (v.skipped ? '–' : '')}
              </button>
              <div style="min-width:0">
                <div class="chapter-title">${v.order ? `${v.order}. ` : `${i + 1}. `}${escapeHtml(v.title)}</div>
                <div class="skill-meta">${[v.duration, v.published, v.skipped ? 'Skipped' : ''].filter(Boolean).join(' · ') || 'Lesson'}</div>
              </div>
            </div>
            <div class="chapter-actions">
              <button class="btn ${i === videoIndex ? 'btn-primary' : 'btn-secondary'} btn-sm" data-play="${i}" type="button">${i === videoIndex ? 'Playing' : 'Play'}</button>
              ${skill.videos.length > 1 ? `<button class="icon-btn btn-sm" data-remove-vid="${i}" type="button" title="Remove lesson">${ICONS.trash}</button>` : ''}
            </div>
          </div>
        `).join('') : `<div class="chat-empty">No lessons match your filter.</div>`}
      </div>
    `;

    document.getElementById('lessonSearchInput')?.addEventListener('input', (e) => {
      state.player.lessonQuery = e.target.value;
      renderPlayerTabPanel(skill, video, videoIndex);
      const inp = document.getElementById('lessonSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.getElementById('lessonStatusFilter')?.addEventListener('change', (e) => {
      state.player.lessonFilter = e.target.value;
      renderPlayerTabPanel(skill, video, videoIndex);
    });
    document.getElementById('toggleAppendBoxBtn')?.addEventListener('click', () => {
      state.player.showAppendBox = !state.player.showAppendBox;
      renderPlayerTabPanel(skill, video, videoIndex);
    });
    document.getElementById('appendVideoBtn')?.addEventListener('click', async () => {
      const entries = parseLinesToUniqueVideos(document.getElementById('appendVideoInput').value.split(/\r?\n/));
      if (!entries.length) return toast('No valid entries detected.', 'error');
      const existingIds = new Set(skill.videos.map((v) => v.videoId || (v.playlistId ? `pl:${v.playlistId}` : '')));
      const fresh = entries.filter((e) => !existingIds.has(e.videoId || (e.playlistId ? `pl:${e.playlistId}` : '')));
      skill.videos = skill.videos.filter((v) => !v.isPlaylistPlaceholder).concat(fresh);
      await idbPut('skills', skill);
      toast(`Appended ${fresh.length} new lesson(s).`, 'success');
      state.player.showAppendBox = false;
      syncPlayerHeaderAndMeta(skill, video, videoIndex);
      renderPlayerTabPanel(skill, video, videoIndex);
    });
    panel.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => openPlayer(skill.id, Number(b.dataset.play))));
    panel.querySelectorAll('[data-toggle-done]').forEach((b) => b.addEventListener('click', async (e) => {
      const ti = Number(b.dataset.toggleDone);
      const tv = skill.videos[ti];
      if (!tv) return;
      tv.completed = !tv.completed;
      if (tv.completed) {
        tv.skipped = false;
        clearVideoTime(getProgressStorageId(skill, tv, ti));
        awardXp(50, 'video', e.currentTarget);
        toast('Lesson complete! +50 XP', 'success');
      }
      await idbPut('skills', skill);
      syncPlayerHeaderAndMeta(skill, video, videoIndex);
      renderPlayerTabPanel(skill, video, videoIndex);
    }));
    panel.querySelectorAll('[data-remove-vid]').forEach((b) => b.addEventListener('click', async () => {
      const ri = Number(b.dataset.removeVid);
      const ok = await confirmAction('Remove Lesson?', `Remove "${skill.videos[ri]?.title}" from this skill?`, 'Remove');
      if (!ok) return;
      skill.videos.splice(ri, 1);
      await idbPut('skills', skill);
      openPlayer(skill.id, Math.max(0, Math.min(videoIndex, skill.videos.length - 1)));
    }));
  }

  /* ---------- Mistake Bank View ---------- */
  function renderMistakesView(container) {
    const today = todayKey();
    const dueCount = state.mistakes.filter((m) => !m.mastered && (!m.dueDate || m.dueDate <= today)).length;
    const masteredCount = state.mistakes.filter((m) => m.mastered).length;
    const upcomingCount = state.mistakes.length - dueCount - masteredCount;

    const filtered = state.mistakes.filter((m) => {
      if (state.mistakeFilter === 'due') return !m.mastered && (!m.dueDate || m.dueDate <= today);
      if (state.mistakeFilter === 'upcoming') return !m.mastered && m.dueDate > today;
      if (state.mistakeFilter === 'mastered') return Boolean(m.mastered);
      return true;
    });

    container.innerHTML = `
      <div class="section-header">
        <h2>Mistake Bank <span class="count-pill">${state.mistakes.length}</span></h2>
        <button class="btn btn-primary btn-sm" id="toggleAddMistakeBtn" type="button">${ICONS.plus}<span>${state.showAddMistakeForm ? 'Close Form' : 'Add Mistake'}</span></button>
      </div>

      ${state.showAddMistakeForm ? `
        <form class="card" id="addMistakeForm" style="margin-bottom:18px;animation:cardRise .25s ease both">
          <h3 style="margin:0 0 12px;font-size:1rem">Log a Concept or Question to Review</h3>
          <div class="mistake-form-grid">
            <div>
              <label class="field-label" for="mSkillInput" style="margin-top:0">Skill / Topic</label>
              <input class="input" id="mSkillInput" type="text" list="skillsDatalist" placeholder="e.g., Python Basics" />
              <datalist id="skillsDatalist">${state.skills.map((s) => `<option value="${escapeHtml(s.name)}"></option>`).join('')}</datalist>
            </div>
            <div>
              <label class="field-label" for="mLessonInput" style="margin-top:0">Lesson / Source (Optional)</label>
              <input class="input" id="mLessonInput" type="text" placeholder="e.g., Loops & List Comprehensions" />
            </div>
          </div>
          <label class="field-label" for="mQuestionInput">Question / Prompt</label>
          <textarea class="textarea" id="mQuestionInput" rows="2" placeholder="What tripped you up?" required></textarea>
          <label class="field-label" for="mAnswerInput">Correct Answer / Explanation</label>
          <textarea class="textarea" id="mAnswerInput" rows="3" placeholder="Write the clear takeaway so Future You nails it..." required></textarea>
          <div class="modal-footer">
            <button class="btn btn-secondary btn-sm" id="cancelMistakeBtn" type="button">Cancel</button>
            <button class="btn btn-primary btn-sm" type="submit">Save to Review Queue</button>
          </div>
        </form>
      ` : ''}

      <div class="pill-tabs" style="max-width:520px">
        <button class="pill-tab ${state.mistakeFilter === 'due' ? 'active' : ''}" data-mf="due" type="button">Due (${dueCount})</button>
        <button class="pill-tab ${state.mistakeFilter === 'upcoming' ? 'active' : ''}" data-mf="upcoming" type="button">Upcoming (${upcomingCount})</button>
        <button class="pill-tab ${state.mistakeFilter === 'mastered' ? 'active' : ''}" data-mf="mastered" type="button">Mastered (${masteredCount})</button>
        <button class="pill-tab ${state.mistakeFilter === 'all' ? 'active' : ''}" data-mf="all" type="button">All (${state.mistakes.length})</button>
      </div>

      ${filtered.length ? `
        <div style="display:flex;flex-direction:column;gap:14px">
          ${filtered.map((m) => {
            const isDue = !m.mastered && (!m.dueDate || m.dueDate <= today);
            const revealed = state.mistakeRevealed.has(m.id);
            return `
              <article class="mistake-card ${isDue ? 'is-due' : ''} ${m.mastered ? 'is-mastered' : ''}">
                <div class="mistake-top">
                  <div class="row-gap">
                    ${m.skillName ? `<span class="badge badge-primary">${escapeHtml(m.skillName)}</span>` : ''}
                    ${m.mastered ? `<span class="badge badge-mastered">✓ Mastered</span>` : (isDue ? `<span class="badge badge-due">Due Today</span>` : `<span class="badge">Due ${escapeHtml(m.dueDate)}</span>`)}
                  </div>
                  <button class="icon-btn btn-sm" data-del-mistake="${escapeHtml(m.id)}" type="button" title="Delete">${ICONS.trash}</button>
                </div>
                <div style="font-weight:700;font-size:.96rem;line-height:1.45">${escapeHtml(m.question)}</div>
                ${m.lessonTitle ? `<div class="skill-meta">From: ${escapeHtml(m.lessonTitle)}</div>` : ''}
                ${revealed ? `
                  <div class="mistake-answer-box">${escapeHtml(m.answer).replace(/\n/g, '<br />')}</div>
                  <div class="sr-bar">
                    <button class="btn btn-danger btn-sm" data-sr="${escapeHtml(m.id)}" data-days="1" type="button">Again (1d)</button>
                    <button class="btn btn-secondary btn-sm" data-sr="${escapeHtml(m.id)}" data-days="3" type="button">Hard (3d)</button>
                    <button class="btn btn-primary btn-sm" data-sr="${escapeHtml(m.id)}" data-days="7" type="button">Good (7d)</button>
                    <button class="btn btn-green btn-sm" data-sr="${escapeHtml(m.id)}" data-days="master" type="button">${ICONS.check} Mastered (+15 XP)</button>
                  </div>
                ` : `
                  <div><button class="btn btn-secondary btn-sm" data-reveal="${escapeHtml(m.id)}" type="button">${ICONS.eye}<span>Reveal Answer</span></button></div>
                `}
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.shield}</div>
          <h3>${state.mistakeFilter === 'due' ? 'All caught up!' : 'No mistakes here yet'}</h3>
          <p>Wrong answers from AI DPP quizzes automatically show up here for spaced-repetition review (1 → 3 → 7 → 14 days). Or add any concept manually.</p>
        </div>
      `}
    `;

    document.getElementById('toggleAddMistakeBtn')?.addEventListener('click', () => {
      state.showAddMistakeForm = !state.showAddMistakeForm;
      renderMistakesView(container);
    });
    document.getElementById('cancelMistakeBtn')?.addEventListener('click', () => {
      state.showAddMistakeForm = false;
      renderMistakesView(container);
    });
    document.getElementById('addMistakeForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await idbPut('mistakes', {
        id: `m_${Date.now()}`,
        skillName: document.getElementById('mSkillInput').value.trim(),
        lessonTitle: document.getElementById('mLessonInput').value.trim(),
        question: document.getElementById('mQuestionInput').value.trim(),
        answer: document.getElementById('mAnswerInput').value.trim(),
        intervalIdx: 0,
        dueDate: todayKey(),
        mastered: false,
        createdAt: Date.now()
      });
      state.showAddMistakeForm = false;
      state.mistakeFilter = 'due';
      await refreshAllStores();
      toast('Added to Mistake Bank!', 'success');
      renderMistakesView(container);
    });

    container.querySelectorAll('[data-mf]').forEach((b) => b.addEventListener('click', () => {
      state.mistakeFilter = b.dataset.mf;
      renderMistakesView(container);
    }));
    container.querySelectorAll('[data-reveal]').forEach((b) => b.addEventListener('click', () => {
      state.mistakeRevealed.add(b.dataset.reveal);
      renderMistakesView(container);
    }));
    container.querySelectorAll('[data-sr]').forEach((b) => b.addEventListener('click', async (e) => {
      const m = state.mistakes.find((x) => x.id === b.dataset.sr);
      if (!m) return;
      if (b.dataset.days === 'master') {
        m.mastered = true;
        awardXp(15, 'mistake', e.currentTarget);
        spawnConfetti(e.currentTarget);
        toast('Mistake mastered! +15 XP', 'success');
      } else {
        const d = Number(b.dataset.days);
        m.mastered = false;
        m.dueDate = addDaysKey(d);
        awardXp(5, 'mistake', e.currentTarget);
        toast(`Scheduled review in ${d} day${d === 1 ? '' : 's'}. +5 XP`, 'info');
      }
      state.mistakeRevealed.delete(m.id);
      await idbPut('mistakes', m);
      await refreshAllStores();
      renderMistakesView(container);
    }));
    container.querySelectorAll('[data-del-mistake]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmAction('Delete Mistake?', 'Remove this card permanently from your Mistake Bank?', 'Delete');
      if (!ok) return;
      await idbDelete('mistakes', b.dataset.delMistake);
      await refreshAllStores();
      renderMistakesView(container);
    }));
  }

  /* ---------- Focus Timer ---------- */
  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function setTimerMode(mode, resetRunning = true) {
    if (resetRunning && state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
      state.timer.running = false;
    }
    const preset = TIMER_PRESETS[state.settings.timerPreset] || TIMER_PRESETS['25/5'];
    const mins = preset[mode] || 25;
    state.timer.mode = mode;
    state.timer.totalSec = mins * 60;
    state.timer.remainingSec = mins * 60;
    updateTimerUi();
  }

  function toggleTimer() {
    if (state.timer.running) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
      state.timer.running = false;
      document.title = 'SkillEarn';
      updateTimerUi();
      return;
    }
    state.timer.running = true;
    state.timer.intervalId = setInterval(() => {
      state.timer.remainingSec -= 1;
      if (state.timer.remainingSec <= 0) {
        clearInterval(state.timer.intervalId);
        state.timer.intervalId = null;
        state.timer.running = false;
        document.title = 'SkillEarn';
        playChime();
        if (state.timer.mode === 'focus') {
          awardXp(25, 'session');
          spawnConfetti();
          toast('Focus session complete! +25 XP earned.', 'success');
          setTimerMode('short', false);
        } else {
          toast('Break over! Ready for another focus block.', 'info');
          setTimerMode('focus', false);
        }
        if (state.view === 'timer') renderTimerView(document.getElementById('mainContent'));
        return;
      }
      updateTimerUi();
    }, 1000);
    updateTimerUi();
  }

  function updateTimerUi() {
    const badge = document.getElementById('navTimerBadge');
    if (badge) {
      badge.textContent = formatClock(state.timer.remainingSec);
      badge.classList.toggle('hidden', !state.timer.running);
    }
    if (state.timer.running) {
      document.title = `${formatClock(state.timer.remainingSec)} · ${state.timer.mode === 'focus' ? 'Focus' : 'Break'} · SkillEarn`;
    }
    const readout = document.getElementById('timerReadout');
    if (!readout) return;
    readout.textContent = formatClock(state.timer.remainingSec);
    const ring = document.getElementById('timerRingFg');
    if (ring) {
      const circ = 2 * Math.PI * 106;
      const pct = state.timer.totalSec ? (1 - state.timer.remainingSec / state.timer.totalSec) : 0;
      ring.style.strokeDasharray = String(circ);
      ring.style.strokeDashoffset = String(circ * (1 - pct));
      ring.classList.toggle('is-break', state.timer.mode !== 'focus');
    }
    const wrap = document.getElementById('timerRingWrap');
    if (wrap) wrap.classList.toggle('is-running', state.timer.running);
    const btn = document.getElementById('timerToggleBtn');
    if (btn) btn.innerHTML = state.timer.running ? `${ICONS.pause}<span>Pause</span>` : `${ICONS.play}<span>Start</span>`;
  }

  function renderTimerView(container) {
    const g = state.gamification;
    const modeLabel = state.timer.mode === 'focus' ? 'DEEP FOCUS' : (state.timer.mode === 'short' ? 'SHORT BREAK' : 'LONG BREAK');
    const circ = 2 * Math.PI * 106;
    const pct = state.timer.totalSec ? (1 - state.timer.remainingSec / state.timer.totalSec) : 0;

    container.innerHTML = `
      <div class="timer-layout">
        <section class="card timer-box">
          <div class="pill-tabs" style="width:100%;max-width:420px;margin:0;flex-wrap:nowrap">
            <button class="pill-tab ${state.timer.mode === 'focus' ? 'active' : ''}" data-tmode="focus" type="button">Focus</button>
            <button class="pill-tab ${state.timer.mode === 'short' ? 'active' : ''}" data-tmode="short" type="button">Short Break</button>
            <button class="pill-tab ${state.timer.mode === 'long' ? 'active' : ''}" data-tmode="long" type="button">Long Break</button>
          </div>

          <div class="timer-ring-wrap ${state.timer.running ? 'is-running' : ''}" id="timerRingWrap">
            <svg viewBox="0 0 240 240">
              <defs>
                <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#5A4BDA" />
                  <stop offset="100%" stop-color="#A78BFA" />
                </linearGradient>
              </defs>
              <circle class="timer-ring-bg" cx="120" cy="120" r="106" />
              <circle class="timer-ring-fg ${state.timer.mode !== 'focus' ? 'is-break' : ''}" id="timerRingFg" cx="120" cy="120" r="106" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - pct)}" />
            </svg>
            <div class="timer-center">
              <span class="timer-mode-label">${modeLabel}</span>
              <div class="timer-readout" id="timerReadout">${formatClock(state.timer.remainingSec)}</div>
              <span class="timer-sub">Preset ${escapeHtml(state.settings.timerPreset)} · +25 XP</span>
            </div>
          </div>

          <div class="row-gap" style="justify-content:center">
            <button class="btn btn-primary btn-lg" id="timerToggleBtn" type="button">${state.timer.running ? `${ICONS.pause}<span>Pause</span>` : `${ICONS.play}<span>Start</span>`}</button>
            <button class="btn btn-secondary" id="timerResetBtn" type="button" title="Reset">${ICONS.reset}<span>Reset</span></button>
            <button class="btn btn-secondary" id="timerSkipBtn" type="button" title="Switch Mode">${ICONS.skip}</button>
          </div>
          <p class="field-hint">Press <code>Space</code> to start or pause. Timer keeps running while you study videos!</p>
        </section>

        <aside style="display:flex;flex-direction:column;gap:16px">
          <div class="card">
            <h3 style="margin:0 0 10px;font-size:1rem">Presets</h3>
            <div class="chip-row">
              ${Object.keys(TIMER_PRESETS).map((p) => `<button class="chip ${state.settings.timerPreset === p ? 'active' : ''}" data-preset="${p}" type="button">${p}</button>`).join('')}
            </div>
            <p class="field-hint">Focus / Short Break minutes. Long break scales automatically.</p>
          </div>
          <div class="card">
            <h3 style="margin:0 0 12px;font-size:1rem">Session Stats</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
              <div class="portfolio-skill-row"><div class="kpi-value">${g.completedSessions || 0}</div><div class="kpi-label">Completed Blocks</div></div>
              <div class="portfolio-skill-row"><div class="kpi-value">${(g.completedSessions || 0) * 25}</div><div class="kpi-label">Focus XP Earned</div></div>
            </div>
          </div>
        </aside>
      </div>
    `;

    container.querySelectorAll('[data-tmode]').forEach((b) => b.addEventListener('click', () => {
      setTimerMode(b.dataset.tmode, true);
      renderTimerView(container);
    }));
    container.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
      state.settings.timerPreset = b.dataset.preset;
      saveJson(LS_KEYS.SETTINGS, state.settings);
      setTimerMode(state.timer.mode, true);
      renderTimerView(container);
    }));
    document.getElementById('timerToggleBtn')?.addEventListener('click', toggleTimer);
    document.getElementById('timerResetBtn')?.addEventListener('click', () => setTimerMode(state.timer.mode, true));
    document.getElementById('timerSkipBtn')?.addEventListener('click', () => {
      setTimerMode(state.timer.mode === 'focus' ? 'short' : 'focus', true);
      renderTimerView(container);
    });
  }

  /* ---------- Portfolio Builder & Exporter ---------- */
  async function buildPortfolioMarkdown(filterSkillId = null, includeNotes = true) {
    const g = state.gamification;
    const skills = filterSkillId && filterSkillId !== 'all'
      ? state.skills.filter((s) => s.id === filterSkillId)
      : state.skills;
    const notesMap = new Map();
    if (includeNotes) {
      const allNotes = await idbGetAll('notes');
      allNotes.forEach((n) => notesMap.set(n.videoKey, n.text || ''));
    }

    const lines = [
      '# SkillEarn — Proof-of-Work Portfolio',
      '',
      `> Generated on ${new Date().toLocaleDateString()} · Total XP: **${g.xp || 0}** · Streak: **${g.streak || 0} days** · Lessons Completed: **${g.completedVideos || 0}** · Focus Sessions: **${g.completedSessions || 0}**`,
      ''
    ];

    if (!skills.length) {
      lines.push('_No skills tracked yet. Add a playlist in SkillEarn to generate your report._');
      return lines.join('\n');
    }

    for (const s of skills) {
      const pct = computeSkillProgress(s);
      const done = s.videos.filter((v) => v.completed).length;
      const dur = formatTotalDuration(s.videos);
      lines.push(`## ${s.name} — ${pct}% Complete`);
      lines.push(`- **Progress:** ${done}/${s.videos.length} lessons completed${dur ? ` · Total duration: ${dur}` : ''}`);
      if (s.playlistUrl) lines.push(`- **Playlist:** ${s.playlistUrl}`);
      lines.push('');
      s.videos.forEach((v, i) => {
        const mark = v.completed ? '[x]' : (v.skipped ? '[-]' : '[ ]');
        const link = v.videoId
          ? ` (https://youtu.be/${v.videoId})`
          : (v.playlistId ? ` (https://www.youtube.com/playlist?list=${v.playlistId})` : '');
        lines.push(`- ${mark} **${i + 1}. ${v.title}**${v.duration ? ` · \`${v.duration}\`` : ''}${link}`);
        if (includeNotes) {
          const noteText = (notesMap.get(getVideoKey(s, v, i)) || '').trim();
          if (noteText) {
            const snippet = noteText.slice(0, 280).replace(/\n/g, ' ');
            lines.push(`  - _Notes:_ ${snippet}${noteText.length > 280 ? '...' : ''}`);
          }
        }
      });
      lines.push('');
    }
    return lines.join('\n');
  }

  async function buildPortfolioHtml(filterSkillId = null) {
    const g = state.gamification;
    const skills = filterSkillId && filterSkillId !== 'all'
      ? state.skills.filter((s) => s.id === filterSkillId)
      : state.skills;
    const skillBlocks = skills.map((s) => {
      const pct = computeSkillProgress(s);
      const rows = s.videos.map((v, i) => `<li>${v.completed ? '✅' : (v.skipped ? '⏭️' : '⬜')} ${i + 1}. <strong>${escapeHtml(v.title)}</strong>${v.duration ? ` <span>(${escapeHtml(v.duration)})</span>` : ''}</li>`).join('');
      return `<section class="card"><h2>${escapeHtml(s.name)} <span>${pct}%</span></h2><div class="bar"><div style="width:${pct}%"></div></div><ul>${rows}</ul></section>`;
    }).join('');
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>SkillEarn Portfolio</title><style>
      body{font-family:system-ui,-apple-system,sans-serif;background:#F4F6FB;color:#0F172A;max-width:860px;margin:0 auto;padding:32px 20px;line-height:1.55}
      header{background:linear-gradient(135deg,#1E1B4B,#5A4BDA);color:#fff;padding:28px;border-radius:18px;margin-bottom:22px}
      h1{margin:0 0 8px} .stats{display:flex;flex-wrap:wrap;gap:12px;margin-top:12px}
      .stat{background:rgba(255,255,255,.16);padding:8px 14px;border-radius:999px;font-weight:700;font-size:.88rem}
      .card{background:#fff;border:1px solid #E2E6F0;border-radius:16px;padding:20px;margin-bottom:16px}
      h2{display:flex;justify-content:space-between;margin:0 0 10px;font-size:1.15rem} h2 span{color:#5A4BDA}
      .bar{height:9px;background:#E2E6F0;border-radius:999px;overflow:hidden;margin-bottom:12px}
      .bar div{height:100%;background:linear-gradient(90deg,#5A4BDA,#10B981)}
      ul{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px;font-size:.92rem}
      ul span{color:#64748B;font-size:.84rem}
      @media print{body{background:#fff;padding:0}.card{break-inside:avoid}}
    </style></head><body><header><h1>SkillEarn Proof-of-Work Portfolio</h1><p>Generated on ${new Date().toLocaleDateString()}</p><div class="stats"><span class="stat">⚡ ${g.xp || 0} XP</span><span class="stat">🔥 ${g.streak || 0}d Streak</span><span class="stat">🎬 ${g.completedVideos || 0} Lessons</span><span class="stat">⏱ ${g.completedSessions || 0} Focus Blocks</span></div></header>${skillBlocks || '<p>No skills added yet.</p>'}</body></html>`;
  }

  async function renderPortfolioView(container) {
    const g = state.gamification;
    const md = await buildPortfolioMarkdown(state.portfolioFilterSkillId, state.portfolioIncludeNotes);
    const totalLessons = state.skills.reduce((a, s) => a + s.videos.length, 0);
    const doneLessons = state.skills.reduce((a, s) => a + s.videos.filter((v) => v.completed).length, 0);

    container.innerHTML = `
      <div class="section-header">
        <h2>Proof-of-Work Portfolio</h2>
        <div class="row-gap">
          <button class="btn btn-primary btn-sm" id="pvCopyMdBtn" type="button">${ICONS.copy}<span>Copy Markdown</span></button>
          <button class="btn btn-secondary btn-sm" id="pvDlMdBtn" type="button">${ICONS.download}<span>.md</span></button>
          <button class="btn btn-secondary btn-sm" id="pvDlHtmlBtn" type="button">${ICONS.download}<span>HTML Report</span></button>
          <button class="btn btn-secondary btn-sm" id="pvPrintBtn" type="button">Print / PDF</button>
        </div>
      </div>

      <section class="stats-strip">
        <div class="kpi-card"><div class="kpi-icon indigo">${ICONS.zap}</div><div><div class="kpi-value">${g.xp || 0}</div><div class="kpi-label">Total XP</div></div></div>
        <div class="kpi-card"><div class="kpi-icon green">${ICONS.check}</div><div><div class="kpi-value">${doneLessons}/${totalLessons}</div><div class="kpi-label">Lessons Completed</div></div></div>
        <div class="kpi-card"><div class="kpi-icon amber">${ICONS.edit}</div><div><div class="kpi-value">${state.notesCount}</div><div class="kpi-label">Notes Written</div></div></div>
        <div class="kpi-card"><div class="kpi-icon indigo">${ICONS.clock}</div><div><div class="kpi-value">${g.completedSessions || 0}</div><div class="kpi-label">Focus Sessions</div></div></div>
      </section>

      <div class="card" style="margin-bottom:18px">
        <div class="row-gap" style="justify-content:space-between;margin-bottom:12px">
          <select class="select" id="portfolioSkillSelect" style="max-width:280px">
            <option value="all" ${state.portfolioFilterSkillId === 'all' ? 'selected' : ''}>All Skills (${state.skills.length})</option>
            ${state.skills.map((s) => `<option value="${escapeHtml(s.id)}" ${state.portfolioFilterSkillId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
          </select>
          <label class="row-gap" style="font-size:.86rem;cursor:pointer">
            <input type="checkbox" id="portfolioNotesToggle" ${state.portfolioIncludeNotes ? 'checked' : ''} />
            <span>Include lecture notes excerpts</span>
          </label>
        </div>
        <div class="portfolio-preview-grid">
          ${state.skills
            .filter((s) => state.portfolioFilterSkillId === 'all' || s.id === state.portfolioFilterSkillId)
            .map((s) => {
              const pct = computeSkillProgress(s);
              return `<div class="portfolio-skill-row"><div class="skill-card-top"><strong>${escapeHtml(s.name)}</strong><span class="skill-pct-badge">${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><span class="skill-meta">${s.videos.filter((v) => v.completed).length}/${s.videos.length} lessons completed</span></div>`;
            }).join('') || '<p class="field-hint">Add skills to preview your portfolio cards.</p>'}
        </div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 10px;font-size:.98rem">Markdown Source</h3>
        <textarea class="textarea mono-area" id="portfolioPageOutput" rows="14" readonly>${escapeHtml(md)}</textarea>
      </div>
    `;

    document.getElementById('portfolioSkillSelect')?.addEventListener('change', (e) => {
      state.portfolioFilterSkillId = e.target.value;
      renderPortfolioView(container);
    });
    document.getElementById('portfolioNotesToggle')?.addEventListener('change', (e) => {
      state.portfolioIncludeNotes = e.target.checked;
      renderPortfolioView(container);
    });
    document.getElementById('pvCopyMdBtn')?.addEventListener('click', () => copyToClipboard(md, 'Portfolio Markdown copied!'));
    document.getElementById('pvDlMdBtn')?.addEventListener('click', () => downloadText('skillearn-portfolio.md', md, 'text/markdown'));
    document.getElementById('pvDlHtmlBtn')?.addEventListener('click', async () => {
      const html = await buildPortfolioHtml(state.portfolioFilterSkillId);
      downloadText('skillearn-portfolio.html', html, 'text/html');
      toast('Styled HTML portfolio downloaded.', 'success');
    });
    document.getElementById('pvPrintBtn')?.addEventListener('click', () => window.print());
  }

  async function openPortfolioModal(skillId = null) {
    state.portfolioFilterSkillId = skillId || 'all';
    document.getElementById('portfolioOutput').value = await buildPortfolioMarkdown(skillId, true);
    document.getElementById('portfolioModal').classList.remove('hidden');
  }

  /* ---------- Settings View ---------- */
  async function renderSettingsView(container) {
    const s = state.settings;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    container.innerHTML = `
      <div class="settings-grid">
        <section class="card">
          <h3 style="margin:0 0 4px">AI Configuration (BYOK)</h3>
          <p class="field-hint" style="margin-top:0">Your Gemini API key stays strictly inside your browser's <code>localStorage</code>.</p>
          <label class="field-label" for="settingsGeminiKey">Gemini API Key</label>
          <div class="key-input-wrap">
            <input class="input mono-area" id="settingsGeminiKey" type="password" value="${escapeHtml(getGeminiKey())}" placeholder="AIza..." autocomplete="off" />
            <button class="icon-btn" id="toggleKeyVisBtn" type="button" title="Show/Hide Key">${ICONS.eye}</button>
          </div>
          <label class="field-label" for="settingsModelSelect">Gemini Model</label>
          <select class="select" id="settingsModelSelect">
            <option value="gemini-2.5-flash" ${s.geminiModel === 'gemini-2.5-flash' ? 'selected' : ''}>gemini-2.5-flash (Recommended)</option>
            <option value="gemini-2.5-flash-lite" ${s.geminiModel === 'gemini-2.5-flash-lite' ? 'selected' : ''}>gemini-2.5-flash-lite (Fastest)</option>
            <option value="gemini-3.5-flash-lite" ${s.geminiModel === 'gemini-3.5-flash-lite' ? 'selected' : ''}>gemini-3.5-flash-lite</option>
          </select>
          <div class="row-gap" style="margin-top:16px">
            <button class="btn btn-primary btn-sm" id="saveSettingsBtn" type="button">${ICONS.check}<span>Save AI Settings</span></button>
            <button class="btn btn-secondary btn-sm" id="testKeyBtn" type="button">Test Key</button>
            <button class="btn btn-secondary btn-sm" id="goHelpFromSettingsBtn" type="button">Get Help</button>
          </div>
        </section>

        <section class="card">
          <h3 style="margin:0 0 8px">Study Preferences</h3>
          <label class="field-label" for="dailyGoalInput">Daily XP Goal</label>
          <input class="input" id="dailyGoalInput" type="number" min="50" max="2000" step="25" value="${Number(s.dailyGoalXp) || 200}" />

          <div style="margin-top:10px">
            <div class="switch-row">
              <div><strong>Dark Mode</strong><small>Easier on the eyes during night study</small></div>
              <label class="ios-switch"><input type="checkbox" id="swDarkMode" ${isDark ? 'checked' : ''} /><span class="ios-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><strong>Weekly Streak Freeze</strong><small>Automatically protect one missed day per week</small></div>
              <label class="ios-switch"><input type="checkbox" id="swStreakFreeze" ${s.streakFreeze ? 'checked' : ''} /><span class="ios-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><strong>Autoplay Next Lesson</strong><small>Jump to the next lesson after clicking Mark Done</small></div>
              <label class="ios-switch"><input type="checkbox" id="swAutoplay" ${s.autoplayNext ? 'checked' : ''} /><span class="ios-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><strong>Default to nocookie Embed</strong><small>Prevents YouTube Error 153 on restricted networks</small></div>
              <label class="ios-switch"><input type="checkbox" id="swLowData" ${s.lowDataMode ? 'checked' : ''} /><span class="ios-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><strong>Timer Completion Chime</strong><small>Soft Web Audio bell when a focus block ends</small></div>
              <label class="ios-switch"><input type="checkbox" id="swChime" ${s.soundChime !== false ? 'checked' : ''} /><span class="ios-slider"></span></label>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="row-gap" style="justify-content:space-between;margin-bottom:4px">
            <h3 style="margin:0">Smart Notifications</h3>
            <span class="notif-status-pill ${canSendSystemNotifications() ? 'is-granted' : (typeof Notification !== 'undefined' && Notification.permission === 'denied' ? 'is-denied' : '')}" id="notifStatusPill">
              ${typeof Notification === 'undefined' ? 'Unsupported' : (Notification.permission === 'denied' ? 'OS Blocked' : (canSendSystemNotifications() ? 'Active (Background)' : (isNotificationsEnabled() ? 'Permission Needed' : 'Off')))}
            </span>
          </div>
          <p class="field-hint" style="margin-top:0">Behaves like YouTube &amp; PW — alerts stay <strong>silent while the app is open</strong> and only fire when SkillEarn is in the background.</p>
          <div class="switch-row" style="margin-top:6px">
            <div><strong>Enable Smart Notifications</strong><small>Requires both this toggle ON and OS permission granted</small></div>
            <label class="ios-switch"><input type="checkbox" id="swNotificationsEnabled" ${isNotificationsEnabled() && typeof Notification !== 'undefined' && Notification.permission === 'granted' ? 'checked' : ''} /><span class="ios-slider"></span></label>
          </div>
          <label class="field-label" for="dailyGoalTimeInput">Daily Goal Reminder Time (repeats up to 4×/day until done)</label>
          <input class="input" id="dailyGoalTimeInput" type="time" value="${escapeHtml(s.dailyGoalTime || '18:00')}" />
          <ul class="notif-schedule-list">
            <li>🎯 Daily goal reminder: <strong>${escapeHtml(s.dailyGoalTime || '18:00')}</strong> (up to 4×/day, ~2h apart)</li>
            <li>⚠️ Streak warning: <strong>7:00 PM</strong> if today's lecture isn't completed</li>
            <li>✅ Pending To-Do alert: <strong>8:00 PM</strong> if any task is still unchecked</li>
            <li>🔁 Mistake Bank revision: <strong>Every Sunday</strong> (10:00 AM+)</li>
          </ul>
          <div class="row-gap" style="margin-top:14px">
            <button class="btn btn-secondary btn-sm" id="testNotifBtn" type="button">Test Background Notification (5s)</button>
          </div>
        </section>

        <section class="card">
          <h3 style="margin:0 0 6px">Offline Data &amp; Backup</h3>
          <p class="field-hint" style="margin-top:0">Stored locally: <strong>${state.skills.length}</strong> skills · <strong>${state.notesCount}</strong> notes · <strong>${state.mistakes.length}</strong> mistakes · <strong>${state.todos.length}</strong> tasks.</p>
          <div class="row-gap" style="margin-top:16px">
            <button class="btn btn-primary btn-sm" id="exportBackupBtn" type="button">${ICONS.download}<span>Export Backup JSON</span></button>
            <button class="btn btn-secondary btn-sm" id="importBackupBtn" type="button">${ICONS.upload}<span>Restore Backup</span></button>
          </div>
          <div class="update-btn-row hidden" id="updateAppRow">
            <span class="field-hint" style="margin:0"><strong>New version ready!</strong> Update to load the latest features &amp; wipe old cache.</span>
            <button class="btn update-app-btn btn-sm hidden" id="updateAppBtn" type="button">${ICONS.sparkles}<span>Update App</span></button>
          </div>
          <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border)">
            <button class="btn btn-danger btn-sm" id="clearAllDataBtn" type="button">${ICONS.trash}<span>Clear All Local Data</span></button>
          </div>
        </section>
      </div>
    `;

    document.getElementById('toggleKeyVisBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('settingsGeminiKey');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    document.getElementById('saveSettingsBtn')?.addEventListener('click', () => {
      const k = document.getElementById('settingsGeminiKey').value.trim();
      if (k) localStorage.setItem(LS_KEYS.GEMINI_KEY, k);
      else localStorage.removeItem(LS_KEYS.GEMINI_KEY);
      state.settings.geminiModel = document.getElementById('settingsModelSelect').value;
      saveJson(LS_KEYS.SETTINGS, state.settings);
      toast('AI settings saved.', 'success');
    });

    document.getElementById('testKeyBtn')?.addEventListener('click', async () => {
      const k = document.getElementById('settingsGeminiKey').value.trim();
      if (!k) return toast('Enter an API key first.', 'warning');
      localStorage.setItem(LS_KEYS.GEMINI_KEY, k);
      state.settings.geminiModel = document.getElementById('settingsModelSelect').value;
      saveJson(LS_KEYS.SETTINGS, state.settings);
      try {
        const out = await callGemini('Reply with exactly: OK');
        toast(`Connection succeeded! Model replied: ${out.slice(0, 30)}`, 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('dailyGoalInput')?.addEventListener('change', (e) => {
      state.settings.dailyGoalXp = Math.max(50, Math.min(2000, Number(e.target.value) || 200));
      saveJson(LS_KEYS.SETTINGS, state.settings);
      renderTopbarStats();
      toast('Daily XP goal updated.', 'success');
    });

    document.getElementById('swDarkMode')?.addEventListener('change', (e) => applyTheme(e.target.checked ? 'dark' : 'light'));
    document.getElementById('swStreakFreeze')?.addEventListener('change', (e) => { state.settings.streakFreeze = e.target.checked; saveJson(LS_KEYS.SETTINGS, state.settings); });
    document.getElementById('swAutoplay')?.addEventListener('change', (e) => { state.settings.autoplayNext = e.target.checked; saveJson(LS_KEYS.SETTINGS, state.settings); });
    document.getElementById('swLowData')?.addEventListener('change', (e) => { state.settings.lowDataMode = e.target.checked; saveJson(LS_KEYS.SETTINGS, state.settings); });
    document.getElementById('swChime')?.addEventListener('change', (e) => { state.settings.soundChime = e.target.checked; saveJson(LS_KEYS.SETTINGS, state.settings); });
    document.getElementById('goHelpFromSettingsBtn')?.addEventListener('click', () => setView('help'));

    // Smart Notifications (strictly gated on toggle + OS permission; muted while foreground)
    document.getElementById('dailyGoalTimeInput')?.addEventListener('change', (e) => {
      state.settings.dailyGoalTime = e.target.value || '18:00';
      saveJson(LS_KEYS.SETTINGS, state.settings);
      toast(`Daily goal reminder set for ${state.settings.dailyGoalTime}.`, 'success');
      renderSettingsView(container);
    });
    document.getElementById('swNotificationsEnabled')?.addEventListener('change', async (e) => {
      const wantOn = e.target.checked;
      if (!wantOn) {
        state.settings.notificationsEnabled = false;
        saveJson(LS_KEYS.SETTINGS, state.settings);
        stopNotificationScheduler();
        toast('Notifications turned off.', 'info');
        renderSettingsView(container);
        return;
      }
      if (typeof Notification === 'undefined') {
        toast('Notifications are not supported in this browser.', 'error');
        state.settings.notificationsEnabled = false;
        saveJson(LS_KEYS.SETTINGS, state.settings);
        renderSettingsView(container);
        return;
      }
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm === 'granted') {
        state.settings.notificationsEnabled = true;
        saveJson(LS_KEYS.SETTINGS, state.settings);
        startNotificationScheduler();
        toast('Notifications enabled (silent while app is open).', 'success');
      } else {
        state.settings.notificationsEnabled = false;
        saveJson(LS_KEYS.SETTINGS, state.settings);
        stopNotificationScheduler();
        toast(perm === 'denied' ? 'Notifications blocked in OS/browser settings.' : 'Permission dismissed.', 'warning');
      }
      renderSettingsView(container);
    });
    document.getElementById('testNotifBtn')?.addEventListener('click', () => {
      if (!canSendSystemNotifications()) {
        return toast('Turn ON "Enable Smart Notifications" and allow OS permission first.', 'warning');
      }
      toast('Switch tabs or minimize SkillEarn within 5 seconds to receive the background test alert.', 'info');
      setTimeout(() => {
        // Uses the exact same strict gate + foreground suppression (no bypass!)
        showSmartNotification('SkillEarn · Background Test', NOTIF_MESSAGES.dailyGoal, 'skillearn_test', 'home');
      }, 5000);
    });

    // PWA Update App button (hidden by default; shown only when a waiting SW exists)
    syncUpdateButtonUi();
    document.getElementById('updateAppBtn')?.addEventListener('click', (e) => {
      if (!state.swUpdateWaiting) return;
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Updating...';
      state.swUpdateWaiting.postMessage({ type: 'SKIP_WAITING' });
    });

    document.getElementById('exportBackupBtn')?.addEventListener('click', async () => {
      const [skills, notes, transcripts, mistakes, chats] = await Promise.all([
        idbGetAll('skills'), idbGetAll('notes'), idbGetAll('transcripts'), idbGetAll('mistakes'), idbGetAll('chats')
      ]);
      const payload = {
        app: 'SkillEarn',
        exportedAt: new Date().toISOString(),
        settings: state.settings,
        gamification: state.gamification,
        resume: state.resume,
        supportChat: state.supportChat,
        db: { skills, notes, transcripts, mistakes, chats }
      };
      downloadText(`skillearn-backup-${todayKey()}.json`, JSON.stringify(payload, null, 2), 'application/json');
      toast('Full backup exported!', 'success');
    });

    document.getElementById('importBackupBtn')?.addEventListener('click', () => document.getElementById('backupFileInput').click());

    document.getElementById('clearAllDataBtn')?.addEventListener('click', async () => {
      const ok = await confirmAction('Clear All Local Data?', 'This will erase all skills, notes, transcripts, mistakes, chats, XP, and streaks on this device. Export a backup first if needed.', 'Erase Everything');
      if (!ok) return;
      await Promise.all(['skills', 'notes', 'transcripts', 'mistakes', 'submissions', 'chats'].map(idbClear));
      state.gamification = structuredClone(DEFAULT_GAMIFICATION);
      state.resume = null;
      state.supportChat = [];
      saveJson(LS_KEYS.GAMIFICATION, state.gamification);
      saveJson(LS_KEYS.SUPPORT_CHAT, []);
      localStorage.removeItem(LS_KEYS.RESUME);
      await refreshAllStores();
      renderTopbarStats();
      renderResumeBanner();
      toast('All local data cleared.', 'info');
      renderSettingsView(container);
    });
  }

  /* ---------- Help & SkillUp Tech Chatbot ---------- */
  function renderHelpView(container) {
    container.innerHTML = `
      <div class="help-grid">
        <section class="card">
          <h3 style="margin:0 0 8px;display:flex;align-items:center"><span class="help-step-num">1</span>Gemini API Key</h3>
          <ol class="help-list">
            <li>Open <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">Google AI Studio</a> and sign in.</li>
            <li>Click <strong>Get API key</strong> → <strong>Create API key</strong>.</li>
            <li>Paste it in <strong>Settings → AI Configuration</strong> (stored strictly in <code>localStorage</code>).</li>
          </ol>
        </section>

        <section class="card">
          <h3 style="margin:0 0 8px;display:flex;align-items:center"><span class="help-step-num">2</span>CSV via getplaylistlinks.com</h3>
          <ol class="help-list">
            <li>Copy your YouTube playlist URL and open <a href="https://getplaylistlinks.com" target="_blank" rel="noopener noreferrer">getplaylistlinks.com</a>.</li>
            <li>Download or copy the CSV (<code>number,title,url,duration,published</code>) or Markdown links.</li>
            <li>Drag-and-drop it into <strong>+ Add Skill</strong> or the footer <strong>CSV Info</strong> dialog.</li>
          </ol>
        </section>

        <section class="card">
          <h3 style="margin:0 0 8px;display:flex;align-items:center"><span class="help-step-num">3</span>Quick Fixes</h3>
          <ul class="help-list">
            <li><strong>Embed Error 153:</strong> Toggle <em>Error 153 Fix</em> (nocookie) or enable it by default in Settings.</li>
            <li><strong>CSV commas in titles:</strong> Quoted rows are parsed safely by SkillEarn.</li>
            <li><strong>Offline safety:</strong> Export a JSON backup in Settings before clearing browser data.</li>
          </ul>
        </section>
      </div>

      <section class="card">
        <div class="row-gap" style="justify-content:space-between;margin-bottom:8px">
          <div>
            <h3 style="margin:0">SkillUp Tech (Support Assistant)</h3>
            <div class="field-hint">Ask about SkillEarn features, CSV imports, API keys, embeds, or study workflows.</div>
          </div>
          ${state.supportChat.length ? `<button class="btn btn-secondary btn-sm" id="clearSkillUpChatBtn" type="button">Clear Chat</button>` : ''}
        </div>

        <div class="chip-row">
          <button class="chip" data-help-q="How do I fix YouTube embed error 153 in SkillEarn?" type="button">Embed Error 153 fix</button>
          <button class="chip" data-help-q="How do I import a CSV file from getplaylistlinks.com?" type="button">CSV import steps</button>
          <button class="chip" data-help-q="Where is my Gemini API key stored and how do I rotate it?" type="button">API key security</button>
          <button class="chip" data-help-q="How does the Mistake Bank spaced repetition work?" type="button">Spaced repetition</button>
        </div>

        <div class="chat-log" id="skillUpChatLog"></div>

        <div class="chat-input-row">
          <input class="input" id="skillUpInput" placeholder="Ask SkillUp Tech anything about SkillEarn..." />
          <button class="btn btn-primary" id="sendSkillUpBtn" type="button">${ICONS.send}<span>Send</span></button>
        </div>
      </section>
    `;

    const paintChatLog = () => {
      const log = document.getElementById('skillUpChatLog');
      if (!log) return;
      log.innerHTML = state.supportChat.length
        ? state.supportChat.map((m) => `<div class="chat-msg ${m.role}">${m.role === 'assistant' ? renderMiniMarkdown(m.text) : escapeHtml(m.text)}</div>`).join('')
        : '<div class="chat-empty">Ask a question above or pick a quick topic chip to start chatting.</div>';
      if (state.supportLoading) {
        log.innerHTML += '<div class="chat-msg assistant"><div class="typing-dots"><span></span><span></span><span></span></div></div>';
      }
      log.scrollTop = log.scrollHeight;
    };

    paintChatLog();

    const sendSupportQuestion = (q) => {
      const question = (q || '').trim();
      if (!question || state.supportLoading) return;
      requireGeminiKey(async () => {
        const input = document.getElementById('skillUpInput');
        if (input) input.value = '';
        state.supportChat.push({ role: 'user', text: question });
        state.supportLoading = true;
        saveJson(LS_KEYS.SUPPORT_CHAT, state.supportChat);
        paintChatLog();

        try {
          const systemContext = [
            'You are SkillUp Tech, the helpful technical support assistant for SkillEarn PWA.',
            'App facts: Offline-first IndexedDB PWA, BYOK Gemini API key in localStorage, CSV drag-and-drop import (number,title,url,duration,published) & Markdown [Title](URL) from getplaylistlinks.com, nocookie embed toggle for Error 153, AI Lecture Copy Notes with Undo, AI 5-question DPP quizzes, Mistake Bank with SR intervals [1,3,7,14] days, Focus Timer with chime & XP, and Portfolio Markdown/HTML/PDF export.',
            'Give concise, actionable answers.'
          ].join(' ');
          const reply = await callGemini(`${systemContext}\n\nUser query: ${question}`);
          state.supportChat.push({ role: 'assistant', text: reply });
          saveJson(LS_KEYS.SUPPORT_CHAT, state.supportChat);
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          state.supportLoading = false;
          paintChatLog();
        }
      });
    };

    document.getElementById('sendSkillUpBtn')?.addEventListener('click', () => sendSupportQuestion(document.getElementById('skillUpInput').value));
    document.getElementById('skillUpInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendSupportQuestion(e.target.value);
      }
    });
    container.querySelectorAll('[data-help-q]').forEach((chip) => chip.addEventListener('click', () => sendSupportQuestion(chip.dataset.helpQ)));
    document.getElementById('clearSkillUpChatBtn')?.addEventListener('click', () => {
      state.supportChat = [];
      saveJson(LS_KEYS.SUPPORT_CHAT, []);
      renderHelpView(container);
    });
  }

  /* ---------- Modals & CSV Helpers ---------- */
  function updateAddSkillPreview() {
    const pill = document.getElementById('addSkillParsePreview');
    const ta = document.getElementById('videoUrlsInput');
    if (!pill || !ta) return;
    const raw = ta.value.trim();
    if (!raw) { pill.classList.add('hidden'); return; }
    const count = parseLinesToUniqueVideos(raw.split(/\r?\n/)).length;
    pill.textContent = `${count} lesson${count === 1 ? '' : 's'} detected`;
    pill.classList.toggle('is-empty', count === 0);
    pill.classList.remove('hidden');
  }

  function openAddSkillModal() {
    document.getElementById('addSkillForm').reset();
    document.getElementById('addSkillParsePreview')?.classList.add('hidden');
    document.getElementById('addSkillModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('skillNameInput')?.focus(), 60);
  }

  async function createSkillFromInput(name, playlistUrl, lines) {
    const playlistId = parsePlaylistId(playlistUrl);
    const videos = parseLinesToUniqueVideos(lines);
    if (!playlistId && !videos.length) {
      return toast('Enter a playlist URL, CSV file/rows, or valid video links.', 'error');
    }
    const skill = {
      id: `skill_${Date.now()}`,
      name: name.trim(),
      playlistUrl: playlistUrl.trim(),
      playlistId,
      videos,
      createdAt: Date.now()
    };
    await idbPut('skills', skill);
    await refreshAllStores();
    closeModal('addSkillModal');
    toast(`Added "${skill.name}" (${videos.length || 'Playlist'} lesson${videos.length === 1 ? '' : 's'}).`, 'success');
    renderMainView(true);
  }

  function openRenameModal(skillId) {
    const skill = state.skills.find((s) => s.id === skillId);
    if (!skill) return;
    document.getElementById('renameSkillId').value = skill.id;
    document.getElementById('renameSkillInput').value = skill.name;
    document.getElementById('renameSkillModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('renameSkillInput')?.select(), 60);
  }

  async function handleCsvFile(file, closeFooterFirst = false) {
    if (!file) return;
    const text = await file.text();
    if (closeFooterFirst) {
      closeModal('footerInfoModal');
      openAddSkillModal();
    }
    const existing = document.getElementById('videoUrlsInput').value.trim();
    document.getElementById('videoUrlsInput').value = existing && !closeFooterFirst ? `${existing}\n${text}` : text;
    if (!document.getElementById('skillNameInput').value.trim()) {
      document.getElementById('skillNameInput').value = file.name.replace(/\.csv$/i, '').replace(/[_-]+/g, ' ');
    }
    updateAddSkillPreview();
    toast(`Loaded ${file.name}`, 'success');
  }

  function wireDropzone(zoneEl, onFile) {
    if (!zoneEl) return;
    ['dragenter', 'dragover'].forEach((evt) => zoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      zoneEl.classList.add('drag-over');
    }));
    ['dragleave', 'drop'].forEach((evt) => zoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      zoneEl.classList.remove('drag-over');
    }));
    zoneEl.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) onFile(file);
    });
  }

  /* ---------- Global Events ---------- */
  function bindGlobalEvents() {
    document.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => setView(btn.dataset.view)));
    document.getElementById('headerSettingsBtn')?.addEventListener('click', () => setView('settings'));
    document.getElementById('headerHelpBtn')?.addEventListener('click', () => setView('help'));
    document.getElementById('sidebarQuickAddBtn')?.addEventListener('click', openAddSkillModal);
    document.getElementById('goalPill')?.addEventListener('click', () => setView('settings'));
    document.getElementById('headerBackBtn')?.addEventListener('click', () => setView(state.previousView === 'player' ? 'skills' : (state.previousView || 'home')));
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });

    // Top-corner To-Do dropdown
    const todoWrap = document.getElementById('todoDropdownWrap');
    const todoBtn = document.getElementById('todoDropdownBtn');
    const todoMenu = document.getElementById('todoDropdownMenu');
    todoBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = todoMenu?.classList.contains('hidden');
      todoMenu?.classList.toggle('hidden', !willOpen);
      todoBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) {
        syncAllTodoUis();
        setTimeout(() => document.getElementById('todoDropdownInput')?.focus(), 40);
      }
    });
    document.getElementById('todoDropdownForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('todoDropdownInput');
      if (addTodo(inp?.value)) inp.value = '';
    });
    document.addEventListener('click', (e) => {
      if (todoMenu && !todoMenu.classList.contains('hidden') && todoWrap && !todoWrap.contains(e.target)) {
        todoMenu.classList.add('hidden');
        todoBtn?.setAttribute('aria-expanded', 'false');
      }
    });

    // Persist active video position immediately when tab hides or page unloads (never auto-flush alerts on open)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushActiveVideoProgress();
      }
    });
    window.addEventListener('pagehide', flushActiveVideoProgress);

    // Backdrop click & Escape key close modals
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) {
          if (bd.id === 'confirmModal') resolveConfirm(false);
          else bd.classList.add('hidden');
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const todoMenuEl = document.getElementById('todoDropdownMenu');
        if (todoMenuEl && !todoMenuEl.classList.contains('hidden')) {
          todoMenuEl.classList.add('hidden');
          document.getElementById('todoDropdownBtn')?.setAttribute('aria-expanded', 'false');
        }
        const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
        if (openModal) {
          if (openModal.id === 'confirmModal') resolveConfirm(false);
          else openModal.classList.add('hidden');
        }
      }
      if (e.code === 'Space' && state.view === 'timer' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        toggleTimer();
      }
    });

    // Network status
    window.addEventListener('online', () => { updateNetworkBadge(); toast('Back online!', 'success'); });
    window.addEventListener('offline', () => { updateNetworkBadge(); toast('Offline mode — all notes & progress still save locally.', 'warning'); });

    // Confirm Modal
    document.getElementById('closeConfirmBtn')?.addEventListener('click', () => resolveConfirm(false));
    document.getElementById('cancelConfirmBtn')?.addEventListener('click', () => resolveConfirm(false));
    document.getElementById('okConfirmBtn')?.addEventListener('click', () => resolveConfirm(true));

    // Footer dialog + CSV dropzone
    document.getElementById('openFooterDialogBtn')?.addEventListener('click', () => document.getElementById('footerInfoModal').classList.remove('hidden'));
    document.getElementById('closeFooterInfoBtn')?.addEventListener('click', () => closeModal('footerInfoModal'));
    document.getElementById('footerAddSkillBtn')?.addEventListener('click', () => {
      closeModal('footerInfoModal');
      openAddSkillModal();
    });
    document.getElementById('footerCsvDropInput')?.addEventListener('change', async (e) => {
      await handleCsvFile(e.target.files?.[0], true);
      e.target.value = '';
    });
    wireDropzone(document.getElementById('footerCsvDropzone'), (f) => handleCsvFile(f, true));

    // Add Skill modal + CSV dropzone + live preview
    document.getElementById('csvFileInput')?.addEventListener('change', async (e) => {
      await handleCsvFile(e.target.files?.[0], false);
      e.target.value = '';
    });
    wireDropzone(document.getElementById('modalCsvDropzone'), (f) => handleCsvFile(f, false));
    document.getElementById('videoUrlsInput')?.addEventListener('input', updateAddSkillPreview);
    document.getElementById('closeAddSkillBtn')?.addEventListener('click', () => closeModal('addSkillModal'));
    document.getElementById('cancelAddSkillBtn')?.addEventListener('click', () => closeModal('addSkillModal'));
    document.getElementById('addSkillForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await createSkillFromInput(
        document.getElementById('skillNameInput').value,
        document.getElementById('playlistUrlInput').value,
        document.getElementById('videoUrlsInput').value.split(/\r?\n/)
      );
    });

    // Rename modal
    document.getElementById('closeRenameSkillBtn')?.addEventListener('click', () => closeModal('renameSkillModal'));
    document.getElementById('cancelRenameSkillBtn')?.addEventListener('click', () => closeModal('renameSkillModal'));
    document.getElementById('renameSkillForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const skill = state.skills.find((s) => s.id === document.getElementById('renameSkillId').value);
      if (!skill) return;
      skill.name = document.getElementById('renameSkillInput').value.trim();
      await idbPut('skills', skill);
      await refreshAllStores();
      closeModal('renameSkillModal');
      toast('Skill renamed.', 'success');
      renderMainView();
    });

    // Gemini Key modal
    document.getElementById('closeGeminiKeyBtn')?.addEventListener('click', () => closeModal('geminiKeyModal'));
    document.getElementById('cancelGeminiKeyBtn')?.addEventListener('click', () => closeModal('geminiKeyModal'));
    document.getElementById('geminiKeyForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const k = document.getElementById('modalGeminiKeyInput').value.trim();
      if (!k) return;
      localStorage.setItem(LS_KEYS.GEMINI_KEY, k);
      closeModal('geminiKeyModal');
      const fn = state.pendingGeminiAction;
      state.pendingGeminiAction = null;
      if (fn) await fn();
    });

    // Portfolio modal
    document.getElementById('closePortfolioBtn')?.addEventListener('click', () => closeModal('portfolioModal'));
    document.getElementById('copyPortfolioMdBtn')?.addEventListener('click', () => copyToClipboard(document.getElementById('portfolioOutput').value, 'Portfolio Markdown copied!'));
    document.getElementById('downloadPortfolioMdBtn')?.addEventListener('click', () => downloadText('skillearn-portfolio.md', document.getElementById('portfolioOutput').value, 'text/markdown'));
    document.getElementById('downloadPortfolioHtmlBtn')?.addEventListener('click', async () => {
      const html = await buildPortfolioHtml(state.portfolioFilterSkillId);
      downloadText('skillearn-portfolio.html', html, 'text/html');
      toast('Styled HTML portfolio downloaded.', 'success');
    });
    document.getElementById('printPortfolioBtn')?.addEventListener('click', () => window.print());

    // Resume banner
    document.getElementById('resumeBtn')?.addEventListener('click', () => state.resume && openPlayer(state.resume.skillId, state.resume.videoIndex));
    document.getElementById('dismissResumeBtn')?.addEventListener('click', () => {
      state.resume = null;
      localStorage.removeItem(LS_KEYS.RESUME);
      renderResumeBanner();
    });

    // Backup restore input
    document.getElementById('backupFileInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data.settings) { state.settings = { ...DEFAULT_SETTINGS, ...data.settings }; saveJson(LS_KEYS.SETTINGS, state.settings); }
        if (data.gamification) { state.gamification = { ...DEFAULT_GAMIFICATION, ...data.gamification }; saveJson(LS_KEYS.GAMIFICATION, state.gamification); }
        if (data.resume) { state.resume = data.resume; saveJson(LS_KEYS.RESUME, state.resume); }
        if (Array.isArray(data.supportChat)) { state.supportChat = data.supportChat; saveJson(LS_KEYS.SUPPORT_CHAT, state.supportChat); }
        if (data.db) {
          for (const store of ['skills', 'notes', 'transcripts', 'mistakes', 'chats']) {
            if (Array.isArray(data.db[store])) {
              for (const item of data.db[store]) await idbPut(store, item);
            }
          }
        }
        await refreshAllStores();
        renderTopbarStats();
        renderResumeBanner();
        toast('Backup restored successfully!', 'success');
        renderMainView(true);
      } catch (err) {
        toast(`Invalid backup file: ${err.message}`, 'error');
      }
    });
  }

  async function migrateOldDemoPresets() {
    let updated = 0;
    const presetMap = new Map(STARTER_PRESETS.map((p) => [p.name.toLowerCase(), p]));
    for (const skill of state.skills) {
      const preset = presetMap.get((skill.name || '').trim().toLowerCase());
      if (!preset || !Array.isArray(skill.videos) || !skill.videos.length) continue;
      const allOldDemo = skill.videos.every((v) => OLD_DEMO_VIDEO_IDS.has(v.videoId));
      if (!allOldDemo) continue;
      skill.playlistUrl = preset.playlistUrl || '';
      skill.playlistId = parsePlaylistId(preset.playlistUrl || '');
      skill.videos = parseLinesToUniqueVideos(preset.videos);
      await idbPut('skills', skill);
      updated += 1;
    }
    if (updated > 0) {
      await refreshAllStores();
      toast(`Updated ${updated} starter skill${updated === 1 ? '' : 's'} with your roadmap links!`, 'success');
    }
  }

  /* ---------- Init ---------- */
  async function init() {
    applyTheme(localStorage.getItem(LS_KEYS.THEME) || 'light');
    setTimerMode('focus', false);
    updateNetworkBadge();
    renderTopbarStats();
    syncAllTodoUis();
    bindGlobalEvents();
    state.db = await openDB();
    await refreshAllStores();
    await migrateOldDemoPresets();
    renderResumeBanner();
    const initialRoute = (window.location.hash || '').replace(/^#/, '').trim();
    if (VALID_ROUTE_VIEWS.has(initialRoute)) {
      setView(initialRoute);
    } else {
      renderMainView(true);
    }
    registerServiceWorkerUpdates();
    startNotificationScheduler();
  }

  init().catch((err) => toast(`Init error: ${err.message}`, 'error'));
})();
