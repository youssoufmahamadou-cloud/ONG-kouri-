import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CandidaturePayload,
  CandidatureStatus,
  CandidatureType,
  ContactPayload,
  ContenuCategory,
  ContenuPublic,
  DomainId,
  OffreEmploi,
  SuiviResult,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  enqueueOfflineItem,
  getCachedContenus,
  getCachedOffres,
  getOfflineQueue,
  markLocalReceiptSynced,
  saveCachedContenus,
  saveCachedOffres,
  setOfflineQueue,
} from './offlineQueue';
import { formatFrenchDate, TRACKING_CODE_REGEX } from './validation';

function isNetworkError(err: unknown): boolean {
  if (!navigator.onLine) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to fetch')
  );
}

function timestampToText(value: unknown): string {
  if (value instanceof Timestamp) {
    return formatFrenchDate(value.toDate());
  }
  if (typeof value === 'string') {
    return formatFrenchDate(value);
  }
  return 'Date non précisée';
}

export async function fetchPublishedContenus(): Promise<{
  items: ContenuPublic[];
  fromCache: boolean;
}> {
  if (!navigator.onLine) {
    return { items: getCachedContenus(), fromCache: true };
  }
  const path = 'contenus_publics';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: ContenuPublic[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        category: (data.category as ContenuCategory) || 'actualite',
        title: String(data.title || ''),
        summary: String(data.summary || ''),
        body: typeof data.body === 'string' ? data.body : undefined,
        domain: (data.domain as DomainId) || 'general',
        dateLabel:
          typeof data.dateLabel === 'string' ? data.dateLabel : undefined,
        imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
        imageData:
          typeof data.imageData === 'string' && data.imageData
            ? data.imageData
            : undefined,
        galleryImages: Array.isArray(data.galleryImages)
          ? (data.galleryImages as unknown[]).filter(
              (x): x is string => typeof x === 'string' && x.length > 0
            )
          : undefined,
        location: typeof data.location === 'string' ? data.location : undefined,
        published: Boolean(data.published),
      };
    });
    saveCachedContenus(items);
    return { items, fromCache: false };
  } catch (error) {
    if (isNetworkError(error)) {
      return { items: getCachedContenus(), fromCache: true };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchActiveOffres(): Promise<{
  items: OffreEmploi[];
  fromCache: boolean;
}> {
  if (!navigator.onLine) {
    return { items: getCachedOffres(), fromCache: true };
  }
  const path = 'offres_emploi';
  try {
    const q = query(
      collection(db, path),
      where('active', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    const items: OffreEmploi[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        description: String(data.description || ''),
        location: String(data.location || ''),
        deadline: String(data.deadline || ''),
        type: (data.type as CandidatureType) || 'emploi',
        imageData:
          typeof data.imageData === 'string' && data.imageData
            ? data.imageData
            : undefined,
        active: Boolean(data.active),
      };
    });
    saveCachedOffres(items);
    return { items, fromCache: false };
  } catch (error) {
    if (isNetworkError(error)) {
      return { items: getCachedOffres(), fromCache: true };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function writeCandidatureBatch(payload: CandidaturePayload): Promise<void> {
  const batch = writeBatch(db);
  const candidatureRef = doc(db, 'candidatures', payload.id);
  const suiviRef = doc(db, 'suivi_candidatures', payload.trackingCode);

  batch.set(suiviRef, {
    trackingCode: payload.trackingCode,
    status: 'recue',
    type: payload.type,
    offerTitle: payload.offerTitle.slice(0, 140),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(candidatureRef, {
    trackingCode: payload.trackingCode,
    isSpontaneous: payload.isSpontaneous,
    offerId: payload.isSpontaneous ? '' : payload.offerId,
    offerTitle: payload.offerTitle.slice(0, 140),
    lastName: payload.lastName.trim().slice(0, 80),
    firstName: payload.firstName.trim().slice(0, 80),
    phone: payload.phone.trim().slice(0, 30),
    email: payload.email.trim().slice(0, 120),
    location: payload.location.trim().slice(0, 120),
    type: payload.type,
    message: payload.message.trim().slice(0, 2000),
    cvFileName: payload.cvFileName.slice(0, 180),
    cvFileSize: Math.min(Math.max(0, payload.cvFileSize), 5242880),
    cvMimeType: payload.cvMimeType.slice(0, 120),
    letterFileName: payload.letterFileName.slice(0, 180),
    letterFileSize: Math.min(Math.max(0, payload.letterFileSize), 5242880),
    letterMimeType: payload.letterMimeType.slice(0, 120),
    diplomaFileName: (payload.diplomaFileName || '').slice(0, 180),
    diplomaFileSize: Math.min(Math.max(0, payload.diplomaFileSize || 0), 5242880),
    diplomaMimeType: (payload.diplomaMimeType || '').slice(0, 120),
    certificatesFileName: (payload.certificatesFileName || '').slice(0, 180),
    certificatesFileSize: Math.min(Math.max(0, payload.certificatesFileSize || 0), 5242880),
    certificatesMimeType: (payload.certificatesMimeType || '').slice(0, 120),
    fileLink: payload.fileLink.trim().slice(0, 400),
    consentement: true,
    status: 'recue',
    adminNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function submitCandidature(
  payload: CandidaturePayload
): Promise<{ queued: boolean }> {
  if (!navigator.onLine) {
    enqueueOfflineItem({ kind: 'candidature', data: payload });
    return { queued: true };
  }
  try {
    await writeCandidatureBatch(payload);
    return { queued: false };
  } catch (error) {
    if (isNetworkError(error)) {
      enqueueOfflineItem({ kind: 'candidature', data: payload });
      return { queued: true };
    }
    handleFirestoreError(error, OperationType.WRITE, 'candidatures');
  }
}

export type CandidatureFileSlot = 'cv' | 'letter' | 'diploma' | 'certificates';

const FILE_CHUNK_SIZE = 480000;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Lecture du fichier impossible.'));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      resolve(commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadCandidatureFiles(
  applicationId: string,
  files: Array<{ slot: CandidatureFileSlot; file: File }>,
  onProgress?: (label: string) => void
): Promise<void> {
  for (const entry of files) {
    const { slot, file } = entry;
    onProgress?.(`Enregistrement de ${file.name}…`);
    const base64 = await readFileAsBase64(file);
    const totalChunks = Math.max(1, Math.ceil(base64.length / FILE_CHUNK_SIZE));
    if (totalChunks > 16) {
      throw new Error(`Le fichier ${file.name} dépasse la limite autorisée.`);
    }

    const mimeType = (file.type || 'application/octet-stream').slice(0, 120);
    const fileName = file.name.slice(0, 180);

    // Envoi par petits lots pour rester léger sur connexion mobile faible
    const batchSize = 3;
    for (let i = 0; i < totalChunks; i += batchSize) {
      const batch = writeBatch(db);
      const end = Math.min(totalChunks, i + batchSize);
      for (let idx = i; idx < end; idx += 1) {
        const chunkData = base64.slice(
          idx * FILE_CHUNK_SIZE,
          (idx + 1) * FILE_CHUNK_SIZE
        );
        const chunkId = `${slot}_${idx}`;
        const chunkRef = doc(db, 'candidatures', applicationId, 'fichiers', chunkId);
        batch.set(chunkRef, {
          slot,
          fileName,
          mimeType,
          chunkIndex: idx,
          totalChunks,
          data: chunkData,
          createdAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `candidatures/${applicationId}/fichiers`
        );
      }
    }
  }
}

export async function lookupSuiviByCode(
  rawCode: string
): Promise<SuiviResult | null> {
  const code = rawCode.trim().toUpperCase();
  if (!TRACKING_CODE_REGEX.test(code)) {
    throw new Error('Format de numéro invalide. Exemple : KR-2026-AB12CD');
  }
  const path = `suivi_candidatures/${code}`;
  try {
    const snap = await getDoc(doc(db, 'suivi_candidatures', code));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      trackingCode: String(data.trackingCode || code),
      status: (data.status as CandidatureStatus) || 'recue',
      type: (data.type as CandidatureType) || 'emploi',
      offerTitle: String(data.offerTitle || 'Candidature spontanée'),
      createdAtText: timestampToText(data.createdAt),
      updatedAtText: timestampToText(data.updatedAt),
    };
  } catch (error) {
    if (isNetworkError(error)) {
      throw new Error(
        'Connexion Internet requise pour vérifier le statut d’un dossier.'
      );
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function writeContactDoc(payload: ContactPayload): Promise<void> {
  await setDoc(doc(db, 'messages_contact', payload.id), {
    fullName: payload.fullName.trim().slice(0, 120),
    contactInfo: payload.contactInfo.trim().slice(0, 120),
    subject: payload.subject.trim().slice(0, 140),
    message: payload.message.trim().slice(0, 2000),
    read: false,
    createdAt: serverTimestamp(),
  });
}

export async function submitContactMessage(
  payload: ContactPayload
): Promise<{ queued: boolean }> {
  if (!navigator.onLine) {
    enqueueOfflineItem({ kind: 'contact', data: payload });
    return { queued: true };
  }
  try {
    await writeContactDoc(payload);
    return { queued: false };
  } catch (error) {
    if (isNetworkError(error)) {
      enqueueOfflineItem({ kind: 'contact', data: payload });
      return { queued: true };
    }
    handleFirestoreError(error, OperationType.CREATE, 'messages_contact');
  }
}

export async function flushOfflineQueue(): Promise<{
  sentCount: number;
  remainingCount: number;
}> {
  if (!navigator.onLine) {
    return { sentCount: 0, remainingCount: getOfflineQueue().length };
  }
  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { sentCount: 0, remainingCount: 0 };
  }

  const remaining = [];
  let sentCount = 0;

  for (const item of queue) {
    try {
      if (item.kind === 'candidature') {
        await writeCandidatureBatch(item.data);
        markLocalReceiptSynced(item.data.trackingCode);
      } else {
        await writeContactDoc(item.data);
      }
      sentCount += 1;
    } catch {
      remaining.push(item);
    }
  }

  setOfflineQueue(remaining);
  return { sentCount, remainingCount: remaining.length };
}
