import { DevicePresence, DeviceType, OperationalState, StateOp, VectorClock } from '@shared/types';

const DB_NAME = 'statesync_web_db';
const DB_VERSION = 1;

export interface LocalSessionRecord {
  sessionId: string;
  state: OperationalState;
  vectorClock: VectorClock;
  lastAckSeq: number;
  lastRemoteDeviceLabel?: string;
  lastRemoteDeviceType?: DeviceType;
  savedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'sessionId' });
      }
      if (!db.objectStoreNames.contains('outbox')) {
        const outbox = db.createObjectStore('outbox', { keyPath: 'opId' });
        outbox.createIndex('sessionId', 'sessionId', { unique: false });
      }
      if (!db.objectStoreNames.contains('oplog')) {
        const oplog = db.createObjectStore('oplog', { keyPath: 'opId' });
        oplog.createIndex('sessionId', 'sessionId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalSession(record: LocalSessionRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    tx.objectStore('sessions').put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalSession(sessionId: string): Promise<LocalSessionRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readonly');
    const req = tx.objectStore('sessions').get(sessionId);
    req.onsuccess = () => resolve((req.result as LocalSessionRecord) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteLocalSession(sessionId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['sessions', 'outbox', 'oplog'], 'readwrite');
    tx.objectStore('sessions').delete(sessionId);

    const outboxIdx = tx.objectStore('outbox').index('sessionId');
    const outboxReq = outboxIdx.getAllKeys(sessionId);
    outboxReq.onsuccess = () => {
      for (const k of outboxReq.result) tx.objectStore('outbox').delete(k);
    };

    const logIdx = tx.objectStore('oplog').index('sessionId');
    const logReq = logIdx.getAllKeys(sessionId);
    logReq.onsuccess = () => {
      for (const k of logReq.result) tx.objectStore('oplog').delete(k);
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function enqueueOutboxOp(op: StateOp): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readwrite');
    tx.objectStore('outbox').put(op);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOutboxOps(sessionId: string): Promise<StateOp[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readonly');
    const idx = tx.objectStore('outbox').index('sessionId');
    const req = idx.getAll(sessionId);
    req.onsuccess = () => {
      const ops = (req.result as StateOp[]) || [];
      ops.sort((a, b) => a.timestamp - b.timestamp);
      resolve(ops);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function removeOutboxOps(opIds: string[]): Promise<void> {
  if (opIds.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readwrite');
    const store = tx.objectStore('outbox');
    for (const id of opIds) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function appendLocalOpLog(op: StateOp): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('oplog', 'readwrite');
    tx.objectStore('oplog').put(op);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getLocalOpLog(sessionId: string, limit = 80): Promise<StateOp[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('oplog', 'readonly');
    const idx = tx.objectStore('oplog').index('sessionId');
    const req = idx.getAll(sessionId);
    req.onsuccess = () => {
      const ops = (req.result as StateOp[]) || [];
      ops.sort((a, b) => b.timestamp - a.timestamp);
      resolve(ops.slice(0, limit));
    };
    req.onerror = () => reject(req.error);
  });
}

// ---------- Persistent Device Identity ----------

const DEVICE_STORAGE_KEY = 'statesync_device_identity_v1';

function detectBrowserName(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/')) return 'Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  return 'Browser';
}

function detectDeviceType(): DeviceType {
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'laptop';
}

export function getOrCreateDeviceIdentity(): DevicePresence {
  try {
    const raw = sessionStorage.getItem(DEVICE_STORAGE_KEY) || localStorage.getItem(DEVICE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DevicePresence;
      if (parsed.deviceId && parsed.deviceLabel) {
        return { ...parsed, online: navigator.onLine, lastSeenAt: Date.now() };
      }
    }
  } catch {
    // ignore storage errors
  }

  const deviceType = detectDeviceType();
  const browser = detectBrowserName();
  const shortId = Math.random().toString(36).slice(2, 6).toUpperCase();
  const defaultLabel =
    deviceType === 'tablet'
      ? `Tablet (${browser})`
      : deviceType === 'mobile'
      ? `Phone (${browser})`
      : `Laptop-${shortId} (${browser})`;

  const identity: DevicePresence = {
    deviceId: `dev_${crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : shortId}`,
    deviceLabel: defaultLabel,
    deviceType,
    browser,
    online: navigator.onLine,
    lastSeenAt: Date.now(),
    currentStage: 2,
    activeView: 'canvas',
  };

  saveDeviceIdentity(identity);
  return identity;
}

export function saveDeviceIdentity(identity: DevicePresence): void {
  try {
    // Use sessionStorage per-tab so opening two tabs on the same laptop simulates two distinct devices cleanly!
    sessionStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // ignore
  }
}
