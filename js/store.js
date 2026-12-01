// Persistent storage: recordings in IndexedDB, progress in localStorage.
// Data is versioned and never cleared by app updates.
import { dayKey } from './util.js';

const DB_NAME = 'diksiyon-atolyesi';
const DB_VER = 1;
const LS_KEY = 'diksiyon.progress.v1';

let dbp;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VER);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('recordings')) {
          const s = d.createObjectStore('recordings', { keyPath: 'id' });
          s.createIndex('key', 'key');
          s.createIndex('created', 'created');
        }
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction('recordings', mode);
    const out = fn(t.objectStore('recordings'));
    t.oncomplete = () => res(out && 'result' in out ? out.result : out);
    t.onerror = () => rej(t.error);
  }));
}

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(what) { listeners.forEach(fn => { try { fn(what); } catch (e) { console.error(e); } }); }

export async function addRecording(rec) {
  rec.id = rec.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
  rec.created = rec.created || Date.now();
  await tx('readwrite', s => s.put(rec));
  logActivity({ recs: 1, sec: rec.duration || 0 });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  emit('recordings');
  return rec;
}

export function listRecordings(key) {
  return tx('readonly', s => key ? s.index('key').getAll(key) : s.getAll())
    .then(list => (list || []).sort((a, b) => b.created - a.created));
}

export async function deleteRecording(id) {
  await tx('readwrite', s => s.delete(id));
  emit('recordings');
}

export async function countsByKey() {
  const all = await listRecordings();
  const m = new Map();
  for (const r of all) m.set(r.key, (m.get(r.key) || 0) + 1);
  return m;
}

// ------------------------------------------------------------------ progress
const DEFAULT = () => ({
  version: 1, created: Date.now(),
  settings: { lang: 'tr', raw: true, beep: true, programStart: null },
  done: {},            // exerciseId -> timestamp
  activity: {},        // YYYY-MM-DD -> {recs, sec, ex, breath}
  measures: [],        // {type:'a'|'s'|'z', value, t}
  wpm: [],             // {key, value, t}
  checks: [],          // {key, score, t}
  lastPos: {},         // lang -> section id
});

let state;
export function progress() {
  if (!state) {
    try { state = Object.assign(DEFAULT(), JSON.parse(localStorage.getItem(LS_KEY) || '{}')); }
    catch { state = DEFAULT(); }
    state.settings = Object.assign(DEFAULT().settings, state.settings || {});
  }
  return state;
}
export function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { console.warn(e); }
  emit('progress');
}
export function setting(k, v) {
  const p = progress();
  if (v === undefined) return p.settings[k];
  p.settings[k] = v; save();
}
export function logActivity(delta) {
  const p = progress(), k = dayKey();
  const a = p.activity[k] || (p.activity[k] = { recs: 0, sec: 0, ex: 0, breath: 0 });
  for (const [kk, v] of Object.entries(delta)) a[kk] = (a[kk] || 0) + v;
  save();
}
export function toggleDone(id) {
  const p = progress();
  if (p.done[id]) delete p.done[id];
  else { p.done[id] = Date.now(); logActivity({ ex: 1 }); }
  save();
  return !!p.done[id];
}
export function isDone(id) { return !!progress().done[id]; }
export function addMeasure(type, value) { progress().measures.push({ type, value: +value.toFixed(2), t: Date.now() }); logActivity({ breath: 1 }); }
export function addWpm(key, value) { progress().wpm.push({ key, value: Math.round(value), t: Date.now() }); save(); }
export function addCheck(key, score) { progress().checks.push({ key, score: Math.round(score), t: Date.now() }); logActivity({ ex: 0 }); }

export function streak() {
  const a = progress().activity;
  let n = 0;
  const d = new Date();
  if (!a[dayKey(d)]) d.setDate(d.getDate() - 1);   // today not yet practised: count from yesterday
  while (a[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function exportProgress() {
  return new Blob([JSON.stringify(progress(), null, 1)], { type: 'application/json' });
}
export function importProgress(json) {
  const data = JSON.parse(json);
  if (!data || typeof data !== 'object' || !('done' in data)) throw new Error('Geçersiz yedek dosyası');
  const cur = progress();
  // merge: keep the union so that importing never loses data
  cur.done = Object.assign({}, data.done, cur.done);
  for (const [k, v] of Object.entries(data.activity || {})) {
    const c = cur.activity[k];
    cur.activity[k] = c ? { recs: Math.max(c.recs || 0, v.recs || 0), sec: Math.max(c.sec || 0, v.sec || 0), ex: Math.max(c.ex || 0, v.ex || 0), breath: Math.max(c.breath || 0, v.breath || 0) } : v;
  }
  const merge = (a = [], b = []) => {
    const seen = new Set(a.map(x => JSON.stringify(x)));
    return a.concat(b.filter(x => !seen.has(JSON.stringify(x)))).sort((x, y) => x.t - y.t);
  };
  cur.measures = merge(cur.measures, data.measures);
  cur.wpm = merge(cur.wpm, data.wpm);
  cur.checks = merge(cur.checks, data.checks);
  if (data.settings && data.settings.programStart && !cur.settings.programStart) cur.settings.programStart = data.settings.programStart;
  save();
}
