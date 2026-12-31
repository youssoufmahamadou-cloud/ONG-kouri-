import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

const CACHE_KEY = 'ong_kouri_about_extra_v1';

export interface AboutExtraInfo {
  historique: string;
  organigramme: string;
  agrement: string;
  partenaires: string;
  zonesIntervention: string;
}

export const EMPTY_ABOUT_EXTRA: AboutExtraInfo = {
  historique: '',
  organigramme: '',
  agrement: '',
  partenaires: '',
  zonesIntervention: '',
};

export const ABOUT_EXTRA_LIMITS = {
  historique: 3000,
  organigramme: 2000,
  agrement: 500,
  partenaires: 1500,
  zonesIntervention: 1500,
} as const;

export function hasAnyAboutExtra(info: AboutExtraInfo): boolean {
  return Boolean(
    info.historique.trim() ||
      info.organigramme.trim() ||
      info.agrement.trim() ||
      info.partenaires.trim() ||
      info.zonesIntervention.trim()
  );
}

function normalizeAboutExtra(raw: Partial<Record<keyof AboutExtraInfo, unknown>>): AboutExtraInfo {
  const clean = (val: unknown, max: number) =>
    typeof val === 'string' ? val.trim().slice(0, max) : '';
  return {
    historique: clean(raw.historique, ABOUT_EXTRA_LIMITS.historique),
    organigramme: clean(raw.organigramme, ABOUT_EXTRA_LIMITS.organigramme),
    agrement: clean(raw.agrement, ABOUT_EXTRA_LIMITS.agrement),
    partenaires: clean(raw.partenaires, ABOUT_EXTRA_LIMITS.partenaires),
    zonesIntervention: clean(
      raw.zonesIntervention,
      ABOUT_EXTRA_LIMITS.zonesIntervention
    ),
  };
}

export function getCachedAboutExtra(): AboutExtraInfo {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...EMPTY_ABOUT_EXTRA };
    const parsed = JSON.parse(raw) as Partial<Record<keyof AboutExtraInfo, unknown>>;
    return normalizeAboutExtra(parsed);
  } catch {
    return { ...EMPTY_ABOUT_EXTRA };
  }
}

function persistCache(info: AboutExtraInfo) {
  try {
    if (hasAnyAboutExtra(info)) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(info));
    } else {
      localStorage.removeItem(CACHE_KEY);
    }
  } catch {
    // Ignorer si le stockage local est plein
  }
}

export async function fetchAboutExtraInfo(): Promise<AboutExtraInfo> {
  if (!navigator.onLine) {
    return getCachedAboutExtra();
  }
  try {
    const snap = await getDoc(doc(db, 'parametres_publics', 'a_propos'));
    if (!snap.exists()) {
      const empty = { ...EMPTY_ABOUT_EXTRA };
      persistCache(empty);
      return empty;
    }
    const normalized = normalizeAboutExtra(snap.data());
    persistCache(normalized);
    return normalized;
  } catch {
    return getCachedAboutExtra();
  }
}

export async function saveAboutExtraInfo(info: AboutExtraInfo): Promise<AboutExtraInfo> {
  const path = 'parametres_publics/a_propos';
  const normalized = normalizeAboutExtra(info);
  try {
    if (!hasAnyAboutExtra(normalized)) {
      await deleteDoc(doc(db, 'parametres_publics', 'a_propos'));
      persistCache(normalized);
      return normalized;
    }
    await setDoc(doc(db, 'parametres_publics', 'a_propos'), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
    persistCache(normalized);
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
