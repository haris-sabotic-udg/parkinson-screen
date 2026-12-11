// Lokalno čuvanje rezultata u IndexedDB. Ništa se ne šalje na server.
import type { TestResult } from '../types';

const DB_NAME = 'parkinson-screen';
const DB_VERSION = 1;
const STORE = 'results';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
        store.createIndex('type', 'type');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

const listeners = new Set<() => void>();
export function onResultsChanged(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function notify() {
  listeners.forEach((l) => l());
}

export async function saveResult(r: TestResult): Promise<void> {
  await tx('readwrite', (s) => s.put(r));
  notify();
}

export async function saveResults(rs: TestResult[]): Promise<void> {
  await tx('readwrite', (s) => {
    rs.forEach((r) => s.put(r));
  });
  notify();
}

export async function getAllResults(): Promise<TestResult[]> {
  const all = (await tx<TestResult[]>('readonly', (s) => s.getAll())) ?? [];
  return all.sort((a, b) => a.createdAt - b.createdAt);
}

export async function getResult(id: string): Promise<TestResult | undefined> {
  return tx<TestResult>('readonly', (s) => s.get(id));
}

export async function deleteResult(id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
  notify();
}

export async function deleteWhere(pred: (r: TestResult) => boolean): Promise<number> {
  const all = await getAllResults();
  const ids = all.filter(pred).map((r) => r.id);
  await tx('readwrite', (s) => {
    ids.forEach((id) => s.delete(id));
  });
  notify();
  return ids.length;
}

/** Potpuno brisanje istorije testiranja (briše i samu bazu). */
export async function clearAll(): Promise<void> {
  await tx('readwrite', (s) => s.clear());
  notify();
}
