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
    SUPPORT_CHAT: 'skillearn_skillup_tech_chat'
  };

  const DEFAULT_SETTINGS = {
    geminiModel: 'gemini-3.5-flash-lite',
    dailyGoalXp: 200,
    timerPreset: '25/5',
    streakFreeze: true,
    lowDataMode: false,
    autoplayNext: false
  };

  const DEFAULT_GAMIFICATION = {
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    dailyXp: 0,
    dailyXpDate: todayKey(),
    freezeUsedWeek: null,
    completedVideos: 0,
    completedDpps: 0,
    completedSessions: 0
  };

  const STARTER_PRESETS = [
    { name: 'Mobile Video Editing', playlistUrl: '', videos: ['aqz-KE-bpKQ', 'ysz5S6PUM-U'] },
    { name: 'Graphic Design & Thumbnails', playlistUrl: '', videos: ['jNQXAC9IVRw'] },
    { name: 'YouTube Growth', playlistUrl: '', videos: ['aqz-KE-bpKQ'] },
    { name: 'AI Workflows', playlistUrl: '', videos: ['ysz5S6PUM-U'] },
    { name: 'Spoken & Technical English', playlistUrl: '', videos: ['jNQXAC9IVRw'] }
  ];

  const SR_INTERVALS_DAYS = [1, 3, 7, 14];

  const state = {
    db: null,
    view: 'home',
    skills: [],
    mistakes: [],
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
    player: {
      skillId: null,
      videoIndex: 0,
      tab: 'notes',
      speed: 1,
      useNoCookie: false,
      embedFailed: false,
      transcript: '',
      notes: '',
      previousNotes: '',
      chat: [],
      dpp: null,
      dppAnswers: {},
      dppSubmitted: false,
      retryWrongOnly: false
    },
    timer: { mode: 'focus', remainingSec: 25 * 60, running: false, intervalId: null },
    pendingGeminiAction: null
  };

  function todayKey() {
    const d = new Date();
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
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function escapeHtml(str = '') {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function downloadText(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function copyToClipboard(text) {
    navigator.clipboard?.writeText(text)
      .then(() => toast('Copied to clipboard.', 'success'))
      .catch(() => toast('Clipboard blocked; copy manually from the box.', 'info'));
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /* IndexedDB */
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
    const [skills, mistakes] = await Promise.all([idbGetAll('skills'), idbGetAll('mistakes')]);
    state.skills = skills;
    state.mistakes = mistakes;
  }

  /* YouTube & CSV Parsers */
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
      /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/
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
      const videoId = parseVideoId(mdMatch[2].trim());
      if (!videoId) return null;
      return { order: null, videoId, title: mdMatch[1].trim(), duration: '', published: '', completed: false, skipped: false };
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
        return { order: Number.isFinite(orderNum) ? orderNum : null, videoId, title: titleCol, duration: durationCol, published: publishedCol, completed: false, skipped: false };
      }
    }

    const videoId = parseVideoId(line);
    if (!videoId) return null;
    return { order: null, videoId, title: `Lesson (${videoId})`, duration: '', published: '', completed: false, skipped: false };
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
    const params = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1' });
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') params.set('origin', window.location.origin);
    if (startSec > 0) params.set('start', String(startSec));
    if (video && !video.isPlaylistPlaceholder && video.videoId) return `https://${host}/embed/${encodeURIComponent(video.videoId)}?${params.toString()}`;
    if (playlistId) return `https://${host}/embed/videoseries?list=${encodeURIComponent(playlistId)}&${params.toString()}`;
    return '';
  }

  /* Gamification & Theme */
  function syncDailyGamification() {
    const today = todayKey();
    const g = state.gamification;
    if (g.dailyXpDate !== today) {
      if (g.lastStudyDate && g.lastStudyDate !== today) {
        const diffDays = Math.round((new Date(`${today}T00:00:00`) - new Date(`${g.lastStudyDate}T00:00:00`)) / 86400000);
        if (diffDays === 2 && state.settings.streakFreeze && g.freezeUsedWeek !== weekKey()) {
          g.freezeUsedWeek = weekKey();
          toast('Weekly streak freeze protected your streak!', 'info');
        } else if (diffDays > 1) g.streak = 0;
      }
      g.dailyXp = 0;
      g.dailyXpDate = today;
      saveJson(LS_KEYS.GAMIFICATION, g);
    }
  }

  function awardXp(amount, reason = '') {
    syncDailyGamification();
    const today = todayKey();
    const g = state.gamification;
    if (g.lastStudyDate !== today) { g.streak = (g.streak || 0) + 1; g.lastStudyDate = today; }
    g.xp += amount;
    g.dailyXp += amount;
    if (reason === 'video') g.completedVideos += 1;
    if (reason === 'dpp') g.completedDpps += 1;
    if (reason === 'session') g.completedSessions += 1;
    saveJson(LS_KEYS.GAMIFICATION, g);
    renderTopbarStats();
  }

  function renderTopbarStats() {
    syncDailyGamification();
    const g = state.gamification;
    document.getElementById('streakPill').textContent = `🔥 ${g.streak || 0}d`;
    document.getElementById('xpPill').textContent = `⚡ ${g.xp || 0} XP`;
    document.getElementById('goalPill').textContent = `🎯 ${g.dailyXp || 0}/${state.settings.dailyGoalXp || 200}`;
  }

  function applyTheme(theme) {
    const valid = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', valid);
    localStorage.setItem(LS_KEYS.THEME, valid);
    document.getElementById('themeToggleBtn').textContent = valid === 'dark' ? '☀' : '☾';
  }

  /* Gemini BYOK */
  function getGeminiKey() {
    return (localStorage.getItem(LS_KEYS.GEMINI_KEY) || '').trim();
  }

  function requireGeminiKey(actionFn) {
    if (getGeminiKey()) return actionFn();
    state.pendingGeminiAction = actionFn;
    document.getElementById('modalGeminiKeyInput').value = '';
    document.getElementById('geminiKeyModal').classList.remove('hidden');
  }

  async function callGemini(prompt, inlineImage = null, youtubeUrl = null) {
    const apiKey = getGeminiKey();
    if (!apiKey) throw new Error('Missing Gemini API key.');
    const model = state.settings.geminiModel || 'gemini-3.5-flash-lite';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const parts = [];
    if (youtubeUrl) parts.push({ file_data: { file_uri: youtubeUrl } });
    if (inlineImage?.base64 && inlineImage?.mimeType) parts.push({ inline_data: { mime_type: inlineImage.mimeType, data: inlineImage.base64 } });
    parts.push({ text: prompt });

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }] })
    });
    if (!res.ok) throw new Error(`Gemini API error (${res.status}): ${(await res.text()).slice(0, 180)}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n').trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  }

  /* Navigation */
  function setView(viewName, extra = {}) {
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
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewName));
    renderResumeBanner();
    renderMainView();
  }

  function renderResumeBanner() {
    const banner = document.getElementById('resumeBanner');
    if (!state.resume || state.view === 'player') return banner.classList.add('hidden');
    const skill = state.skills.find((s) => s.id === state.resume.skillId);
    const video = skill?.videos?.[state.resume.videoIndex];
    if (!skill || !video) return banner.classList.add('hidden');
    document.getElementById('resumeTitle').textContent = video.title;
    document.getElementById('resumeMeta').textContent = `${skill.name} · Lesson ${state.resume.videoIndex + 1}`;
    banner.classList.remove('hidden');
  }

  function computeSkillProgress(skill) {
    const vids = skill.videos || [];
    if (!vids.length) return 0;
    return Math.round((vids.filter((v) => v.completed || v.skipped).length / vids.length) * 100);
  }

  function renderMainView() {
    const main = document.getElementById('mainContent');
    if (state.view === 'home') return renderHomeView(main);
    if (state.view === 'skills') return renderSkillsView(main);
    if (state.view === 'mistakes') return renderMistakesView(main);
    if (state.view === 'timer') return renderTimerView(main);
    if (state.view === 'portfolio') return renderPortfolioView(main);
    if (state.view === 'settings') return renderSettingsView(main);
    if (state.view === 'help') return renderHelpView(main);
    if (state.view === 'player') return renderPlayerView(main);
  }

  /* Help Page + SkillUp Tech Chatbot */
  function renderHelpView(container) {
    container.innerHTML = `
      <div class="help-grid">
        <section class="card">
          <h3 style="margin:0 0 8px">1. How to Get a Gemini API Key</h3>
          <ol class="help-list">
            <li>Open <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">Google AI Studio</a> and sign in.</li>
            <li>Click <strong>Get API key</strong> → <strong>Create API key</strong>.</li>
            <li>Paste it in <strong>Settings → AI Configuration</strong> (stored locally in <code>localStorage</code>).</li>
          </ol>
        </section>

        <section class="card">
          <h3 style="margin:0 0 8px">2. Extract Links &amp; CSV via getplaylistlink.com</h3>
          <ol class="help-list">
            <li>Copy your YouTube playlist URL and open <a href="https://getplaylistlink.com" target="_blank" rel="noopener noreferrer">getplaylistlink.com</a>.</li>
            <li>Extract the playlist and download/copy the CSV (<code>number,title,url,duration,published</code>) or Markdown links.</li>
            <li>Click <strong>+ Add Skill</strong> or the footer <strong>CSV / getplaylistlink Info</strong> dialog to import.</li>
          </ol>
        </section>

        <section class="card">
          <h3 style="margin:0 0 8px">3. Common Problems &amp; Fixes</h3>
          <ul class="help-list">
            <li><strong>Embed Error 153 / Restricted:</strong> Click <em>Try nocookie (153 fix)</em> or <em>Open on YouTube</em> while keeping notes here.</li>
            <li><strong>Direct getplaylistlink fetch blocked:</strong> Browser CORS blocks third-party scraping—use CSV upload/paste.</li>
            <li><strong>CSV commas inside titles:</strong> Keep quoted strings intact; SkillEarn splits quoted CSV rows safely.</li>
            <li><strong>Storage / Offline reset:</strong> Export Backup JSON in Settings before clearing site data.</li>
          </ul>
        </section>
      </div>

      <section class="card">
        <div class="row-gap" style="justify-content:space-between; margin-bottom:10px">
          <div>
            <h3 style="margin:0">SkillUp Tech (Gemini Support Chatbot)</h3>
            <div class="field-hint">Ask about SkillEarn features, CSV imports, API keys, embeds, or study workflows.</div>
          </div>
          <button class="btn btn-secondary btn-sm" id="clearSkillUpChatBtn" type="button">Clear Chat</button>
        </div>

        <div class="chip-row">
          <button class="chip" data-help-q="How do I fix YouTube embed error 153 in SkillEarn?" type="button">Embed Error 153 fix</button>
          <button class="chip" data-help-q="How do I import a CSV file from getplaylistlink.com?" type="button">CSV import steps</button>
          <button class="chip" data-help-q="Where is my Gemini API key stored and how do I rotate it?" type="button">API key security</button>
        </div>

        <div class="chat-log" id="skillUpChatLog">
          ${state.supportChat.map((m) => `<div class="chat-msg ${m.role}">${escapeHtml(m.text)}</div>`).join('')}
        </div>

        <div class="row-gap" style="margin-top:10px">
          <input class="input" id="skillUpInput" placeholder="Ask SkillUp Tech anything about SkillEarn..." />
          <button class="btn btn-primary" id="sendSkillUpBtn" type="button">Ask SkillUp Tech</button>
        </div>
      </section>
    `;

    const sendSupportQuestion = (q) => {
      const question = (q || '').trim();
      if (!question) return;
      requireGeminiKey(async () => {
        state.supportChat.push({ role: 'user', text: question });
        saveJson(LS_KEYS.SUPPORT_CHAT, state.supportChat);
        renderHelpView(container);

        try {
          const systemContext = [
            'You are SkillUp Tech, the helpful technical support assistant for SkillEarn PWA.',
            'App facts: Offline-first IndexedDB PWA, BYOK Gemini API key in localStorage, CSV import (number,title,url,duration,published) & Markdown [Title](URL) from getplaylistlink.com, nocookie embed toggle for Error 153, Mistake Bank with SR intervals [1,3,7,14] days, Focus Timer, and Portfolio Markdown/HTML/print export.',
            'Give concise, actionable answers.'
          ].join(' ');
          const reply = await callGemini(`${systemContext}\n\nUser query: ${question}`);
          state.supportChat.push({ role: 'assistant', text: reply });
          saveJson(LS_KEYS.SUPPORT_CHAT, state.supportChat);
          renderHelpView(container);
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    };

    document.getElementById('sendSkillUpBtn').addEventListener('click', () => sendSupportQuestion(document.getElementById('skillUpInput').value));
    container.querySelectorAll('[data-help-q]').forEach((chip) => chip.addEventListener('click', () => sendSupportQuestion(chip.dataset.helpQ)));
    document.getElementById('clearSkillUpChatBtn').addEventListener('click', () => {
      state.supportChat = [];
      saveJson(LS_KEYS.SUPPORT_CHAT, []);
      renderHelpView(container);
    });
  }

  /* Home, Skills, Player, Mistakes, Timer, Portfolio, Settings */
  function renderHomeView(container) {
    const activeSkill = (state.resume && state.skills.find((s) => s.id === state.resume.skillId)) || state.skills[0] || null;
    const heroHtml = `
      <section class="hero-banner">
        <div>
          <div class="hero-eyebrow">SKILLEARN ACTIVE TRACK</div>
          <h2 class="hero-title">${activeSkill ? escapeHtml(activeSkill.name) : 'Start Your First Skill'}</h2>
          <p class="hero-subtitle">
            ${activeSkill
              ? `${computeSkillProgress(activeSkill)}% complete · ${activeSkill.videos.length} lessons · Offline lecture-copy notes & AI DPP ready.`
              : 'Add any YouTube playlist, CSV file from getplaylistlink.com, or video URLs with zero API keys.'}
          </p>
          ${activeSkill ? `<div class="progress-track"><div class="progress-fill" style="width:${computeSkillProgress(activeSkill)}%"></div></div>` : ''}
        </div>
        <div class="row-gap">
          ${activeSkill ? `<button class="btn btn-amber" type="button" id="heroContinueBtn">Continue Studying</button>` : ''}
          <button class="btn btn-primary" type="button" id="openAddSkillHeroBtn">+ Add Skill Playlist</button>
        </div>
      </section>
    `;
    container.innerHTML = state.skills.length
      ? `${heroHtml}<div class="section-header"><h2>My Skills</h2><button class="btn btn-secondary btn-sm" type="button" id="openAddSkillSectionBtn">+ Add Skill</button></div><div class="grid-cards">${state.skills.map(renderSkillCard).join('')}</div>`
      : `${heroHtml}<div class="empty-state"><h3>No skills added yet</h3><div class="preset-grid">${STARTER_PRESETS.map((p, idx) => `<button class="preset-chip" type="button" data-preset-idx="${idx}">+ ${escapeHtml(p.name)}</button>`).join('')}</div></div>`;
    bindHomeEvents(container, activeSkill);
  }

  function renderSkillsView(container) {
    container.innerHTML = `
      <div class="section-header"><h2>All Skills (${state.skills.length})</h2><button class="btn btn-primary btn-sm" type="button" id="openAddSkillSectionBtn">+ Add Skill Playlist</button></div>
      ${state.skills.length ? `<div class="grid-cards">${state.skills.map(renderSkillCard).join('')}</div>` : `<div class="empty-state"><h3>No skills yet</h3></div>`}
    `;
    bindHomeEvents(container, null);
  }

  function renderSkillCard(skill) {
    const pct = computeSkillProgress(skill);
    const doneCount = skill.videos.filter((v) => v.completed || v.skipped).length;
    const totalDur = formatTotalDuration(skill.videos);
    return `
      <article class="card skill-card" data-skill-id="${escapeHtml(skill.id)}">
        <div class="skill-card-top"><h3>${escapeHtml(skill.name)}</h3><span class="skill-meta">${pct}%</span></div>
        <div class="skill-meta">${doneCount}/${skill.videos.length} lessons${totalDur ? ` · ⏱ ${totalDur}` : ''}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="card-actions">
          <button class="btn btn-primary btn-sm" data-action="continue" type="button">Continue</button>
          <button class="btn btn-secondary btn-sm" data-action="rename" type="button">Rename</button>
          <button class="btn btn-secondary btn-sm" data-action="portfolio" type="button">Portfolio</button>
          <button class="btn btn-danger btn-sm" data-action="delete" type="button">Delete</button>
        </div>
      </article>
    `;
  }

  function bindHomeEvents(container, activeSkill) {
    document.getElementById('openAddSkillHeroBtn')?.addEventListener('click', openAddSkillModal);
    document.getElementById('openAddSkillSectionBtn')?.addEventListener('click', openAddSkillModal);
    document.getElementById('heroContinueBtn')?.addEventListener('click', () => activeSkill && openPlayer(activeSkill.id, 0));
    container.querySelectorAll('[data-preset-idx]').forEach((btn) => btn.addEventListener('click', async () => {
      const p = STARTER_PRESETS[Number(btn.dataset.presetIdx)];
      if (p) await createSkillFromInput(p.name, p.playlistUrl, p.videos);
    }));
    container.querySelectorAll('.skill-card').forEach((card) => {
      const id = card.dataset.skillId;
      card.querySelector('[data-action="continue"]')?.addEventListener('click', () => openPlayer(id, 0));
      card.querySelector('[data-action="rename"]')?.addEventListener('click', () => openRenameModal(id));
      card.querySelector('[data-action="portfolio"]')?.addEventListener('click', () => openPortfolioModal(id));
      card.querySelector('[data-action="delete"]')?.addEventListener('click', async () => {
        await idbDelete('skills', id);
        await refreshAllStores();
        renderMainView();
      });
    });
  }

  async function openPlayer(skillId, videoIndex = 0) {
    const skill = state.skills.find((s) => s.id === skillId);
    if (!skill) return;
    if (!skill.videos.length) {
      skill.videos.push({ videoId: '', isPlaylistPlaceholder: true, title: skill.name, completed: false, skipped: false });
      await idbPut('skills', skill);
    }
    const idx = Math.max(0, Math.min(videoIndex, skill.videos.length - 1));
    const video = skill.videos[idx];
    const videoKey = `${skill.id}::${video.videoId || skill.playlistId || 'playlist'}::${idx}`;
    const [noteRec, transRec, chatRec] = await Promise.all([idbGet('notes', videoKey), idbGet('transcripts', videoKey), idbGet('chats', videoKey)]);
    state.player = {
      skillId: skill.id, videoIndex: idx, tab: 'notes', speed: 1, useNoCookie: false, embedFailed: false,
      notes: noteRec?.text || '', previousNotes: noteRec?.previousText || '', transcript: transRec?.text || '', chat: chatRec?.messages || [],
      dpp: null, dppAnswers: {}, dppSubmitted: false, retryWrongOnly: false
    };
    state.resume = { skillId: skill.id, videoIndex: idx };
    saveJson(LS_KEYS.RESUME, state.resume);
    setView('player', { title: video.title });
  }

  function renderPlayerView(container) {
    const skill = state.skills.find((s) => s.id === state.player.skillId);
    if (!skill) return renderHomeView(container);
    const video = skill.videos[state.player.videoIndex] || skill.videos[0];
    const embedUrl = buildEmbedUrl(video, skill.playlistId, state.player.useNoCookie);
    const watchUrl = video.videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}` : `https://www.youtube.com/playlist?list=${encodeURIComponent(skill.playlistId || '')}`;
    container.innerHTML = `
      <div class="player-toolbar">
        <div class="row-gap">
          <button class="btn btn-secondary btn-sm" id="backToSkillsBtn" type="button">← Back</button>
          <button class="btn btn-secondary btn-sm" id="toggleNoCookieBtn" type="button">${state.player.useNoCookie ? 'Host: nocookie' : 'Try nocookie (153 fix)'}</button>
        </div>
        <div class="row-gap">
          <button class="btn btn-green btn-sm" id="markDoneBtn" type="button">${video.completed ? '✓ Completed' : 'Mark Done (+50 XP)'}</button>
          <a class="btn btn-youtube btn-sm" href="${watchUrl}" target="_blank" rel="noopener noreferrer">▶ Open on YouTube</a>
        </div>
      </div>
      <div class="video-frame-wrap">
        ${state.player.embedFailed || !embedUrl
          ? `<div class="embed-fallback"><strong>Embed restricted</strong><a class="btn btn-youtube" href="${watchUrl}" target="_blank" rel="noopener noreferrer">Open on YouTube</a></div>`
          : `<iframe id="ytIframe" src="${embedUrl}" title="${escapeHtml(video.title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`}
      </div>
      <div class="pill-tabs">
        <button class="pill-tab ${state.player.tab === 'notes' ? 'active' : ''}" data-tab="notes" type="button">Notes</button>
        <button class="pill-tab ${state.player.tab === 'ai' ? 'active' : ''}" data-tab="ai" type="button">AI & DPP</button>
        <button class="pill-tab ${state.player.tab === 'videos' ? 'active' : ''}" data-tab="videos" type="button">Videos (${skill.videos.length})</button>
      </div>
      <div class="card" id="playerTabPanel"></div>
    `;
    document.getElementById('backToSkillsBtn').addEventListener('click', () => setView('home'));
    document.getElementById('toggleNoCookieBtn').addEventListener('click', () => { state.player.useNoCookie = !state.player.useNoCookie; state.player.embedFailed = false; renderPlayerView(container); });
    document.getElementById('markDoneBtn').addEventListener('click', async () => {
      if (!video.completed) { video.completed = true; await idbPut('skills', skill); awardXp(50, 'video'); toast('+50 XP!', 'success'); renderPlayerView(container); }
    });
    container.querySelectorAll('.pill-tab').forEach((b) => b.addEventListener('click', () => { state.player.tab = b.dataset.tab; renderPlayerView(container); }));
    renderPlayerTabPanel(skill, video, state.player.videoIndex);
  }

  function renderPlayerTabPanel(skill, video, videoIndex) {
    const panel = document.getElementById('playerTabPanel');
    const videoKey = `${skill.id}::${video.videoId || skill.playlistId || 'playlist'}::${videoIndex}`;
    if (state.player.tab === 'notes') {
      panel.innerHTML = `<textarea class="textarea copy-editor" id="notesArea" rows="12">${escapeHtml(state.player.notes)}</textarea>`;
      document.getElementById('notesArea').addEventListener('input', async (e) => {
        state.player.notes = e.target.value;
        await idbPut('notes', { videoKey, text: state.player.notes, previousText: state.player.previousNotes, updatedAt: Date.now() });
      });
      return;
    }
    if (state.player.tab === 'ai') {
      panel.innerHTML = `<button class="btn btn-primary btn-sm" id="analyzeNotesBtn" type="button">✨ Analyze Video & Make Copy Notes</button>`;
      document.getElementById('analyzeNotesBtn').addEventListener('click', () => requireGeminiKey(async () => {
        const ytUrl = video.videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}` : null;
        if (!ytUrl) return toast('No video ID found.', 'error');
        const out = await callGemini(`Write concise lecture-copy notes for "${video.title}" (${skill.name}).`, null, ytUrl);
        state.player.previousNotes = state.player.notes;
        state.player.notes = out;
        await idbPut('notes', { videoKey, text: out, previousText: state.player.previousNotes, updatedAt: Date.now() });
        state.player.tab = 'notes';
        renderPlayerView(document.getElementById('mainContent'));
      }));
      return;
    }
    panel.innerHTML = `
      <textarea class="textarea mono-area" id="appendVideoInput" rows="3" placeholder="Paste CSV rows, Markdown [Title](URL), or URLs..."></textarea>
      <button class="btn btn-primary btn-sm" id="appendVideoBtn" style="margin:8px 0 12px" type="button">+ Append Videos</button>
      <div class="chapter-list">${skill.videos.map((v, i) => `<div class="chapter-item ${i === videoIndex ? 'active' : ''}"><div><strong>${v.order ? `${v.order}. ` : `${i + 1}. `}${escapeHtml(v.title)}</strong><div class="skill-meta">${[v.duration && `⏱ ${v.duration}`, v.published && `📅 ${v.published}`].filter(Boolean).join(' · ')}</div></div><button class="btn btn-primary btn-sm" data-play="${i}" type="button">Play</button></div>`).join('')}</div>
    `;
    document.getElementById('appendVideoBtn').addEventListener('click', async () => {
      const entries = document.getElementById('appendVideoInput').value.split(/\r?\n/).map(parseVideoEntry).filter(Boolean);
      if (!entries.length) return toast('No valid entries.', 'error');
      skill.videos = skill.videos.filter((v) => !v.isPlaylistPlaceholder).concat(entries);
      await idbPut('skills', skill);
      openPlayer(skill.id, 0);
    });
    panel.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => openPlayer(skill.id, Number(b.dataset.play))));
  }

  function renderMistakesView(container) {
    container.innerHTML = `<div class="card"><h3>Mistake Bank (${state.mistakes.length})</h3></div>`;
  }
  function renderTimerView(container) {
    container.innerHTML = `<div class="card timer-box"><div class="timer-readout">25:00</div><p class="field-hint">Focus Timer ready.</p></div>`;
  }
  async function renderPortfolioView(container) {
    container.innerHTML = `<div class="card"><textarea class="textarea mono-area" rows="16" readonly>${escapeHtml(await buildPortfolioMarkdown())}</textarea></div>`;
  }
  async function buildPortfolioMarkdown(filterSkillId = null) {
    const skills = filterSkillId ? state.skills.filter((s) => s.id === filterSkillId) : state.skills;
    return ['# SkillEarn Portfolio', ...skills.map((s) => `## ${s.name} (${computeSkillProgress(s)}%)`)].join('\n\n');
  }
  async function openPortfolioModal(skillId = null) {
    document.getElementById('portfolioOutput').value = await buildPortfolioMarkdown(skillId);
    document.getElementById('portfolioModal').classList.remove('hidden');
  }
  async function renderSettingsView(container) {
    const s = state.settings;
    container.innerHTML = `
      <div class="settings-grid">
        <section class="card">
          <h3 style="margin:0 0 10px">Gemini API Key</h3>
          <input class="input" id="settingsGeminiKey" type="password" value="${escapeHtml(getGeminiKey())}" placeholder="AIza..." />
          <label class="field-label" for="settingsModelSelect">Model</label>
          <select class="select" id="settingsModelSelect">
            <option value="gemini-3.5-flash-lite" ${s.geminiModel === 'gemini-3.5-flash-lite' ? 'selected' : ''}>gemini-3.5-flash-lite</option>
            <option value="gemini-2.5-flash" ${s.geminiModel === 'gemini-2.5-flash' ? 'selected' : ''}>gemini-2.5-flash</option>
          </select>
          <div class="row-gap" style="margin-top:12px">
            <button class="btn btn-primary btn-sm" id="saveSettingsBtn" type="button">Save Settings</button>
            <button class="btn btn-secondary btn-sm" id="goHelpFromSettingsBtn" type="button">Open Help &amp; SkillUp Tech</button>
          </div>
        </section>
      </div>
    `;
    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
      const k = document.getElementById('settingsGeminiKey').value.trim();
      if (k) localStorage.setItem(LS_KEYS.GEMINI_KEY, k); else localStorage.removeItem(LS_KEYS.GEMINI_KEY);
      state.settings.geminiModel = document.getElementById('settingsModelSelect').value;
      saveJson(LS_KEYS.SETTINGS, state.settings);
      toast('Settings saved.', 'success');
    });
    document.getElementById('goHelpFromSettingsBtn').addEventListener('click', () => setView('help'));
  }

  function openAddSkillModal() {
    document.getElementById('addSkillForm').reset();
    document.getElementById('addSkillModal').classList.remove('hidden');
  }

  async function createSkillFromInput(name, playlistUrl, lines) {
    const playlistId = parsePlaylistId(playlistUrl);
    const seen = new Set();
    const videos = [];
    for (const line of lines) {
      const entry = parseVideoEntry(line);
      if (entry && !seen.has(entry.videoId)) { seen.add(entry.videoId); videos.push(entry); }
    }
    videos.sort((a, b) => (a.order ?? 999999) - (b.order ?? 999999));
    if (!playlistId && !videos.length) return toast('Enter a playlist URL, CSV file/rows, or video links.', 'error');
    const skill = { id: `skill_${Date.now()}`, name: name.trim(), playlistUrl: playlistUrl.trim(), playlistId, videos, createdAt: Date.now() };
    await idbPut('skills', skill);
    await refreshAllStores();
    document.getElementById('addSkillModal').classList.add('hidden');
    toast(`Added "${skill.name}" (${videos.length} lesson(s)).`, 'success');
    renderMainView();
  }

  function openRenameModal(skillId) {
    const skill = state.skills.find((s) => s.id === skillId);
    if (!skill) return;
    document.getElementById('renameSkillId').value = skill.id;
    document.getElementById('renameSkillInput').value = skill.name;
    document.getElementById('renameSkillModal').classList.remove('hidden');
  }

  function bindGlobalEvents() {
    document.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => setView(btn.dataset.view)));
    document.getElementById('headerSettingsBtn').addEventListener('click', () => setView('settings'));
    document.getElementById('headerHelpBtn').addEventListener('click', () => setView('help'));
    document.getElementById('themeToggleBtn').addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));

    // Footer dialog
    document.getElementById('openFooterDialogBtn').addEventListener('click', () => document.getElementById('footerInfoModal').classList.remove('hidden'));
    document.getElementById('closeFooterInfoBtn').addEventListener('click', () => document.getElementById('footerInfoModal').classList.add('hidden'));
    document.getElementById('footerAddSkillBtn').addEventListener('click', () => {
      document.getElementById('footerInfoModal').classList.add('hidden');
      openAddSkillModal();
    });
    document.getElementById('footerCsvDropInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      document.getElementById('footerInfoModal').classList.add('hidden');
      openAddSkillModal();
      document.getElementById('skillNameInput').value = file.name.replace(/\.csv$/i, '');
      document.getElementById('videoUrlsInput').value = text;
    });

    // CSV file input inside Add Skill modal
    document.getElementById('csvFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const existing = document.getElementById('videoUrlsInput').value.trim();
      const text = await file.text();
      document.getElementById('videoUrlsInput').value = existing ? `${existing}\n${text}` : text;
      if (!document.getElementById('skillNameInput').value.trim()) {
        document.getElementById('skillNameInput').value = file.name.replace(/\.csv$/i, '');
      }
    });

    // Modals
    document.getElementById('closeAddSkillBtn').addEventListener('click', () => document.getElementById('addSkillModal').classList.add('hidden'));
    document.getElementById('cancelAddSkillBtn').addEventListener('click', () => document.getElementById('addSkillModal').classList.add('hidden'));
    document.getElementById('addSkillForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await createSkillFromInput(
        document.getElementById('skillNameInput').value,
        document.getElementById('playlistUrlInput').value,
        document.getElementById('videoUrlsInput').value.split(/\r?\n/)
      );
    });

    document.getElementById('closeRenameSkillBtn').addEventListener('click', () => document.getElementById('renameSkillModal').classList.add('hidden'));
    document.getElementById('cancelRenameSkillBtn').addEventListener('click', () => document.getElementById('renameSkillModal').classList.add('hidden'));
    document.getElementById('renameSkillForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const skill = state.skills.find((s) => s.id === document.getElementById('renameSkillId').value);
      if (!skill) return;
      skill.name = document.getElementById('renameSkillInput').value.trim();
      await idbPut('skills', skill);
      await refreshAllStores();
      document.getElementById('renameSkillModal').classList.add('hidden');
      renderMainView();
    });

    document.getElementById('closeGeminiKeyBtn').addEventListener('click', () => document.getElementById('geminiKeyModal').classList.add('hidden'));
    document.getElementById('cancelGeminiKeyBtn').addEventListener('click', () => document.getElementById('geminiKeyModal').classList.add('hidden'));
    document.getElementById('geminiKeyForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const k = document.getElementById('modalGeminiKeyInput').value.trim();
      if (!k) return;
      localStorage.setItem(LS_KEYS.GEMINI_KEY, k);
      document.getElementById('geminiKeyModal').classList.add('hidden');
      const fn = state.pendingGeminiAction;
      state.pendingGeminiAction = null;
      if (fn) await fn();
    });

    document.getElementById('closePortfolioBtn').addEventListener('click', () => document.getElementById('portfolioModal').classList.add('hidden'));
    document.getElementById('copyPortfolioMdBtn').addEventListener('click', () => copyToClipboard(document.getElementById('portfolioOutput').value));
    document.getElementById('downloadPortfolioHtmlBtn').addEventListener('click', () => downloadText('skillearn-portfolio.html', document.getElementById('portfolioOutput').value, 'text/plain'));
    document.getElementById('printPortfolioBtn').addEventListener('click', () => window.print());

    document.getElementById('resumeBtn').addEventListener('click', () => state.resume && openPlayer(state.resume.skillId, state.resume.videoIndex));
    document.getElementById('dismissResumeBtn').addEventListener('click', () => { state.resume = null; localStorage.removeItem(LS_KEYS.RESUME); renderResumeBanner(); });
  }

  async function init() {
    applyTheme(localStorage.getItem(LS_KEYS.THEME) || 'light');
    renderTopbarStats();
    bindGlobalEvents();
    state.db = await openDB();
    await refreshAllStores();
    renderResumeBanner();
    renderMainView();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  init().catch((err) => toast(`Init error: ${err.message}`, 'error'));
})();