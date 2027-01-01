export type DomainId =
  | 'securite_alimentaire'
  | 'developpement_socio_economique'
  | 'moyens_subsistance'
  | 'protection'
  | 'general';

export type ContenuCategory = 'realisation' | 'photo' | 'actualite';

export type CandidatureType = 'emploi' | 'stage' | 'benevolat';

export type CandidatureStatus =
  | 'recue'
  | 'en_etude'
  | 'retenue'
  | 'non_retenue';

export type UserRole = 'membre' | 'charge_programme' | 'admin';

export type AccountStatus = 'en_attente' | 'valide' | 'desactive';

export type MessageKind = 'texte' | 'photo' | 'fichier' | 'vocal';

export type PublicRoute =
  | 'accueil'
  | 'apropos'
  | 'actions'
  | 'candidatures'
  | 'contact'
  | 'equipe';

export interface UtilisateurProfile {
  uid: string;
  email: string;
  displayName: string;
  firstName: string;
  lastName: string;
  phone: string;
  position: string;
  location: string;
  role: UserRole;
  status: AccountStatus;
  createdAtText?: string;
}

export interface InvitationMembre {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  position: string;
  phone: string;
  location: string;
  note: string;
  createdAtText: string;
}

export interface ConversationDoc {
  id: string;
  kind: 'privee' | 'groupe';
  title: string;
  participantIds: string[];
  groupAdminIds: string[];
  createdBy: string;
  lastMessageText: string;
  lastMessageType: MessageKind | 'aucun';
  lastMessageSenderId: string;
  lastMessageAtMs: number;
  lastMessageAtText: string;
}

export interface ChatMessageDoc {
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
  readBy: string[];
  deletedFor?: string[];
  deletedForAll?: boolean;
  createdAtMs: number;
  createdAtTime: string;
  pending?: boolean;
}

export interface ContenuPublic {
  id: string;
  category: ContenuCategory;
  title: string;
  summary: string;
  body?: string;
  domain: DomainId;
  dateLabel?: string;
  imageUrl?: string;
  imageData?: string;
  galleryImages?: string[];
  location?: string;
  published: boolean;
}

export interface OffreEmploi {
  id: string;
  title: string;
  description: string;
  location: string;
  deadline: string;
  type: CandidatureType;
  imageData?: string;
  active: boolean;
}

export interface CandidatureAdminRecord {
  id: string;
  trackingCode: string;
  isSpontaneous: boolean;
  offerId: string;
  offerTitle: string;
  lastName: string;
  firstName: string;
  phone: string;
  email: string;
  location: string;
  type: CandidatureType;
  message: string;
  cvFileName: string;
  cvFileSize: number;
  cvMimeType: string;
  letterFileName: string;
  letterFileSize: number;
  letterMimeType: string;
  diplomaFileName?: string;
  diplomaFileSize?: number;
  diplomaMimeType?: string;
  certificatesFileName?: string;
  certificatesFileSize?: number;
  certificatesMimeType?: string;
  fileLink: string;
  consentement: boolean;
  status: CandidatureStatus;
  adminNote: string;
  createdAtText: string;
  updatedAtText: string;
}

export interface ContactAdminRecord {
  id: string;
  fullName: string;
  contactInfo: string;
  subject: string;
  message: string;
  read: boolean;
  createdAtText: string;
}

export interface CandidaturePayload {
  id: string;
  trackingCode: string;
  isSpontaneous: boolean;
  offerId: string;
  offerTitle: string;
  lastName: string;
  firstName: string;
  phone: string;
  email: string;
  location: string;
  type: CandidatureType;
  message: string;
  cvFileName: string;
  cvFileSize: number;
  cvMimeType: string;
  letterFileName: string;
  letterFileSize: number;
  letterMimeType: string;
  diplomaFileName?: string;
  diplomaFileSize?: number;
  diplomaMimeType?: string;
  certificatesFileName?: string;
  certificatesFileSize?: number;
  certificatesMimeType?: string;
  fileLink: string;
  consentement: true;
  createdAtIso: string;
}

export interface SuiviResult {
  trackingCode: string;
  status: CandidatureStatus;
  type: CandidatureType;
  offerTitle: string;
  createdAtText: string;
  updatedAtText: string;
}

export interface ContactPayload {
  id: string;
  fullName: string;
  contactInfo: string;
  subject: string;
  message: string;
  createdAtIso: string;
}

export interface SavedLocalReceipt {
  trackingCode: string;
  offerTitle: string;
  type: CandidatureType;
  createdAtIso: string;
  synced: boolean;
  cvFileName: string;
  letterFileName: string;
}

export const DOMAIN_LABELS: Record<DomainId, string> = {
  securite_alimentaire: 'Sécurité alimentaire',
  developpement_socio_economique: 'Développement socio-économique',
  moyens_subsistance: 'Moyens de subsistance',
  protection: 'Protection',
  general: 'Général',
};

export const CANDIDATURE_TYPE_LABELS: Record<CandidatureType, string> = {
  emploi: 'Emploi',
  stage: 'Stage',
  benevolat: 'Bénévolat',
};

export const CANDIDATURE_STATUS_LABELS: Record<CandidatureStatus, string> = {
  recue: 'Reçue',
  en_etude: 'En étude',
  retenue: 'Retenue',
  non_retenue: 'Non retenue',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  membre: 'Membre',
  charge_programme: 'Chargé de programme',
  admin: 'Administrateur',
};

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  en_attente: 'En attente',
  valide: 'Validé',
  desactive: 'Désactivé',
};
