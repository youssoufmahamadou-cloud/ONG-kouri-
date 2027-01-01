import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import {
  ACCOUNT_STATUS_LABELS,
  AccountStatus,
  CANDIDATURE_STATUS_LABELS,
  CANDIDATURE_TYPE_LABELS,
  CandidatureAdminRecord,
  CandidatureStatus,
  CandidatureType,
  ChatMessageDoc,
  ContactAdminRecord,
  ContenuCategory,
  ContenuPublic,
  ConversationDoc,
  DomainId,
  InvitationMembre,
  MessageKind,
  OffreEmploi,
  ROLE_LABELS,
  UserRole,
  UtilisateurProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { formatFrenchDate, generateSafeId } from './validation';

const CHAT_QUEUE_KEY = 'ong_kouri_chat_outbox_v1';

interface QueuedChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  msgType: MessageKind;
  text: string;
  attachmentName: string;
  attachmentMime: string;
  attachmentSize: number;
  attachmentUrl: string;
  mediaData: string;
  createdAtMs: number;
}

function tsToDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

function tsToFrenchDate(value: unknown): string {
  const d = tsToDate(value);
  return d ? formatFrenchDate(d) : 'Date récente';
}

function tsToTimeText(value: unknown): string {
  const d = tsToDate(value);
  if (!d) return 'Envoi…';
  return new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

// ==========================================
// 1. UTILISATEURS & INVITATIONS
// ==========================================

export async function fetchAllUsersForAdmin(): Promise<UtilisateurProfile[]> {
  const path = 'utilisateurs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Membre'),
        firstName: String(data.firstName || ''),
        lastName: String(data.lastName || ''),
        phone: String(data.phone || ''),
        position: String(data.position || ''),
        location: String(data.location || ''),
        role: (data.role as UserRole) || 'membre',
        status: (data.status as AccountStatus) || 'en_attente',
        createdAtText: tsToFrenchDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchValidatedDirectory(): Promise<UtilisateurProfile[]> {
  const path = 'utilisateurs';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'valide'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Membre'),
        firstName: String(data.firstName || ''),
        lastName: String(data.lastName || ''),
        phone: String(data.phone || ''),
        position: String(data.position || ''),
        location: String(data.location || ''),
        role: (data.role as UserRole) || 'membre',
        status: (data.status as AccountStatus) || 'valide',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleAndStatus(
  target: UtilisateurProfile,
  nextRole: UserRole,
  nextStatus: AccountStatus
): Promise<void> {
  const path = `utilisateurs/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'utilisateurs', target.uid), {
      role: nextRole,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', target.uid);
    if (nextRole === 'admin' && nextStatus === 'valide') {
      batch.set(adminRef, {
        uid: target.uid,
        email: target.email.slice(0, 120),
        createdAt: serverTimestamp(),
      });
    } else if (target.role === 'admin' && (nextRole !== 'admin' || nextStatus !== 'valide')) {
      batch.delete(adminRef);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  fields: {
    displayName: string;
    firstName: string;
    lastName: string;
    phone: string;
    position: string;
    location: string;
  }
): Promise<void> {
  const path = `utilisateurs/${uid}`;
  try {
    await updateDoc(doc(db, 'utilisateurs', uid), {
      displayName: fields.displayName.trim().slice(0, 100),
      firstName: fields.firstName.trim().slice(0, 80),
      lastName: fields.lastName.trim().slice(0, 80),
      phone: fields.phone.trim().slice(0, 30),
      position: fields.position.trim().slice(0, 100),
      location: fields.location.trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchInvitations(): Promise<InvitationMembre[]> {
  const path = 'invitations';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email || ''),
        fullName: String(data.fullName || ''),
        role: (data.role as UserRole) || 'membre',
        position: String(data.position || ''),
        phone: String(data.phone || ''),
        location: String(data.location || ''),
        note: String(data.note || ''),
        createdAtText: tsToFrenchDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createInvitation(input: {
  email: string;
  fullName: string;
  role: UserRole;
  position: string;
  phone: string;
  location: string;
  note: string;
}): Promise<InvitationMembre> {
  const id = generateSafeId('inv');
  const path = `invitations/${id}`;
  try {
    await setDoc(doc(db, 'invitations', id), {
      email: input.email.trim().toLowerCase().slice(0, 120),
      fullName: input.fullName.trim().slice(0, 120),
      role: input.role,
      position: input.position.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 30),
      location: input.location.trim().slice(0, 100),
      note: input.note.trim().slice(0, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      role: input.role,
      position: input.position.trim(),
      phone: input.phone.trim(),
      location: input.location.trim(),
      note: input.note.trim(),
      createdAtText: formatFrenchDate(new Date()),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteInvitation(id: string): Promise<void> {
  const path = `invitations/${id}`;
  try {
    await deleteDoc(doc(db, 'invitations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// 2. CANDIDATURES ADMIN + EXPORT EXCEL
// ==========================================

export async function fetchAllCandidaturesAdmin(): Promise<
  CandidatureAdminRecord[]
> {
  const path = 'candidatures';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        trackingCode: String(data.trackingCode || ''),
        isSpontaneous: Boolean(data.isSpontaneous),
        offerId: String(data.offerId || ''),
        offerTitle: String(data.offerTitle || 'Candidature spontanée'),
        lastName: String(data.lastName || ''),
        firstName: String(data.firstName || ''),
        phone: String(data.phone || ''),
        email: String(data.email || ''),
        location: String(data.location || ''),
        type: (data.type as CandidatureType) || 'emploi',
        message: String(data.message || ''),
        cvFileName: String(data.cvFileName || ''),
        cvFileSize: Number(data.cvFileSize || 0),
        cvMimeType: String(data.cvMimeType || ''),
        letterFileName: String(data.letterFileName || ''),
        letterFileSize: Number(data.letterFileSize || 0),
        letterMimeType: String(data.letterMimeType || ''),
        diplomaFileName: String(data.diplomaFileName || ''),
        diplomaFileSize: Number(data.diplomaFileSize || 0),
        diplomaMimeType: String(data.diplomaMimeType || ''),
        certificatesFileName: String(data.certificatesFileName || ''),
        certificatesFileSize: Number(data.certificatesFileSize || 0),
        certificatesMimeType: String(data.certificatesMimeType || ''),
        fileLink: String(data.fileLink || ''),
        consentement: Boolean(data.consentement),
        status: (data.status as CandidatureStatus) || 'recue',
        adminNote: String(data.adminNote || ''),
        createdAtText: tsToFrenchDate(data.createdAt),
        updatedAtText: tsToFrenchDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCandidatureStatusAndNote(
  record: CandidatureAdminRecord,
  nextStatus: CandidatureStatus,
  nextNote: string
): Promise<void> {
  const path = `candidatures/${record.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'candidatures', record.id), {
      status: nextStatus,
      adminNote: nextNote.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'suivi_candidatures', record.trackingCode), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function downloadCandidatureFileAdmin(
  applicationId: string,
  slot: 'cv' | 'letter' | 'diploma' | 'certificates',
  fallbackFileName: string
): Promise<boolean> {
  const path = `candidatures/${applicationId}/fichiers`;
  try {
    const q = query(
      collection(db, path),
      where('slot', '==', slot),
      limit(20)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return false;
    }

    const chunks = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          chunkIndex: Number(data.chunkIndex || 0),
          data: String(data.data || ''),
          fileName: String(data.fileName || fallbackFileName),
          mimeType: String(data.mimeType || 'application/octet-stream'),
        };
      })
      .sort((a, b) => a.chunkIndex - b.chunkIndex);

    const base64 = chunks.map((c) => c.data).join('');
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i += 1) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    const fileName = chunks[0].fileName || fallbackFileName || `${slot}.pdf`;
    const mimeType = chunks[0].mimeType || 'application/octet-stream';
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCandidatureAndSuivi(
  record: CandidatureAdminRecord
): Promise<void> {
  const path = `candidatures/${record.id}`;
  try {
    // Supprimer d'abord les segments de fichiers joints
    const filesSnap = await getDocs(
      query(collection(db, 'candidatures', record.id, 'fichiers'), limit(100))
    );
    if (!filesSnap.empty) {
      const fileDocs = filesSnap.docs;
      for (let i = 0; i < fileDocs.length; i += 40) {
        const delBatch = writeBatch(db);
        for (const d of fileDocs.slice(i, i + 40)) {
          delBatch.delete(d.ref);
        }
        await delBatch.commit();
      }
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, 'candidatures', record.id));
    if (record.trackingCode) {
      batch.delete(doc(db, 'suivi_candidatures', record.trackingCode));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function exportCandidaturesToExcel(
  records: CandidatureAdminRecord[]
): void {
  const rows = records.map((r) => ({
    'Numéro de suivi': r.trackingCode,
    Statut: CANDIDATURE_STATUS_LABELS[r.status],
    Type: CANDIDATURE_TYPE_LABELS[r.type],
    Offre: r.offerTitle,
    Nom: r.lastName,
    Prénom: r.firstName,
    Téléphone: r.phone,
    'E-mail': r.email,
    Localité: r.location,
    CV: r.cvFileName,
    'Lettre / Demande': r.letterFileName,
    Diplôme: r.diplomaFileName || '',
    Attestations: r.certificatesFileName || '',
    'Lien fichiers': r.fileLink,
    'Note interne': r.adminNote,
    'Date dépôt': r.createdAtText,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Candidatures');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ONG-Kouri-Candidatures-${today}.xlsx`);
}

export function exportTeamDirectoryToExcel(users: UtilisateurProfile[]): void {
  const rows = users.map((u) => ({
    Nom: u.displayName,
    'E-mail': u.email,
    Rôle: ROLE_LABELS[u.role],
    Statut: ACCOUNT_STATUS_LABELS[u.status],
    Poste: u.position,
    Téléphone: u.phone,
    Localité: u.location,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Equipe');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ONG-Kouri-Equipe-${today}.xlsx`);
}

// ==========================================
// 3. MESSAGES DE CONTACT ADMIN
// ==========================================

export async function fetchContactMessagesAdmin(): Promise<
  ContactAdminRecord[]
> {
  const path = 'messages_contact';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        fullName: String(data.fullName || ''),
        contactInfo: String(data.contactInfo || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        read: Boolean(data.read),
        createdAtText: tsToFrenchDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleContactMessageRead(
  id: string,
  read: boolean
): Promise<void> {
  const path = `messages_contact/${id}`;
  try {
    await updateDoc(doc(db, 'messages_contact', id), { read });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(id: string): Promise<void> {
  const path = `messages_contact/${id}`;
  try {
    await deleteDoc(doc(db, 'messages_contact', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// 4. OFFRES D'EMPLOI & CONTENUS PUBLICS
// ==========================================

export async function fetchAllOffersAdmin(): Promise<OffreEmploi[]> {
  const path = 'offres_emploi';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => {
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
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOfferAdmin(input: {
  title: string;
  description: string;
  location: string;
  deadline: string;
  type: CandidatureType;
  imageData?: string;
  active: boolean;
}): Promise<OffreEmploi> {
  const id = generateSafeId('offre');
  const path = `offres_emploi/${id}`;
  const cleanImageData = (input.imageData || '').slice(0, 260000);
  try {
    await setDoc(doc(db, 'offres_emploi', id), {
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 4000),
      location: input.location.trim().slice(0, 120),
      deadline: input.deadline.trim().slice(0, 40),
      type: input.type,
      imageData: cleanImageData,
      active: input.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      title: input.title.trim(),
      description: input.description.trim(),
      location: input.location.trim(),
      deadline: input.deadline.trim(),
      type: input.type,
      imageData: cleanImageData || undefined,
      active: input.active,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleOfferActiveAdmin(
  id: string,
  active: boolean
): Promise<void> {
  const path = `offres_emploi/${id}`;
  try {
    await updateDoc(doc(db, 'offres_emploi', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOfferAdmin(id: string): Promise<void> {
  const path = `offres_emploi/${id}`;
  try {
    await deleteDoc(doc(db, 'offres_emploi', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllContenusAdmin(): Promise<ContenuPublic[]> {
  const path = 'contenus_publics';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => {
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
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createContenuAdmin(input: {
  category: ContenuCategory;
  title: string;
  summary: string;
  domain: DomainId;
  dateLabel: string;
  location: string;
  imageUrl?: string;
  imageData?: string;
  galleryImages?: string[];
  published: boolean;
}): Promise<ContenuPublic> {
  const id = generateSafeId('pub');
  const path = `contenus_publics/${id}`;
  const cleanImageUrl = (input.imageUrl || '').trim().slice(0, 500);
  const cleanImageData = (input.imageData || '').slice(0, 260000);
  const cleanGallery = (input.galleryImages || [])
    .filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 200000)
    .slice(0, 3);
  try {
    await setDoc(doc(db, 'contenus_publics', id), {
      category: input.category,
      title: input.title.trim().slice(0, 140),
      summary: input.summary.trim().slice(0, 1000),
      domain: input.domain,
      dateLabel: input.dateLabel.trim().slice(0, 60),
      location: input.location.trim().slice(0, 120),
      imageUrl: cleanImageUrl,
      imageData: cleanImageData,
      galleryImages: cleanGallery,
      published: input.published,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      category: input.category,
      title: input.title.trim(),
      summary: input.summary.trim(),
      domain: input.domain,
      dateLabel: input.dateLabel.trim(),
      location: input.location.trim(),
      imageUrl: cleanImageUrl || undefined,
      imageData: cleanImageData || undefined,
      galleryImages: cleanGallery.length > 0 ? cleanGallery : undefined,
      published: input.published,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContenuPhotosAdmin(
  id: string,
  input: {
    imageData: string;
    galleryImages: string[];
  }
): Promise<void> {
  const path = `contenus_publics/${id}`;
  const cleanImageData = input.imageData.slice(0, 260000);
  const cleanGallery = input.galleryImages
    .filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 200000)
    .slice(0, 3);
  try {
    await updateDoc(doc(db, 'contenus_publics', id), {
      imageData: cleanImageData,
      galleryImages: cleanGallery,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleContenuPublishedAdmin(
  id: string,
  published: boolean
): Promise<void> {
  const path = `contenus_publics/${id}`;
  try {
    await updateDoc(doc(db, 'contenus_publics', id), {
      published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContenuAdmin(id: string): Promise<void> {
  const path = `contenus_publics/${id}`;
  try {
    await deleteDoc(doc(db, 'contenus_publics', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// 5. MESSAGERIE TEMPS RÉEL (privée & groupe)
// ==========================================

export function subscribeConversations(
  uid: string,
  onData: (items: ConversationDoc[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const path = 'conversations';
  const q = query(
    collection(db, path),
    where('participantIds', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ConversationDoc[] = snap.docs.map((d) => {
        const data = d.data();
        const lastDate = tsToDate(data.lastMessageAt);
        return {
          id: d.id,
          kind: (data.kind as 'privee' | 'groupe') || 'privee',
          title: String(data.title || ''),
          participantIds: Array.isArray(data.participantIds)
            ? (data.participantIds as string[])
            : [],
          groupAdminIds: Array.isArray(data.groupAdminIds)
            ? (data.groupAdminIds as string[])
            : data.createdBy
              ? [String(data.createdBy)]
              : [],
          createdBy: String(data.createdBy || ''),
          lastMessageText: String(data.lastMessageText || ''),
          lastMessageType:
            (data.lastMessageType as MessageKind | 'aucun') || 'aucun',
          lastMessageSenderId: String(data.lastMessageSenderId || ''),
          lastMessageAtMs: lastDate ? lastDate.getTime() : 0,
          lastMessageAtText: lastDate ? tsToTimeText(data.lastMessageAt) : '',
        };
      });
      items.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onData(items);
    },
    (error) => {
      onError('Impossible de charger les conversations.');
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createConversation(input: {
  kind: 'privee' | 'groupe';
  title: string;
  participantIds: string[];
  createdBy: string;
}): Promise<string> {
  const uniqueIds = Array.from(new Set([input.createdBy, ...input.participantIds]));
  if (uniqueIds.length < 2) {
    throw new Error('Sélectionnez au moins un autre membre validé.');
  }
  const id = generateSafeId('conv');
  const path = `conversations/${id}`;
  try {
    await setDoc(doc(db, 'conversations', id), {
      kind: input.kind,
      title: input.title.trim().slice(0, 120),
      participantIds: uniqueIds.slice(0, 50),
      groupAdminIds: input.kind === 'groupe' ? [input.createdBy] : [],
      createdBy: input.createdBy,
      lastMessageText: '',
      lastMessageType: 'aucun',
      lastMessageSenderId: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addGroupMembers(
  conversationId: string,
  currentParticipantIds: string[],
  memberIdsToAdd: string[]
): Promise<void> {
  const path = `conversations/${conversationId}`;
  const nextIds = Array.from(
    new Set([...currentParticipantIds, ...memberIdsToAdd])
  ).slice(0, 50);
  try {
    await updateDoc(doc(db, path), {
      participantIds: nextIds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeGroupMember(
  conversationId: string,
  currentParticipantIds: string[],
  currentGroupAdminIds: string[],
  memberIdToRemove: string,
  creatorId: string,
  isCreator: boolean
): Promise<void> {
  if (memberIdToRemove === creatorId) return;
  const path = `conversations/${conversationId}`;
  const nextParticipants = currentParticipantIds.filter(
    (id) => id !== memberIdToRemove
  );
  if (nextParticipants.length < 2) {
    throw new Error('Un groupe doit garder au moins 2 participants.');
  }
  try {
    if (isCreator) {
      const nextAdmins = Array.from(
        new Set([
          creatorId,
          ...currentGroupAdminIds.filter((id) => id !== memberIdToRemove),
        ])
      ).slice(0, 50);
      await updateDoc(doc(db, path), {
        participantIds: nextParticipants,
        groupAdminIds: nextAdmins,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        participantIds: nextParticipants,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGroupMemberAdmin(
  conversationId: string,
  currentGroupAdminIds: string[],
  memberId: string,
  makeAdmin: boolean,
  creatorId: string
): Promise<void> {
  if (memberId === creatorId) return;
  const path = `conversations/${conversationId}`;
  const nextAdmins = makeAdmin
    ? Array.from(new Set([creatorId, ...currentGroupAdminIds, memberId])).slice(
        0,
        50
      )
    : Array.from(
        new Set([
          creatorId,
          ...currentGroupAdminIds.filter((id) => id !== memberId),
        ])
      ).slice(0, 50);
  try {
    await updateDoc(doc(db, path), {
      groupAdminIds: nextAdmins,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameGroup(
  conversationId: string,
  nextTitle: string
): Promise<void> {
  const cleanTitle = nextTitle.trim().slice(0, 120);
  if (cleanTitle.length < 2) {
    throw new Error('Le nom du groupe doit contenir au moins 2 caractères.');
  }
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, path), {
      title: cleanTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMessages(
  conversationId: string,
  onData: (items: ChatMessageDoc[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessageDoc[] = snap.docs.map((d) => {
        const data = d.data();
        const dt = tsToDate(data.createdAt);
        return {
          id: d.id,
          conversationId,
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || 'Membre'),
          msgType: (data.msgType as MessageKind) || 'texte',
          text: String(data.text || ''),
          attachmentName: String(data.attachmentName || ''),
          attachmentMime: String(data.attachmentMime || ''),
          attachmentSize: Number(data.attachmentSize || 0),
          attachmentUrl: String(data.attachmentUrl || ''),
          mediaData: String(data.mediaData || ''),
          readBy: Array.isArray(data.readBy) ? (data.readBy as string[]) : [],
          deletedFor: Array.isArray(data.deletedFor)
            ? (data.deletedFor as string[])
            : [],
          deletedForAll: Boolean(data.deletedForAll),
          createdAtMs: dt ? dt.getTime() : Date.now(),
          createdAtTime: tsToTimeText(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      onError('Impossible de charger les messages.');
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function loadChatOutbox(): QueuedChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveChatOutbox(items: QueuedChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Stockage plein
  }
}

export function getQueuedMessagesForConversation(
  conversationId: string
): ChatMessageDoc[] {
  return loadChatOutbox()
    .filter((m) => m.conversationId === conversationId)
    .map((m) => ({
      ...m,
      readBy: [m.senderId],
      createdAtTime: 'En attente',
      pending: true,
    }));
}

async function writeChatMessageBatch(msg: QueuedChatMessage): Promise<void> {
  const batch = writeBatch(db);
  const msgRef = doc(db, 'conversations', msg.conversationId, 'messages', msg.id);
  const convRef = doc(db, 'conversations', msg.conversationId);

  const previewText =
    msg.msgType === 'photo'
      ? msg.text || 'Photo envoyée'
      : msg.msgType === 'vocal'
        ? 'Message vocal'
        : msg.msgType === 'fichier'
          ? msg.attachmentName || 'Fichier partagé'
          : msg.text;

  batch.set(msgRef, {
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    senderName: msg.senderName.slice(0, 100),
    msgType: msg.msgType,
    text: msg.text.slice(0, 2000),
    attachmentName: msg.attachmentName.slice(0, 180),
    attachmentMime: msg.attachmentMime.slice(0, 120),
    attachmentSize: Math.min(Math.max(0, msg.attachmentSize), 5242880),
    attachmentUrl: msg.attachmentUrl.slice(0, 400),
    mediaData: msg.mediaData.slice(0, msg.msgType === 'vocal' ? 680000 : 260000),
    readBy: [msg.senderId],
    createdAt: serverTimestamp(),
  });

  batch.update(convRef, {
    lastMessageText: previewText.slice(0, 240),
    lastMessageType: msg.msgType,
    lastMessageSenderId: msg.senderId,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function sendChatMessage(input: {
  conversationId: string;
  senderId: string;
  senderName: string;
  msgType: MessageKind;
  text: string;
  attachmentName?: string;
  attachmentMime?: string;
  attachmentSize?: number;
  attachmentUrl?: string;
  mediaData?: string;
}): Promise<{ queued: boolean }> {
  const queuedMsg: QueuedChatMessage = {
    id: generateSafeId('cmsg'),
    conversationId: input.conversationId,
    senderId: input.senderId,
    senderName: input.senderName,
    msgType: input.msgType,
    text: input.text.trim(),
    attachmentName: input.attachmentName || '',
    attachmentMime: input.attachmentMime || '',
    attachmentSize: input.attachmentSize || 0,
    attachmentUrl: input.attachmentUrl || '',
    mediaData: input.mediaData || '',
    createdAtMs: Date.now(),
  };

  if (!navigator.onLine) {
    saveChatOutbox([...loadChatOutbox(), queuedMsg]);
    return { queued: true };
  }

  try {
    await writeChatMessageBatch(queuedMsg);
    return { queued: false };
  } catch (error) {
    const errText = error instanceof Error ? error.message.toLowerCase() : '';
    if (errText.includes('offline') || errText.includes('unavailable') || errText.includes('network')) {
      saveChatOutbox([...loadChatOutbox(), queuedMsg]);
      return { queued: true };
    }
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `conversations/${input.conversationId}/messages`
    );
  }
}

export async function flushChatOutbox(): Promise<number> {
  if (!navigator.onLine) return 0;
  const outbox = loadChatOutbox();
  if (outbox.length === 0) return 0;

  const remaining: QueuedChatMessage[] = [];
  let sent = 0;
  for (const msg of outbox) {
    try {
      await writeChatMessageBatch(msg);
      sent += 1;
    } catch {
      remaining.push(msg);
    }
  }
  saveChatOutbox(remaining);
  return sent;
}

export async function markMessageAsRead(
  conversationId: string,
  messageId: string,
  uid: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'conversations', conversationId, 'messages', messageId),
      {
        readBy: arrayUnion(uid),
      }
    );
  } catch {
    // Silencieux si hors ligne
  }
}

export function removeQueuedMessage(
  conversationId: string,
  messageId: string
): void {
  const next = loadChatOutbox().filter(
    (m) => !(m.conversationId === conversationId && m.id === messageId)
  );
  saveChatOutbox(next);
}

export async function deleteMessageForMe(
  conversationId: string,
  messageId: string,
  uid: string
): Promise<void> {
  const path = `conversations/${conversationId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, path), {
      deletedFor: arrayUnion(uid),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessageForEveryone(
  conversationId: string,
  messageId: string,
  isLatestMessage: boolean
): Promise<void> {
  const path = `conversations/${conversationId}/messages/${messageId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, path), {
      msgType: 'texte',
      text: '',
      attachmentName: '',
      attachmentMime: '',
      attachmentSize: 0,
      attachmentUrl: '',
      mediaData: '',
      deletedForAll: true,
    });
    if (isLatestMessage) {
      batch.update(doc(db, 'conversations', conversationId), {
        lastMessageText: 'Message supprimé',
        lastMessageType: 'texte',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessagesForMe(
  conversationId: string,
  messageIds: string[],
  uid: string
): Promise<void> {
  if (messageIds.length === 0) return;
  const path = `conversations/${conversationId}/messages`;
  try {
    for (let i = 0; i < messageIds.length; i += 400) {
      const chunk = messageIds.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const messageId of chunk) {
        batch.update(doc(db, path, messageId), {
          deletedFor: arrayUnion(uid),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessagesForEveryone(
  conversationId: string,
  messageIds: string[],
  updateLatestPreview: boolean
): Promise<void> {
  if (messageIds.length === 0) return;
  const path = `conversations/${conversationId}/messages`;
  try {
    for (let i = 0; i < messageIds.length; i += 350) {
      const chunk = messageIds.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const messageId of chunk) {
        batch.update(doc(db, path, messageId), {
          msgType: 'texte',
          text: '',
          attachmentName: '',
          attachmentMime: '',
          attachmentSize: 0,
          attachmentUrl: '',
          mediaData: '',
          deletedForAll: true,
        });
      }
      if (updateLatestPreview && i + 350 >= messageIds.length) {
        batch.update(doc(db, 'conversations', conversationId), {
          lastMessageText: 'Message supprimé',
          lastMessageType: 'texte',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

