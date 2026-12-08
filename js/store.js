import { DEFAULT_ROSTER } from './roster.js';

const K = { roster: 'amas.roster', current: 'amas.current', history: 'amas.history', draft: 'amas.draft' };

const read = (k, fallback) => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch (e) { console.error('Salvataggio fallito', e); return false; }
};

export function getRoster() {
  const saved = read(K.roster, null);
  if (!saved) return DEFAULT_ROSTER.map((p) => ({ ...p }));
  // Aggiunge eventuali nuovi giocatori della rosa di default mai visti prima.
  const ids = new Set(saved.map((p) => p.id));
  return [...saved, ...DEFAULT_ROSTER.filter((p) => !ids.has(p.id))];
}
export const saveRoster = (r) => write(K.roster, r);

export const getCurrent = () => read(K.current, null);
export const saveCurrent = (m) => write(K.current, m);
export const clearCurrent = () => localStorage.removeItem(K.current);

export const getDraft = () => read(K.draft, null);
export const saveDraft = (d) => write(K.draft, d);
export const clearDraft = () => localStorage.removeItem(K.draft);

export const getHistory = () => read(K.history, []);
export function archiveLocal(match) {
  const h = getHistory().filter((m) => m.id !== match.id);
  h.unshift(match);
  write(K.history, h);
}
export function deleteLocal(id) {
  write(K.history, getHistory().filter((m) => m.id !== id));
}

// Chiede al browser di non cancellare i dati sotto pressione di spazio.
export function persist() { navigator.storage?.persist?.().catch(() => {}); }
