/* SkillEarn — Reactive To-Do Store (Top Dropdown + Home Center Sidebar) */
import { safeReadJson, safeWriteJson } from './storage.js';

export const TODOS_STORAGE_KEY = 'skillearn_todos';

let todos = [];
const listeners = new Set();

function isValidTodoList(arr) {
  return Array.isArray(arr);
}

function normalizeTodos(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t) => t && typeof t === 'object' && typeof t.text === 'string' && t.text.trim().length > 0 && !t.checked)
    .map((t, idx) => ({
      id: typeof t.id === 'string' && t.id.trim() ? t.id : `td_${Date.now()}_${idx}`,
      text: t.text.trim().slice(0, 140),
      checked: false,
      createdAt: Number.isFinite(Number(t.createdAt)) ? Number(t.createdAt) : Date.now()
    }));
}

function persistAndNotify() {
  safeWriteJson(TODOS_STORAGE_KEY, todos);
  listeners.forEach((fn) => {
    try { fn(todos.slice()); } catch {}
  });
}

export function initTodoStore() {
  todos = normalizeTodos(safeReadJson(TODOS_STORAGE_KEY, [], isValidTodoList));
  return todos.slice();
}

export function getTodos() {
  return todos.slice();
}

export function hasUncheckedTodos() {
  return todos.some((t) => !t.checked);
}

export function getPendingTodoCount() {
  return todos.filter((t) => !t.checked).length;
}

export function subscribeTodos(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function addTodo(rawText) {
  const text = String(rawText || '').trim().slice(0, 140);
  if (!text) return null;
  const item = {
    id: `td_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    checked: false,
    createdAt: Date.now()
  };
  todos = [item, ...todos];
  persistAndNotify();
  return item;
}

/**
 * Auto-delete on check: removes item immediately from store, persists, and notifies all views.
 */
export function completeAndDeleteTodo(todoId) {
  const exists = todos.some((t) => t.id === todoId);
  if (!exists) return false;
  todos = todos.filter((t) => t.id !== todoId);
  persistAndNotify();
  return true;
}

export function replaceTodos(nextTodos) {
  todos = normalizeTodos(nextTodos);
  persistAndNotify();
  return todos.slice();
}

export function clearTodos() {
  todos = [];
  persistAndNotify();
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Render the exact synced task list with auto-delete checkboxes into a container element.
 */
export function renderTodoListInto(listEl, onCompleted = null) {
  if (!listEl) return;
  if (!todos.length) {
    listEl.innerHTML = '<div class="todo-empty">No pending tasks. Checking a box auto-removes it!</div>';
    return;
  }
  listEl.innerHTML = todos.map((t) => `
    <label class="todo-item" data-todo-id="${escapeHtml(t.id)}">
      <input type="checkbox" aria-label="Complete ${escapeHtml(t.text)}" />
      <span class="todo-item-text">${escapeHtml(t.text)}</span>
    </label>
  `).join('');

  listEl.querySelectorAll('.todo-item input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      if (!e.target.checked) return;
      const row = e.target.closest('.todo-item');
      const id = row?.dataset.todoId;
      if (!id) return;
      if (row) row.classList.add('is-removing');
      setTimeout(() => {
        const deleted = completeAndDeleteTodo(id);
        if (deleted && typeof onCompleted === 'function') onCompleted(id);
      }, 160);
    });
  });
}

export function syncTodoUiElements({ onCompleted = null } = {}) {
  const count = getPendingTodoCount();
  const badge = document.getElementById('todoTopBadge');
  if (badge) {
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count === 0);
  }
  const ddCount = document.getElementById('todoDropdownCount');
  if (ddCount) ddCount.textContent = `${count} left`;
  const homeCount = document.getElementById('homeTodoCount');
  if (homeCount) homeCount.textContent = `${count} left`;
  renderTodoListInto(document.getElementById('todoDropdownList'), onCompleted);
  renderTodoListInto(document.getElementById('homeTodoList'), onCompleted);
}
