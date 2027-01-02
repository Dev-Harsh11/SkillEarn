/* SkillEarn — PWA Service Worker Registration & Update Button Controller */

let swReg = null;
let waitingWorker = null;
let refreshing = false;
let controllerChangeHandler = null;
let messageHandler = null;
let onUpdateCallback = null;
let onNavigateCallback = null;

export function getServiceWorkerReg() {
  return swReg;
}

export function hasWaitingUpdate() {
  return Boolean(waitingWorker);
}

export function syncUpdateButtonUi() {
  const btn = document.getElementById('updateAppBtn');
  const row = document.getElementById('updateAppRow');
  const available = Boolean(waitingWorker);
  if (btn) btn.classList.toggle('hidden', !available);
  if (row) row.classList.toggle('hidden', !available);
}

export function applyWaitingUpdate(buttonEl = null) {
  if (!waitingWorker) return false;
  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = 'Updating...';
  }
  try {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    return true;
  } catch {
    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.textContent = 'Update App';
    }
    return false;
  }
}

export function initPwaUpdate({ onUpdateAvailable = null, onNavigate = null, onReady = null } = {}) {
  destroyPwaUpdate();
  onUpdateCallback = onUpdateAvailable;
  onNavigateCallback = onNavigate;

  if (!('serviceWorker' in navigator)) return null;

  controllerChangeHandler = () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', controllerChangeHandler);

  messageHandler = (event) => {
    if (event.data?.type === 'NOTIFICATION_NAVIGATE' && typeof onNavigateCallback === 'function') {
      onNavigateCallback(event.data.route, event.data.url || '');
    }
  };
  navigator.serviceWorker.addEventListener('message', messageHandler);

  navigator.serviceWorker.register('./sw.js').then((reg) => {
    swReg = reg;
    if (typeof onReady === 'function') onReady(reg);

    if (reg.waiting) {
      waitingWorker = reg.waiting;
      syncUpdateButtonUi();
      if (typeof onUpdateCallback === 'function') onUpdateCallback(reg.waiting);
    }

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          waitingWorker = installing;
          syncUpdateButtonUi();
          if (typeof onUpdateCallback === 'function') onUpdateCallback(installing);
        }
      });
    });
  }).catch(() => {});

  return true;
}

export function destroyPwaUpdate() {
  if ('serviceWorker' in navigator) {
    if (controllerChangeHandler) {
      navigator.serviceWorker.removeEventListener('controllerchange', controllerChangeHandler);
      controllerChangeHandler = null;
    }
    if (messageHandler) {
      navigator.serviceWorker.removeEventListener('message', messageHandler);
      messageHandler = null;
    }
  }
}
