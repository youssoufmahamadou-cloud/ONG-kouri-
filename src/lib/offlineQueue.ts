import {
  CandidaturePayload,
  ContactPayload,
  ContenuPublic,
  OffreEmploi,
  SavedLocalReceipt,
} from '../types';

const CACHE_CONTENUS_KEY = 'ong_kouri_cache_contenus_v1';
const CACHE_OFFRES_KEY = 'ong_kouri_cache_offres_v1';
const QUEUE_KEY = 'ong_kouri_offline_queue_v1';
const RECEIPTS_KEY = 'ong_kouri_local_receipts_v1';
const LAST_SUBMIT_KEY = 'ong_kouri_last_submit_ts_v1';

export type OfflineQueueItem =
  | { kind: 'candidature'; data: CandidaturePayload }
  | { kind: 'contact'; data: ContactPayload };

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveCachedContenus(items: ContenuPublic[]): void {
  try {
    localStorage.setItem(CACHE_CONTENUS_KEY, JSON.stringify(items));
  } catch {
    try {
      const light = items.map(
        ({ imageData: _img, galleryImages: _gal, ...rest }) => rest
      );
      localStorage.setItem(CACHE_CONTENUS_KEY, JSON.stringify(light));
    } catch {
      // Stockage plein ou indisponible
    }
  }
}

export function getCachedContenus(): ContenuPublic[] {
  return safeParse<ContenuPublic[]>(localStorage.getItem(CACHE_CONTENUS_KEY), []);
}

export function saveCachedOffres(items: OffreEmploi[]): void {
  try {
    localStorage.setItem(CACHE_OFFRES_KEY, JSON.stringify(items));
  } catch {
    try {
      const light = items.map(({ imageData: _img, ...rest }) => rest);
      localStorage.setItem(CACHE_OFFRES_KEY, JSON.stringify(light));
    } catch {
      // Stockage plein ou indisponible
    }
  }
}

export function getCachedOffres(): OffreEmploi[] {
  return safeParse<OffreEmploi[]>(localStorage.getItem(CACHE_OFFRES_KEY), []);
}

export function getOfflineQueue(): OfflineQueueItem[] {
  return safeParse<OfflineQueueItem[]>(localStorage.getItem(QUEUE_KEY), []);
}

export function enqueueOfflineItem(item: OfflineQueueItem): OfflineQueueItem[] {
  const next = [...getOfflineQueue(), item];
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // Stockage indisponible
  }
  window.dispatchEvent(new CustomEvent('kouri-queue-changed'));
  return next;
}

export function setOfflineQueue(items: OfflineQueueItem[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Stockage indisponible
  }
  window.dispatchEvent(new CustomEvent('kouri-queue-changed'));
}

export function getLocalReceipts(): SavedLocalReceipt[] {
  return safeParse<SavedLocalReceipt[]>(localStorage.getItem(RECEIPTS_KEY), []);
}

export function saveLocalReceipt(receipt: SavedLocalReceipt): void {
  const existing = getLocalReceipts().filter(
    (r) => r.trackingCode !== receipt.trackingCode
  );
  const next = [receipt, ...existing].slice(0, 15);
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(next));
  } catch {
    // Stockage indisponible
  }
}

export function markLocalReceiptSynced(trackingCode: string): void {
  const next = getLocalReceipts().map((r) =>
    r.trackingCode === trackingCode ? { ...r, synced: true } : r
  );
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(next));
  } catch {
    // Stockage indisponible
  }
}

export function canSubmitNow(minDelayMs = 15000): number {
  try {
    const last = Number(localStorage.getItem(LAST_SUBMIT_KEY) || '0');
    const elapsed = Date.now() - last;
    if (elapsed < minDelayMs) {
      return Math.ceil((minDelayMs - elapsed) / 1000);
    }
  } catch {
    // Ignore
  }
  return 0;
}

export function recordSubmissionTimestamp(): void {
  try {
    localStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
}
