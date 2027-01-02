/* SkillEarn — Video Resume Persistence (HTML5 <video> & YouTube IFrame API) */
import { safeReadJson, safeWriteJson, formatTimestamp } from './storage.js';

export const VIDEO_PROGRESS_KEY = 'skillearn_video_progress';

const THROTTLE_MS = 4000;
const COMPLETION_THRESHOLD = 0.97;

let lastSaveAt = 0;
let ytApiPromise = null;
let ytPlayer = null;
let ytPollId = null;
let activeTarget = null;
let boundVideoCleanup = null;
let lifecycleBound = false;

function isValidProgressMap(obj) {
  return Boolean(obj && typeof obj === 'object' && !Array.isArray(obj));
}

export function loadVideoProgressMap() {
  return safeReadJson(VIDEO_PROGRESS_KEY, {}, isValidProgressMap);
}

export function replaceVideoProgressMap(nextMap) {
  if (!isValidProgressMap(nextMap)) return false;
  return safeWriteJson(VIDEO_PROGRESS_KEY, nextMap);
}

export function getSavedVideoTime(lectureId) {
  if (!lectureId) return 0;
  const map = loadVideoProgressMap();
  const rec = map[lectureId];
  if (!rec) return 0;
  const time = typeof rec === 'number' ? rec : Number(rec.time || 0);
  const duration = typeof rec === 'object' ? Number(rec.duration || 0) : 0;
  if (!Number.isFinite(time) || time <= 1) return 0;
  if (duration > 0 && time / duration >= COMPLETION_THRESHOLD) return 0;
  return time;
}

export function saveVideoTime(lectureId, currentTime, duration = 0) {
  if (!lectureId || !Number.isFinite(currentTime)) return;
  const map = loadVideoProgressMap();
  if (currentTime <= 1 || (duration > 0 && currentTime / duration >= COMPLETION_THRESHOLD)) {
    delete map[lectureId];
  } else {
    map[lectureId] = {
      time: Math.floor(currentTime * 10) / 10,
      duration: Number.isFinite(duration) && duration > 0 ? Math.floor(duration * 10) / 10 : 0,
      updatedAt: Date.now()
    };
  }
  safeWriteJson(VIDEO_PROGRESS_KEY, map);
}

export function clearVideoTime(lectureId) {
  if (!lectureId) return;
  const map = loadVideoProgressMap();
  if (lectureId in map) {
    delete map[lectureId];
    safeWriteJson(VIDEO_PROGRESS_KEY, map);
  }
}

function recordProgress(lectureId, currentTime, duration, { force = false, onCompleted = null } = {}) {
  const now = Date.now();
  if (!force && now - lastSaveAt < THROTTLE_MS) return;
  lastSaveAt = now;

  if (duration > 0 && currentTime / duration >= COMPLETION_THRESHOLD) {
    clearVideoTime(lectureId);
    if (typeof onCompleted === 'function') onCompleted(lectureId);
    return;
  }
  if (currentTime > 1) saveVideoTime(lectureId, currentTime, duration);
}

export function flushActiveVideoProgress() {
  if (!activeTarget) return;
  const { lectureId, videoEl, onCompleted } = activeTarget;

  if (videoEl && !Number.isNaN(videoEl.currentTime)) {
    recordProgress(lectureId, videoEl.currentTime, videoEl.duration || 0, { force: true, onCompleted });
    return;
  }
  if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
    try {
      const cur = Number(ytPlayer.getCurrentTime() || 0);
      const dur = Number(ytPlayer.getDuration?.() || 0);
      recordProgress(lectureId, cur, dur, { force: true, onCompleted });
    } catch {}
  }
}

function handleVisibilityHide() {
  if (document.visibilityState === 'hidden') {
    flushActiveVideoProgress();
  }
}

export function bindVideoResumeLifecycle() {
  if (lifecycleBound) return;
  lifecycleBound = true;
  document.addEventListener('visibilitychange', handleVisibilityHide);
  window.addEventListener('pagehide', flushActiveVideoProgress);
}

export function destroyVideoTracker() {
  if (ytPollId) {
    clearInterval(ytPollId);
    ytPollId = null;
  }
  if (ytPlayer) {
    try { ytPlayer.destroy?.(); } catch {}
    ytPlayer = null;
  }
  if (typeof boundVideoCleanup === 'function') {
    boundVideoCleanup();
    boundVideoCleanup = null;
  }
  activeTarget = null;
}

