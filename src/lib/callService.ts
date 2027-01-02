import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ActiveCallDoc, CallMode, CallStatus } from './calls';
import { db } from './firebase';
import { generateSafeId } from './validation';

export type SignalType = 'offer' | 'answer' | 'ice';

export interface CallSignalDoc {
  id: string;
  callSessionId: string;
  fromUid: string;
  toUid: string;
  signalType: SignalType;
  payload: string;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return 0;
}

function mapCallDoc(id: string, data: Record<string, unknown>): ActiveCallDoc {
  return {
    callSessionId: String(data.callSessionId || ''),
    conversationId: String(data.conversationId || id),
    conversationTitle: String(data.conversationTitle || ''),
    kind: data.kind === 'groupe' ? 'groupe' : 'privee',
    mode: data.mode === 'video' ? 'video' : 'audio',
    callerId: String(data.callerId || ''),
    callerName: String(data.callerName || 'Membre'),
    participantIds: Array.isArray(data.participantIds)
      ? (data.participantIds as string[])
      : [],
    activeParticipantIds: Array.isArray(data.activeParticipantIds)
      ? (data.activeParticipantIds as string[])
      : [],
    status: (data.status as CallStatus) || 'termine',
    startedAtMs: toMs(data.startedAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export function subscribeMyCalls(
  uid: string,
  onData: (calls: ActiveCallDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'appels'),
    where('participantIds', 'array-contains', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) =>
        mapCallDoc(d.id, d.data() as Record<string, unknown>)
      );
      onData(items);
    },
    () => {
      // Silencieux si hors ligne
    }
  );
}

export function subscribeCallDoc(
  conversationId: string,
  onData: (call: ActiveCallDoc | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'appels', conversationId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapCallDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    () => {
      // Silencieux si hors ligne
    }
  );
}

export async function startCallSession(input: {
  conversationId: string;
  conversationTitle: string;
  kind: 'privee' | 'groupe';
  mode: CallMode;
  callerId: string;
  callerName: string;
  participantIds: string[];
}): Promise<ActiveCallDoc> {
  const callSessionId = generateSafeId('call').slice(0, 64);
  const safeParticipants = Array.from(
    new Set([input.callerId, ...input.participantIds])
  ).slice(0, 50);

  // Nettoyage rapide des anciens signaux s'il en reste
  void cleanupCallSignals(input.conversationId);

  await setDoc(doc(db, 'appels', input.conversationId), {
    callSessionId,
    conversationId: input.conversationId,
    conversationTitle: (input.conversationTitle || 'Appel').slice(0, 120),
    kind: input.kind,
    mode: input.mode,
    callerId: input.callerId,
    callerName: (input.callerName || 'Membre').slice(0, 100),
    participantIds: safeParticipants,
    activeParticipantIds: [input.callerId],
    status: 'sonnerie',
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return {
    callSessionId,
    conversationId: input.conversationId,
    conversationTitle: input.conversationTitle,
    kind: input.kind,
    mode: input.mode,
    callerId: input.callerId,
    callerName: input.callerName,
    participantIds: safeParticipants,
    activeParticipantIds: [input.callerId],
    status: 'sonnerie',
    startedAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function answerCallSession(
  conversationId: string,
  uid: string
): Promise<void> {
  await updateDoc(doc(db, 'appels', conversationId), {
    status: 'en_cours',
    activeParticipantIds: arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function declineCallSession(
  call: ActiveCallDoc,
  uid: string
): Promise<void> {
  if (call.kind === 'privee') {
    await updateDoc(doc(db, 'appels', call.conversationId), {
      status: 'refuse',
      activeParticipantIds: arrayRemove(uid),
      updatedAt: serverTimestamp(),
    });
  } else {
    // Dans un groupe, refuser ne coupe pas la sonnerie pour les autres membres
    await updateDoc(doc(db, 'appels', call.conversationId), {
      activeParticipantIds: arrayRemove(uid),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function endCallSession(
  call: ActiveCallDoc,
  uid: string,
  reason: 'termine' | 'manque' = 'termine'
): Promise<void> {
  const remainingActive = call.activeParticipantIds.filter((id) => id !== uid);
  const shouldEndEntireCall =
    call.kind === 'privee' ||
    call.status === 'sonnerie' ||
    remainingActive.length < 2;

  try {
    if (shouldEndEntireCall) {
      await updateDoc(doc(db, 'appels', call.conversationId), {
        status: reason,
        activeParticipantIds: [],
        updatedAt: serverTimestamp(),
      });
      void cleanupCallSignals(call.conversationId, call.callSessionId);
    } else {
      await updateDoc(doc(db, 'appels', call.conversationId), {
        activeParticipantIds: arrayRemove(uid),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Ignorer si déjà terminé
  }
}

export async function sendCallSignal(input: {
  conversationId: string;
  callSessionId: string;
  fromUid: string;
  toUid: string;
  signalType: SignalType;
  payload: unknown;
}): Promise<void> {
  const signalId = generateSafeId('sig');
  const payloadStr = JSON.stringify(input.payload);
  if (payloadStr.length > 18000) return;

  await setDoc(
    doc(db, 'appels', input.conversationId, 'signaux', signalId),
    {
      callSessionId: input.callSessionId,
      fromUid: input.fromUid,
      toUid: input.toUid,
      signalType: input.signalType,
      payload: payloadStr,
      createdAt: serverTimestamp(),
    }
  );
}

export function subscribeCallSignals(
  conversationId: string,
  callSessionId: string,
  myUid: string,
  onSignal: (signal: CallSignalDoc) => void
): Unsubscribe {
  const seenIds = new Set<string>();
  const q = query(
    collection(db, 'appels', conversationId, 'signaux'),
    where('callSessionId', '==', callSessionId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const id = change.doc.id;
        if (seenIds.has(id)) return;
        seenIds.add(id);

        const data = change.doc.data();
        if (String(data.toUid || '') !== myUid) return;
        onSignal({
          id,
          callSessionId: String(data.callSessionId || ''),
          fromUid: String(data.fromUid || ''),
          toUid: String(data.toUid || ''),
          signalType: (data.signalType as SignalType) || 'ice',
          payload: String(data.payload || ''),
        });
      });
    },
    () => {
      // Silencieux si hors ligne
    }
  );
}

export async function cleanupCallSignals(
  conversationId: string,
  onlySessionId?: string
): Promise<void> {
  try {
    const colRef = collection(db, 'appels', conversationId, 'signaux');
    const snap = await getDocs(query(colRef, limit(100)));
    if (snap.empty) return;
    const targets = onlySessionId
      ? snap.docs.filter((d) => String(d.data().callSessionId || '') === onlySessionId)
      : snap.docs;
    if (targets.length === 0) return;

    if (targets.length === 1) {
      await deleteDoc(targets[0].ref);
      return;
    }
    const batch = writeBatch(db);
    targets.slice(0, 100).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch {
    // Nettoyage non bloquant
  }
}
