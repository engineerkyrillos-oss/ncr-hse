import { Report, Settings } from './types';

const DB_NAME = 'ncr-hse';
const STORE = 'kv';
const LS_KEY = 'ncr-hse-v1';
const SET_KEY = 'ncr-hse-settings';

let dbp: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/** يحفظ كل التقارير؛ لو تعذّر التخزين يرجع false حتى تُعرض رسالة للمستخدم */
export async function saveReports(reports: Report[]): Promise<boolean> {
  const ok = await idbSet('reports', reports);
  if (ok) return true;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(reports));
    return true;
  } catch {
    return false;
  }
}

export async function loadReports(): Promise<Report[]> {
  const fromIdb = await idbGet<Report[]>('reports');
  if (Array.isArray(fromIdb)) return fromIdb;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function loadSettings(): Settings {
  const base: Settings = { font: 'IBM Plex Sans Arabic', zoom: 0, lang: 'ar', theme: 'light', mail: {} };
  try {
    const raw = localStorage.getItem(SET_KEY);
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch {}
  return base;
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SET_KEY, JSON.stringify(s));
  } catch {}
}

/** يقبل نسخة احتياطية بصيغة ncr-beta (NCR_backup.json) أو صيغة هذا النظام */
export function parseBackup(text: string): Report[] {
  const data = JSON.parse(text);
  const arr = Array.isArray(data) ? data : Array.isArray(data?.reports) ? data.reports : null;
  if (!arr) throw new Error('bad file');
  return arr.map((r: any) => ({
    ...r,
    id: +r.id || Date.now() + Math.floor(Math.random() * 1000),
    sev: r.sev ?? '',
  })) as Report[];
}
