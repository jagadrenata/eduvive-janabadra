"use client";

const DB_NAME = "eduvive-offline";
const STORE = "queue";

export type QueuedMutation =
  | { kind: "log"; payload: { tactic_id: string; date: string; done?: boolean; count?: number; note?: string; client_id?: string } }
  | { kind: "time"; payload: { tacticId: string; date: string; time: string | null; client_id?: string } }
  | { kind: "dailyNote"; payload: { date: string; note: string; client_id?: string } };

/** Id unik per perubahan offline untuk idempotensi server (PRD F18.3). */
export function newClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

type StoredMutation = QueuedMutation & { id?: number; createdAt: number };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Fallback localStorage bila IndexedDB tidak tersedia (mode privat sebagian browser). */
function lsKey() {
  return "eduvive-offline-queue";
}
function lsRead(): StoredMutation[] {
  try {
    return JSON.parse(localStorage.getItem(lsKey()) ?? "[]") as StoredMutation[];
  } catch {
    return [];
  }
}
function lsWrite(items: StoredMutation[]) {
  try {
    localStorage.setItem(lsKey(), JSON.stringify(items));
  } catch {
    // Penyimpanan penuh: abaikan, pengguna tetap melihat toast gagal.
  }
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = fn(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
  });
}

export async function enqueueOffline(mutation: QueuedMutation): Promise<void> {
  const item: StoredMutation = { ...mutation, createdAt: Date.now() };
  try {
    await withStore("readwrite", (store) => store.add(item));
  } catch {
    const items = lsRead();
    items.push({ ...item, id: Date.now() + Math.random() });
    lsWrite(items);
  }
  window.dispatchEvent(new Event("eduvive:queue"));
}

export async function readOfflineQueue(): Promise<StoredMutation[]> {
  try {
    return (await withStore("readonly", (store) => store.getAll())) as StoredMutation[];
  } catch {
    return lsRead();
  }
}

export async function removeOfflineItem(id: number): Promise<void> {
  try {
    await withStore("readwrite", (store) => store.delete(id));
  } catch {
    lsWrite(lsRead().filter((i) => i.id !== id));
  }
}

export async function offlineQueueCount(): Promise<number> {
  try {
    return await withStore("readonly", (store) => store.count());
  } catch {
    return lsRead().length;
  }
}