/**
 * Attach persistence listeners to a native HTML5 <video> element.
 */
export function attachHtml5VideoTracker(videoEl, lectureId, { onResumed = null, onCompleted = null } = {}) {
  destroyVideoTracker();
  if (!videoEl || !lectureId) return;

  activeTarget = { lectureId, videoEl, onCompleted };

  const onLoaded = () => {
    const saved = getSavedVideoTime(lectureId);
    const dur = videoEl.duration || 0;
    if (saved > 1 && (!dur || saved / dur < COMPLETION_THRESHOLD)) {
      try { videoEl.currentTime = saved; } catch {}
      if (typeof onResumed === 'function') onResumed(saved, formatTimestamp(saved));
    }
  };
  const onTimeUpdate = () => recordProgress(lectureId, videoEl.currentTime, videoEl.duration || 0, { onCompleted });
  const onImmediate = () => recordProgress(lectureId, videoEl.currentTime, videoEl.duration || 0, { force: true, onCompleted });
  const onEnded = () => recordProgress(lectureId, videoEl.duration || 1, videoEl.duration || 1, { force: true, onCompleted });

  videoEl.addEventListener('loadedmetadata', onLoaded);
  videoEl.addEventListener('timeupdate', onTimeUpdate);
  videoEl.addEventListener('pause', onImmediate);
  videoEl.addEventListener('seeking', onImmediate);
  videoEl.addEventListener('ratechange', onImmediate);
  videoEl.addEventListener('ended', onEnded);

  boundVideoCleanup = () => {
    videoEl.removeEventListener('loadedmetadata', onLoaded);
    videoEl.removeEventListener('timeupdate', onTimeUpdate);
    videoEl.removeEventListener('pause', onImmediate);
    videoEl.removeEventListener('seeking', onImmediate);
    videoEl.removeEventListener('ratechange', onImmediate);
    videoEl.removeEventListener('ended', onEnded);
  };
}

function ensureYouTubeIframeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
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
  return ytApiPromise;
}

/**
 * Attach persistence polling & seek restoration to a YouTube <iframe>.
 * Gracefully degrades to the embed URL's `start=` param if offline/blocked.
 */
export async function attachYouTubeVideoTracker(iframeId, lectureId, { onResumed = null, onCompleted = null } = {}) {
  destroyVideoTracker();
  const iframe = document.getElementById(iframeId);
  if (!iframe || !lectureId) return;

  activeTarget = { lectureId, videoEl: null, onCompleted };

  const saved = getSavedVideoTime(lectureId);
  if (saved > 1 && typeof onResumed === 'function') {
    onResumed(saved, formatTimestamp(saved));
  }

  const YT = await ensureYouTubeIframeApi();
  if (!YT || !YT.Player || !document.getElementById(iframeId) || activeTarget?.lectureId !== lectureId) return;

  try {
    ytPlayer = new YT.Player(iframeId, {
      events: {
        onReady: (ev) => {
          const dur = Number(ev.target.getDuration?.() || 0);
          if (saved > 1 && (!dur || saved / dur < COMPLETION_THRESHOLD)) {
            const cur = Number(ev.target.getCurrentTime?.() || 0);
            if (Math.abs(cur - saved) > 2) {
              try { ev.target.seekTo(saved, true); } catch {}
            }
          }
        },
        onStateChange: (ev) => {
          if (ev.data === YT.PlayerState.PLAYING) {
            if (ytPollId) clearInterval(ytPollId);
            ytPollId = setInterval(() => {
              try {
                const cur = Number(ev.target.getCurrentTime?.() || 0);
                const dur = Number(ev.target.getDuration?.() || 0);
                recordProgress(lectureId, cur, dur, { onCompleted });
              } catch {}
            }, THROTTLE_MS);
          } else if (ev.data === YT.PlayerState.PAUSED) {
            if (ytPollId) { clearInterval(ytPollId); ytPollId = null; }
            try {
              recordProgress(lectureId, Number(ev.target.getCurrentTime?.() || 0), Number(ev.target.getDuration?.() || 0), { force: true, onCompleted });
            } catch {}
          } else if (ev.data === YT.PlayerState.ENDED) {
            if (ytPollId) { clearInterval(ytPollId); ytPollId = null; }
            const dur = Number(ev.target.getDuration?.() || 1);
            recordProgress(lectureId, dur, dur, { force: true, onCompleted });
          }
        }
      }
    });
  } catch {
    /* Fall back silently to URL `start=` resume */
  }
}

export { formatTimestamp };
