import { CursorHotspot, CursorStateId, CURSOR_STATE_MAP } from '../data/cursorStates';

export interface StateAnimationConfig {
  enabled: boolean;
  fps: number;
  frames: string[];
}

export interface CursorPack {
  id: string;
  name: string;
  updatedAt: number;
  customSprites: Partial<Record<CursorStateId, string>>;
  customHotspots: Partial<Record<CursorStateId, CursorHotspot>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
}

export const PACK_BACKUP_FILENAME = 'cursorlab-backup.json';
export const DEFAULT_PACK_ID = 'default-pack';
const DB_NAME = 'cursorlab-packs-db';
const DB_VERSION = 1;
const STORE_NAME = 'packs';
const LOCAL_INDEX_KEY = 'cursorlab-pack-active-id-v1';

const MAX_SAFE_URL_LEN = 2_500_000;

function isSafeImageDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return (
    /^data:image\/(png|jpeg|webp|gif|svg\+xml);/i.test(val) &&
    val.length <= MAX_SAFE_URL_LEN
  );
}

function clampCoord(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(0, Math.min(63, Math.round(val)));
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'MyCursorPack';
  const cleaned = raw.trim().replace(/[<>:"/\\|?*]+/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 40) : 'MyCursorPack';
}

export function createPackId(): string {
  return `pack-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultPack(overrides?: Partial<CursorPack>): CursorPack {
  return {
    id: overrides?.id ?? DEFAULT_PACK_ID,
    name: sanitizeName(overrides?.name ?? 'MyCursorPack'),
    updatedAt: overrides?.updatedAt ?? Date.now(),
    customSprites: overrides?.customSprites ?? {},
    customHotspots: overrides?.customHotspots ?? {},
    animations: overrides?.animations ?? {},
  };
}

export function serializePackBackup(pack: CursorPack): string {
  return JSON.stringify(
    {
      schema: 'cursorlab-pack-v1',
      name: sanitizeName(pack.name),
      exportedAt: new Date().toISOString(),
      customSprites: pack.customSprites,
      customHotspots: pack.customHotspots,
      animations: pack.animations,
    },
    null,
    2,
  );
}

export function parsePackBackup(rawJson: string): CursorPack | null {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const customSprites: Partial<Record<CursorStateId, string>> = {};
    if (parsed.customSprites && typeof parsed.customSprites === 'object') {
      for (const [k, v] of Object.entries(parsed.customSprites as Record<string, unknown>)) {
        if (k in CURSOR_STATE_MAP && isSafeImageDataUrl(v)) {
          customSprites[k as CursorStateId] = v;
        }
      }
    }

    const customHotspots: Partial<Record<CursorStateId, CursorHotspot>> = {};
    if (parsed.customHotspots && typeof parsed.customHotspots === 'object') {
      for (const [k, v] of Object.entries(parsed.customHotspots as Record<string, unknown>)) {
        if (k in CURSOR_STATE_MAP && v && typeof v === 'object') {
          const x = clampCoord((v as { x?: unknown }).x);
          const y = clampCoord((v as { y?: unknown }).y);
          if (x !== null && y !== null) {
            customHotspots[k as CursorStateId] = { x, y };
          }
        }
      }
    }

    const animations: Partial<Record<CursorStateId, StateAnimationConfig>> = {};
    if (parsed.animations && typeof parsed.animations === 'object') {
      for (const [k, v] of Object.entries(parsed.animations as Record<string, unknown>)) {
        if (k in CURSOR_STATE_MAP && v && typeof v === 'object') {
          const rawAnim = v as { enabled?: unknown; fps?: unknown; frames?: unknown };
          const frames = Array.isArray(rawAnim.frames)
            ? rawAnim.frames.filter(isSafeImageDataUrl).slice(0, 16)
            : [];
          const fps =
            typeof rawAnim.fps === 'number' && Number.isFinite(rawAnim.fps)
              ? Math.max(2, Math.min(24, Math.round(rawAnim.fps)))
              : 8;
          animations[k as CursorStateId] = {
            enabled: Boolean(rawAnim.enabled) && frames.length >= 2,
            fps,
            frames,
          };
        }
      }
    }

    return {
      id: createPackId(),
      name: sanitizeName(parsed.name),
      updatedAt: Date.now(),
      customSprites,
      customHotspots,
      animations,
    };
  } catch {
    return null;
  }
}

export function loadActivePackId(): string {
  if (typeof window === 'undefined') return DEFAULT_PACK_ID;
  try {
    return window.localStorage.getItem(LOCAL_INDEX_KEY) || DEFAULT_PACK_ID;
  } catch {
    return DEFAULT_PACK_ID;
  }
}

export function saveActivePackId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_INDEX_KEY, id);
  } catch {
    // ignore storage errors
  }
}

function openPacksDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function loadAllPacks(): Promise<CursorPack[]> {
  try {
    const db = await openPacksDb();
    return await new Promise<CursorPack[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result as CursorPack[]) || [];
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

export async function savePackToDb(pack: CursorPack): Promise<boolean> {
  try {
    const db = await openPacksDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ ...pack, updatedAt: Date.now() });
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    return false;
  }
}

export async function deletePackFromDb(id: string): Promise<boolean> {
  try {
    const db = await openPacksDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    return false;
  }
}
