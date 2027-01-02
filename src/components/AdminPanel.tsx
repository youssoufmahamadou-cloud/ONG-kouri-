import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  createContenuAdmin,
  createInvitation,
  createOfferAdmin,
  deleteCandidatureAndSuivi,
  deleteContactMessage,
  deleteContenuAdmin,
  deleteInvitation,
  deleteOfferAdmin,
  downloadCandidatureFileAdmin,
  exportCandidaturesToExcel,
  exportTeamDirectoryToExcel,
  fetchAllCandidaturesAdmin,
  fetchAllContenusAdmin,
  fetchAllOffersAdmin,
  fetchAllUsersForAdmin,
  fetchContactMessagesAdmin,
  fetchInvitations,
  toggleContactMessageRead,
  toggleContenuPublishedAdmin,
  toggleOfferActiveAdmin,
  updateCandidatureStatusAndNote,
  updateContenuPhotosAdmin,
  updateUserRoleAndStatus,
} from '../lib/teamService';
import {
  compressImageToDataUrl,
  MAX_GALLERY_PHOTO_CHARS,
} from '../lib/mediaUtils';
import { formatFileSize } from '../lib/validation';
import {
  ACCOUNT_STATUS_LABELS,
  AccountStatus,
  CANDIDATURE_STATUS_LABELS,
  CANDIDATURE_TYPE_LABELS,
  CandidatureAdminRecord,
  CandidatureStatus,
  CandidatureType,
  ContactAdminRecord,
  ContenuCategory,
  ContenuPublic,
  DOMAIN_LABELS,
  DomainId,
  InvitationMembre,
  OffreEmploi,
  ROLE_LABELS,
  UserRole,
  UtilisateurProfile,
} from '../types';

import { AboutSettingsCard } from './AboutSettingsCard';
import { LogoSettingsCard } from './LogoSettingsCard';
import { SiteTextsSettingsCard } from './SiteTextsSettingsCard';

type AdminTab = 'membres' | 'candidatures' | 'messages' | 'contenus' | 'textes' | 'logo';

const CONTENU_CATEGORY_LABELS: Record<ContenuCategory, string> = {
  realisation: 'Réalisation',
  photo: 'Photo (Galerie)',
  actualite: 'Actualité / Annonce',
};

function ImagePickerField({
  label,
  required,
  imageData,
  imageInfo,
  busy,
  onPick,
  onRemove,
}: {
  label: string;
  required?: boolean;
  imageData: string;
  imageInfo: string;
  busy: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onPick(file);
  };

  return (
    <div className="p-3.5 rounded-xl border border-[#c7cec7] bg-white space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#141414]">
            {label}
            {required ? ' *' : ' (facultatif)'}
          </p>
          <p className="text-xs text-[#4b524c]">
            JPEG, PNG ou WebP depuis votre téléphone ou ordinateur — optimisée
            automatiquement pour rester légère et gratuite.
          </p>
        </div>

        <label
          className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
            busy
              ? 'bg-[#e8ece8] text-[#4b524c] pointer-events-none'
              : imageData
                ? 'border border-[#257a1b] bg-[#eef7ec] text-[#1a5c12] hover:bg-[#dfeedc]'
                : 'bg-[#141414] hover:bg-[#2a2a2a] text-white'
          }`}
        >
          <ImagePlus className="w-4 h-4" aria-hidden="true" />
          <span>
            {busy
              ? 'Optimisation…'
              : imageData
                ? 'Changer la photo'
                : 'Choisir une photo'}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={handleChange}
            className="sr-only"
          />
        </label>
      </div>

      {imageData && (
        <div className="flex items-center gap-3 pt-2 border-t border-[#dde2dd]">
          <img
            src={imageData}
            alt="Aperçu de la photo sélectionnée"
            className="w-20 h-20 rounded-xl object-cover border border-[#dde2dd] bg-[#f5f7f5] shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#257a1b]">
              Photo prête à publier
            </p>
            {imageInfo && (
              <p className="text-xs text-[#4b524c] mt-0.5 tabular-nums">
                {imageInfo}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg border border-[#dde2dd] bg-[#f5f7f5] hover:bg-red-50 hover:text-red-700 text-xs font-semibold text-[#141414] cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retirer</span>
          </button>
        </div>
      )}
    </div>
  );
}

function MultiImagePickerField({
  label,
  images,
  maxCount = 3,
  busy,
  onAddFiles,
  onRemoveAt,
}: {
  label: string;
  images: string[];
  maxCount?: number;
  busy: boolean;
  onAddFiles: (files: File[]) => void;
  onRemoveAt: (index: number) => void;
}) {
  const remaining = Math.max(0, maxCount - images.length);
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (list.length > 0) onAddFiles(list);
  };

  return (
    <div className="p-3.5 rounded-xl border border-[#c7cec7] bg-white space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#141414]">
            {label} ({images.length}/{maxCount})
          </p>
          <p className="text-xs text-[#4b524c]">
            Importez jusqu’à {maxCount} photos directement (JPEG, PNG ou WebP) —
            optimisées automatiquement pour rester gratuites et rapides sur
            téléphone.
          </p>
        </div>

        <label
          className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
            busy || remaining === 0
              ? 'bg-[#e8ece8] text-[#4b524c] pointer-events-none'
              : 'bg-[#141414] hover:bg-[#2a2a2a] text-white'
          }`}
        >
          <ImagePlus className="w-4 h-4" aria-hidden="true" />
          <span>
            {busy
              ? 'Optimisation…'
              : remaining === 0
                ? 'Maximum atteint'
                : images.length > 0
                  ? 'Ajouter d’autres photos'
                  : 'Choisir des photos'}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={busy || remaining === 0}
            onChange={handleChange}
            className="sr-only"
          />
        </label>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[#dde2dd]">
          {images.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 24)}`}
              className="relative rounded-xl overflow-hidden border border-[#dde2dd] bg-[#f5f7f5]"
            >
              <img
                src={src}
                alt={`Photo ${idx + 1}`}
                className="w-full h-24 object-cover"
              />
              <button
                type="button"
                onClick={() => onRemoveAt(idx)}
                aria-label={`Retirer la photo ${idx + 1}`}
                className="absolute top-1.5 right-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-[#141414]/85 text-white hover:bg-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  currentUid: string;
}

export function AdminPanel({ currentUid }: Props) {
  const [tab, setTab] = useState<AdminTab>('membres');
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Membres & invitations
  const [users, setUsers] = useState<UtilisateurProfile[]>([]);
  const [invites, setInvites] = useState<InvitationMembre[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userFilter, setUserFilter] = useState<'tous' | AccountStatus>('tous');
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<UserRole>('membre');
  const [invPosition, setInvPosition] = useState('');
  const [invPhone, setInvPhone] = useState('');
  const [invLocation, setInvLocation] = useState('');
  const [invNote, setInvNote] = useState('');
  const [copiedInvId, setCopiedInvId] = useState<string | null>(null);

  // Candidatures
  const [candidatures, setCandidatures] = useState<CandidatureAdminRecord[]>([]);
  const [loadingCand, setLoadingCand] = useState(false);
  const [candSearch, setCandSearch] = useState('');
  const [candStatusFilter, setCandStatusFilter] = useState<'tous' | CandidatureStatus>('tous');
  const [candTypeFilter, setCandTypeFilter] = useState<'tous' | CandidatureType>('tous');
  const [confirmDeleteCandId, setConfirmDeleteCandId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  // Messages de contact
  const [contacts, setContacts] = useState<ContactAdminRecord[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Offres & Contenus publics
  const [offers, setOffers] = useState<OffreEmploi[]>([]);
  const [contenus, setContenus] = useState<ContenuPublic[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDesc, setOfferDesc] = useState('');
  const [offerLoc, setOfferLoc] = useState('Diffa');
  const [offerDeadline, setOfferDeadline] = useState('');
  const [offerType, setOfferType] = useState<CandidatureType>('emploi');
  const [offerImageData, setOfferImageData] = useState('');
  const [offerImageInfo, setOfferImageInfo] = useState('');
  const [offerImageBusy, setOfferImageBusy] = useState(false);

  const [pubCat, setPubCat] = useState<ContenuCategory>('realisation');
  const [pubTitle, setPubTitle] = useState('');
  const [pubSummary, setPubSummary] = useState('');
  const [pubDomain, setPubDomain] = useState<DomainId>('securite_alimentaire');
  const [pubDate, setPubDate] = useState('');
  const [pubLoc, setPubLoc] = useState('Diffa');
  const [pubImageData, setPubImageData] = useState('');
  const [pubImageInfo, setPubImageInfo] = useState('');
  const [pubGalleryImages, setPubGalleryImages] = useState<string[]>([]);
  const [pubImageBusy, setPubImageBusy] = useState(false);

  // Édition rapide des photos d'un contenu déjà publié
  const [editingPhotosId, setEditingPhotosId] = useState<string | null>(null);
  const [editSingleImage, setEditSingleImage] = useState('');
  const [editGalleryImages, setEditGalleryImages] = useState<string[]>([]);
  const [editImageBusy, setEditImageBusy] = useState(false);
  const [savingEditPhotos, setSavingEditPhotos] = useState(false);

  const notify = (msg: string) => {
    setErrorMsg('');
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadMembres = async () => {
    setLoadingUsers(true);
    try {
      const [u, inv] = await Promise.all([
        fetchAllUsersForAdmin(),
        fetchInvitations(),
      ]);
      setUsers(u);
      setInvites(inv);
    } catch {
      setErrorMsg('Impossible de charger la liste des comptes.');
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadCandidatures = async () => {
    setLoadingCand(true);
    try {
      const items = await fetchAllCandidaturesAdmin();
      setCandidatures(items);
      const drafts: Record<string, string> = {};
      for (const c of items) drafts[c.id] = c.adminNote;
      setNoteDrafts(drafts);
    } catch {
      setErrorMsg('Impossible de charger les candidatures.');
    } finally {
      setLoadingCand(false);
    }
  };

  const loadContacts = async () => {
    setLoadingContacts(true);
    try {
      setContacts(await fetchContactMessagesAdmin());
    } catch {
      setErrorMsg('Impossible de charger les messages de contact.');
    } finally {
      setLoadingContacts(false);
    }
  };

  const loadContenus = async () => {
    setLoadingContent(true);
    try {
      const [o, c] = await Promise.all([
        fetchAllOffersAdmin(),
        fetchAllContenusAdmin(),
      ]);
      setOffers(o);
      setContenus(c);
    } catch {
      setErrorMsg('Impossible de charger les offres et contenus.');
    } finally {
      setLoadingContent(false);
    }
  };

  useEffect(() => {
    if (tab === 'membres') loadMembres();
    if (tab === 'candidatures') loadCandidatures();
    if (tab === 'messages') loadContacts();
    if (tab === 'contenus') loadContenus();
  }, [tab]);

  // --- Handlers Membres ---
  const filteredUsers = useMemo(() => {
    if (userFilter === 'tous') return users;
    return users.filter((u) => u.status === userFilter);
  }, [users, userFilter]);

  const pendingCount = useMemo(
    () => users.filter((u) => u.status === 'en_attente').length,
    [users]
  );

  const handleUpdateUser = async (
    target: UtilisateurProfile,
    nextRole: UserRole,
    nextStatus: AccountStatus
  ) => {
    try {
      await updateUserRoleAndStatus(target, nextRole, nextStatus);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? { ...u, role: nextRole, status: nextStatus }
            : u
        )
      );
      notify(`Compte de ${target.displayName} mis à jour.`);
    } catch {
      setErrorMsg('Échec de la mise à jour du compte.');
    }
  };

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (invName.trim().length < 2 || !invEmail.includes('@')) {
      setErrorMsg('Indiquez un nom complet et une adresse e-mail valide.');
      return;
    }
    try {
      const created = await createInvitation({
        email: invEmail,
        fullName: invName,
        role: invRole,
        position: invPosition,
        phone: invPhone,
        location: invLocation,
        note: invNote,
      });
      setInvites((prev) => [created, ...prev]);
      setInvName('');
      setInvEmail('');
      setInvRole('membre');
      setInvPosition('');
      setInvPhone('');
      setInvLocation('');
      setInvNote('');
      setShowInviteForm(false);
      notify('Membre ajouté à la liste de pré-inscription.');
    } catch {
      setErrorMsg('Impossible d’enregistrer cette pré-inscription.');
    }
  };

  const handleCopyInviteText = async (inv: InvitationMembre) => {
    const appUrl = window.location.origin;
    const text = `Bonjour ${inv.fullName},\nVous êtes invité(e) à rejoindre la messagerie de l'équipe ONG Kouri (${ROLE_LABELS[inv.role]}).\n1. Ouvrez l'application : ${appUrl}\n2. Cliquez sur « Équipe · Messagerie » puis connectez-vous (e-mail ou Google) avec l'adresse ${inv.email}.\n3. Votre compte sera validé par l'administrateur.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvId(inv.id);
      setTimeout(() => setCopiedInvId(null), 2500);
    } catch {
      setErrorMsg('Copie automatique impossible sur ce navigateur.');
    }
  };

  const handleDeleteInvite = async (id: string) => {
    try {
      await deleteInvitation(id);
      setInvites((prev) => prev.filter((i) => i.id !== id));
      notify('Pré-inscription retirée.');
    } catch {
      setErrorMsg('Impossible de supprimer cette pré-inscription.');
    }
  };

  // --- Handlers Candidatures ---
  const filteredCandidatures = useMemo(() => {
    const q = candSearch.trim().toLowerCase();
    return candidatures.filter((c) => {
      if (candStatusFilter !== 'tous' && c.status !== candStatusFilter)
        return false;
      if (candTypeFilter !== 'tous' && c.type !== candTypeFilter) return false;
      if (!q) return true;
      return (
        c.lastName.toLowerCase().includes(q) ||
        c.firstName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.trackingCode.toLowerCase().includes(q) ||
        c.offerTitle.toLowerCase().includes(q)
      );
    });
  }, [candidatures, candSearch, candStatusFilter, candTypeFilter]);

  const handleSaveCandidature = async (
    record: CandidatureAdminRecord,
    nextStatus: CandidatureStatus
  ) => {
    const note = noteDrafts[record.id] ?? record.adminNote;
    try {
      await updateCandidatureStatusAndNote(record, nextStatus, note);
      setCandidatures((prev) =>
        prev.map((c) =>
          c.id === record.id ? { ...c, status: nextStatus, adminNote: note } : c
        )
      );
      notify(
        `Dossier ${record.trackingCode} passé en « ${CANDIDATURE_STATUS_LABELS[nextStatus]} ».`
      );
    } catch {
      setErrorMsg('Impossible de mettre à jour ce dossier.');
    }
  };

  const handleDownloadFile = async (
    applicationId: string,
    slot: 'cv' | 'letter' | 'diploma' | 'certificates',
    fileName: string
  ) => {
    const key = `${applicationId}_${slot}`;
    setErrorMsg('');
    setDownloadingKey(key);
    try {
      const found = await downloadCandidatureFileAdmin(
        applicationId,
        slot,
        fileName
      );
      if (!found) {
        setErrorMsg(
          'Ce fichier a été déposé avant l’activation de la sauvegarde directe : aucun contenu n’est stocké pour ce dossier.'
        );
      } else {
        notify(`Téléchargement de ${fileName} lancé.`);
      }
    } catch {
      setErrorMsg('Impossible de télécharger ce fichier pour le moment.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDeleteCandidature = async (record: CandidatureAdminRecord) => {
    try {
      await deleteCandidatureAndSuivi(record);
      setCandidatures((prev) => prev.filter((c) => c.id !== record.id));
      setConfirmDeleteCandId(null);
      notify('Données du candidat supprimées définitivement.');
    } catch {
      setErrorMsg('Suppression impossible.');
    }
  };

  // --- Handlers Contact ---
  const handleToggleContact = async (c: ContactAdminRecord) => {
    try {
      await toggleContactMessageRead(c.id, !c.read);
      setContacts((prev) =>
        prev.map((x) => (x.id === c.id ? { ...x, read: !c.read } : x))
      );
    } catch {
      setErrorMsg('Impossible de modifier ce message.');
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      await deleteContactMessage(id);
      setContacts((prev) => prev.filter((x) => x.id !== id));
      notify('Message supprimé.');
    } catch {
      setErrorMsg('Suppression impossible.');
    }
  };

  // --- Handlers Offres & Contenus ---
  const handlePickOfferImage = async (file: File) => {
    setErrorMsg('');
    setOfferImageBusy(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setOfferImageData(compressed.dataUrl);
      setOfferImageInfo(
        `${file.name} · optimisée à ${formatFileSize(compressed.sizeBytes)}`
      );
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Impossible de traiter cette photo.'
      );
    } finally {
      setOfferImageBusy(false);
    }
  };

  const handlePickPubImage = async (file: File) => {
    setErrorMsg('');
    setPubImageBusy(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPubImageData(compressed.dataUrl);
      setPubImageInfo(
        `${file.name} · optimisée à ${formatFileSize(compressed.sizeBytes)}`
      );
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Impossible de traiter cette photo.'
      );
    } finally {
      setPubImageBusy(false);
    }
  };

  const handleAddPubGalleryFiles = async (files: File[]) => {
    const remaining = Math.max(0, 3 - pubGalleryImages.length);
    if (remaining === 0) return;
    setErrorMsg('');
    setPubImageBusy(true);
    try {
      const added: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const compressed = await compressImageToDataUrl(
          file,
          MAX_GALLERY_PHOTO_CHARS
        );
        added.push(compressed.dataUrl);
      }
      setPubGalleryImages((prev) => [...prev, ...added].slice(0, 3));
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Impossible de traiter une des photos.'
      );
    } finally {
      setPubImageBusy(false);
    }
  };

  const openEditPhotos = (item: ContenuPublic) => {
    if (editingPhotosId === item.id) {
      setEditingPhotosId(null);
      return;
    }
    setErrorMsg('');
    setEditingPhotosId(item.id);
    if (item.category === 'realisation') {
      const combined = [
        ...(item.galleryImages || []),
        ...(item.imageData ? [item.imageData] : []),
      ];
      const unique = Array.from(new Set(combined)).slice(0, 3);
      setEditGalleryImages(unique);
      setEditSingleImage('');
    } else {
      setEditSingleImage(item.imageData || '');
      setEditGalleryImages([]);
    }
  };

  const handleAddEditGalleryFiles = async (files: File[]) => {
    const remaining = Math.max(0, 3 - editGalleryImages.length);
    if (remaining === 0) return;
    setErrorMsg('');
    setEditImageBusy(true);
    try {
      const added: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const compressed = await compressImageToDataUrl(
          file,
          MAX_GALLERY_PHOTO_CHARS
        );
        added.push(compressed.dataUrl);
      }
      setEditGalleryImages((prev) => [...prev, ...added].slice(0, 3));
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Impossible de traiter une des photos.'
      );
    } finally {
      setEditImageBusy(false);
    }
  };

  const handlePickEditSingleImage = async (file: File) => {
    setErrorMsg('');
    setEditImageBusy(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setEditSingleImage(compressed.dataUrl);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Impossible de traiter cette photo.'
      );
    } finally {
      setEditImageBusy(false);
    }
  };

  const handleSaveEditPhotos = async (item: ContenuPublic) => {
    setErrorMsg('');
    setSavingEditPhotos(true);
    try {
      const isRealisation = item.category === 'realisation';
      const bigIdx = isRealisation
        ? editGalleryImages.findIndex((x) => x.length > 195000)
        : -1;
      const nextImageData = isRealisation
        ? bigIdx >= 0
          ? editGalleryImages[bigIdx]
          : ''
        : editSingleImage;
      const nextGallery = isRealisation
        ? editGalleryImages
            .filter((x, i) => i !== bigIdx && x.length <= 195000)
            .slice(0, 3)
        : [];
      await updateContenuPhotosAdmin(item.id, {
        imageData: nextImageData,
        galleryImages: nextGallery,
      });
      setContenus((prev) =>
        prev.map((x) =>
          x.id === item.id
            ? {
                ...x,
                imageData: nextImageData || undefined,
                galleryImages: nextGallery.length > 0 ? nextGallery : undefined,
              }
            : x
        )
      );
      setEditingPhotosId(null);
      notify('Photos enregistrées sur la publication.');
    } catch {
      setErrorMsg('Impossible d’enregistrer les photos.');
    } finally {
      setSavingEditPhotos(false);
    }
  };

  const handleCreateOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (offerImageBusy) {
      setErrorMsg('Patientez pendant l’optimisation de la photo.');
      return;
    }
    if (
      offerTitle.trim().length < 3 ||
      offerDesc.trim().length < 10 ||
      offerLoc.trim().length < 2 ||
      offerDeadline.trim().length < 4
    ) {
      setErrorMsg('Complétez tous les champs de l’offre (description min. 10 car.).');
      return;
    }
    try {
      const created = await createOfferAdmin({
        title: offerTitle,
        description: offerDesc,
        location: offerLoc,
        deadline: offerDeadline,
        type: offerType,
        imageData: offerImageData,
        active: true,
      });
      setOffers((prev) => [created, ...prev]);
      setOfferTitle('');
      setOfferDesc('');
      setOfferDeadline('');
      setOfferImageData('');
      setOfferImageInfo('');
      notify('Offre publiée sur l’espace public.');
    } catch {
      setErrorMsg('Impossible de publier cette offre.');
    }
  };

  const handleCreateContenu = async (e: FormEvent) => {
    e.preventDefault();
    if (pubImageBusy) {
      setErrorMsg('Patientez pendant l’optimisation de la photo.');
      return;
    }
    if (pubTitle.trim().length < 2) {
      setErrorMsg('Indiquez un titre (2 caractères minimum).');
      return;
    }
    if (pubCat === 'photo' && !pubImageData) {
      setErrorMsg('Veuillez choisir une photo à publier dans la galerie.');
      return;
    }
    try {
      const isRealisation = pubCat === 'realisation';
      const created = await createContenuAdmin({
        category: pubCat,
        title: pubTitle,
        summary: pubSummary,
        domain: pubDomain,
        dateLabel: pubDate,
        location: pubLoc,
        imageData: isRealisation ? '' : pubImageData,
        galleryImages: isRealisation ? pubGalleryImages : [],
        published: true,
      });
      setContenus((prev) => [created, ...prev]);
      setPubTitle('');
      setPubSummary('');
      setPubDate('');
      setPubImageData('');
      setPubImageInfo('');
      setPubGalleryImages([]);
      notify('Contenu publié sur la page Nos actions.');
    } catch {
      setErrorMsg('Impossible de publier ce contenu.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Téléchargement des présentations Word */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-3.5 rounded-2xl bg-[#eef7ec] border border-[#cfe4cb]">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#141414]">
            Présentations Word de l’application
          </p>
          <p className="text-xs text-[#4b524c]">
            Deux documents à jour (.docx) : le guide complet pour les membres et la fiche résumée pour les partenaires et le public.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          <a
            href="/Presentation_Detaillee_Membres_ONG_Kouri.docx"
            download="Presentation_Detaillee_Membres_ONG_Kouri.docx"
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1e6416] text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Détaillée — Membres</span>
          </a>
          <a
            href="/Presentation_Resume_ONG_Kouri.docx"
            download="Presentation_Resume_ONG_Kouri.docx"
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border border-[#257a1b] bg-white hover:bg-[#f5faf4] text-[#1a5c12] text-xs sm:text-sm font-semibold whitespace-nowrap transition"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Résumé — Externe</span>
          </a>
        </div>
      </div>

      {/* Sous-onglets Admin */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'membres', label: pendingCount > 0 ? `Membres (${pendingCount})` : 'Membres' },
            { id: 'candidatures', label: 'Candidatures' },
            { id: 'messages', label: 'Contacts' },
            { id: 'contenus', label: 'Offres & Contenus' },
            { id: 'textes', label: 'Textes' },
            { id: 'logo', label: 'Logo & À propos' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setErrorMsg('');
                setTab(t.id);
              }}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                active
                  ? 'bg-[#141414] text-white'
                  : 'bg-[#f5f7f5] text-[#141414] hover:bg-[#e8ece8]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#eef7ec] border border-[#cfe4cb] text-sm font-semibold text-[#1a5c12]"
        >
          {toast}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {/* ==================== TAB 1 : MEMBRES ==================== */}
      {tab === 'membres' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'tous', label: 'Tous' },
                  { id: 'en_attente', label: 'En attente' },
                  { id: 'valide', label: 'Validés' },
                  { id: 'desactive', label: 'Désactivés' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    userFilter === f.id
                      ? 'bg-[#257a1b] text-white'
                      : 'bg-[#f5f7f5] text-[#4b524c] hover:text-[#141414]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportTeamDirectoryToExcel(users)}
                disabled={users.length === 0}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#dde2dd] bg-white hover:bg-[#f5f7f5] text-xs font-semibold text-[#141414] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInviteForm((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Ajouter un membre</span>
              </button>
            </div>
          </div>

          {showInviteForm && (
            <form
              onSubmit={handleCreateInvite}
              className="p-5 rounded-2xl border border-[#cfe4cb] bg-[#eef7ec] space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#141414]">
                    Pré-inscrire un membre d’équipe
                  </h3>
                  <p className="text-xs text-[#4b524c] mt-0.5">
                    Enregistrez ses informations et copiez le message
                    d’invitation à lui envoyer (WhatsApp, SMS ou e-mail).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInviteForm(false)}
                  aria-label="Fermer"
                  className="p-1 text-[#4b524c] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nom complet *"
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Adresse e-mail Google *"
                  value={invEmail}
                  onChange={(e) => setInvEmail(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <select
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as UserRole)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                >
                  <option value="membre">Rôle : Membre</option>
                  <option value="charge_programme">
                    Rôle : Chargé de programme
                  </option>
                  <option value="admin">Rôle : Administrateur</option>
                </select>
                <input
                  type="text"
                  placeholder="Poste (ex. : Animateur)"
                  value={invPosition}
                  onChange={(e) => setInvPosition(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <input
                  type="tel"
                  placeholder="Téléphone"
                  value={invPhone}
                  onChange={(e) => setInvPhone(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <input
                  type="text"
                  placeholder="Localité (ex. : Diffa)"
                  value={invLocation}
                  onChange={(e) => setInvLocation(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Note interne (facultatif)"
                value={invNote}
                onChange={(e) => setInvNote(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
              />
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer"
              >
                Enregistrer la pré-inscription
              </button>
            </form>
          )}

          {/* Comptes inscrits */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#141414]">
              Comptes connectés ({filteredUsers.length})
            </h3>
            {loadingUsers ? (
              <p className="text-sm text-[#4b524c]">Chargement…</p>
            ) : filteredUsers.length === 0 ? (
              <p className="p-4 rounded-xl bg-[#f5f7f5] border border-[#dde2dd] text-sm text-[#4b524c]">
                Aucun compte dans cette catégorie.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredUsers.map((u) => {
                  const isSelf = u.uid === currentUid;
                  return (
                    <div
                      key={u.uid}
                      className="p-4 rounded-2xl border border-[#dde2dd] bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-[#141414]">
                          {u.displayName}
                          {isSelf ? ' (vous)' : ''}
                        </p>
                        <p className="text-xs text-[#4b524c] break-all">
                          {u.email}
                          {u.position ? ` · ${u.position}` : ''}
                          {u.location ? ` · ${u.location}` : ''}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#141414]">
                          Statut :{' '}
                          <span
                            className={
                              u.status === 'valide'
                                ? 'text-[#257a1b]'
                                : u.status === 'en_attente'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }
                          >
                            {ACCOUNT_STATUS_LABELS[u.status]}
                          </span>
                          {' · '}Rôle : {ROLE_LABELS[u.role]}
                        </p>
                      </div>

                      {!isSelf && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Rôle de ${u.displayName}`}
                            value={u.role}
                            onChange={(e) =>
                              handleUpdateUser(
                                u,
                                e.target.value as UserRole,
                                u.status
                              )
                            }
                            className="min-h-[40px] px-2.5 rounded-lg border border-[#c7cec7] text-xs font-semibold bg-white"
                          >
                            <option value="membre">Membre</option>
                            <option value="charge_programme">
                              Chargé de programme
                            </option>
                            <option value="admin">Administrateur</option>
                          </select>

                          {u.status !== 'valide' ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateUser(u, u.role, 'valide')
                              }
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Valider</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateUser(u, u.role, 'desactive')
                              }
                              className="min-h-[40px] px-3.5 rounded-lg border border-[#dde2dd] bg-[#f5f7f5] hover:bg-red-50 hover:text-red-700 text-xs font-semibold text-[#141414] cursor-pointer"
                            >
                              Désactiver
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Liste des pré-inscriptions */}
          {invites.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#141414]">
                Membres pré-inscrits ({invites.length})
              </h3>
              <div className="divide-y divide-[#dde2dd] border border-[#dde2dd] rounded-2xl bg-white">
                {invites.map((inv) => {
                  const joined = users.some(
                    (u) => u.email.toLowerCase() === inv.email.toLowerCase()
                  );
                  return (
                    <div
                      key={inv.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#141414]">
                          {inv.fullName}
                        </p>
                        <p className="text-xs text-[#4b524c] break-all">
                          {inv.email} · {ROLE_LABELS[inv.role]}
                          {inv.position ? ` · ${inv.position}` : ''}
                          {joined ? ' · Déjà inscrit' : ' · En attente de connexion'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyInviteText(inv)}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#dde2dd] bg-[#f5f7f5] text-xs font-semibold text-[#141414] cursor-pointer"
                        >
                          {copiedInvId === inv.id ? (
                            <Check className="w-3.5 h-3.5 text-[#257a1b]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedInvId === inv.id
                              ? 'Copié'
                              : 'Copier invitation'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteInvite(inv.id)}
                          aria-label={`Supprimer l'invitation de ${inv.fullName}`}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#dde2dd] text-[#4b524c] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2 : CANDIDATURES ==================== */}
      {tab === 'candidatures' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#4b524c] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={candSearch}
                onChange={(e) => setCandSearch(e.target.value)}
                placeholder="Rechercher nom, téléphone, localité, code KR-…"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#c7cec7] text-sm bg-white"
              />
            </div>
            <select
              value={candStatusFilter}
              onChange={(e) =>
                setCandStatusFilter(e.target.value as 'tous' | CandidatureStatus)
              }
              className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm bg-white"
            >
              <option value="tous">Tous statuts</option>
              <option value="recue">Reçue</option>
              <option value="en_etude">En étude</option>
              <option value="retenue">Retenue</option>
              <option value="non_retenue">Non retenue</option>
            </select>
            <select
              value={candTypeFilter}
              onChange={(e) =>
                setCandTypeFilter(e.target.value as 'tous' | CandidatureType)
              }
              className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm bg-white"
            >
              <option value="tous">Tous types</option>
              <option value="emploi">Emploi</option>
              <option value="stage">Stage</option>
              <option value="benevolat">Bénévolat</option>
            </select>
            <button
              type="button"
              onClick={() => exportCandidaturesToExcel(filteredCandidatures)}
              disabled={filteredCandidatures.length === 0}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export Excel</span>
            </button>
          </div>

          {loadingCand ? (
            <p className="text-sm text-[#4b524c]">Chargement…</p>
          ) : filteredCandidatures.length === 0 ? (
            <p className="p-5 rounded-2xl bg-[#f5f7f5] border border-[#dde2dd] text-sm text-[#4b524c]">
              Aucune candidature correspondante.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredCandidatures.map((c) => (
                <article
                  key={c.id}
                  className="p-5 rounded-2xl border border-[#dde2dd] bg-white space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#4b524c] tabular-nums">
                        <span className="font-mono font-bold text-[#141414]">
                          {c.trackingCode}
                        </span>{' '}
                        · {CANDIDATURE_TYPE_LABELS[c.type]} · {c.createdAtText}
                      </p>
                      <h3 className="mt-1 font-display text-base font-bold text-[#141414]">
                        {c.firstName} {c.lastName}
                      </h3>
                      <p className="text-xs text-[#4b524c]">
                        {c.offerTitle} · {c.location} · {c.phone}
                        {c.email ? ` · ${c.email}` : ''}
                      </p>
                    </div>
                    <p className="text-xs font-bold text-[#257a1b]">
                      {CANDIDATURE_STATUS_LABELS[c.status]}
                    </p>
                  </div>

                  <p className="text-sm text-[#141414] bg-[#f5f7f5] p-3 rounded-xl leading-relaxed whitespace-pre-line">
                    {c.message}
                  </p>

                  {(c.cvFileName ||
                    c.letterFileName ||
                    c.diplomaFileName ||
                    c.certificatesFileName ||
                    c.fileLink) && (
                    <div className="space-y-2 p-3 rounded-xl bg-[#f5f7f5] border border-[#dde2dd]">
                      <p className="text-xs font-bold text-[#141414]">
                        Pièces jointes du dossier
                      </p>
                      {(
                        [
                          c.cvFileName
                            ? {
                                slot: 'cv' as const,
                                label: 'CV',
                                name: c.cvFileName,
                                size: c.cvFileSize,
                              }
                            : null,
                          c.letterFileName
                            ? {
                                slot: 'letter' as const,
                                label:
                                  c.type === 'emploi'
                                    ? 'Lettre de motivation'
                                    : c.type === 'stage'
                                      ? 'Demande de stage'
                                      : 'Demande de bénévolat',
                                name: c.letterFileName,
                                size: c.letterFileSize,
                              }
                            : null,
                          c.diplomaFileName
                            ? {
                                slot: 'diploma' as const,
                                label: 'Diplôme',
                                name: c.diplomaFileName,
                                size: c.diplomaFileSize || 0,
                              }
                            : null,
                          c.certificatesFileName
                            ? {
                                slot: 'certificates' as const,
                                label: 'Attestations',
                                name: c.certificatesFileName,
                                size: c.certificatesFileSize || 0,
                              }
                            : null,
                        ].filter(Boolean) as Array<{
                          slot: 'cv' | 'letter' | 'diploma' | 'certificates';
                          label: string;
                          name: string;
                          size: number;
                        }>
                      ).map((f) => {
                        const key = `${c.id}_${f.slot}`;
                        const busy = downloadingKey === key;
                        return (
                          <div
                            key={f.slot}
                            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-2.5 rounded-lg bg-white border border-[#dde2dd]"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#141414]">
                                {f.label}
                              </p>
                              <p className="text-xs text-[#4b524c] truncate">
                                {f.name} ({formatFileSize(f.size)})
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleDownloadFile(c.id, f.slot, f.name)
                              }
                              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{busy ? 'Ouverture…' : 'Télécharger'}</span>
                            </button>
                          </div>
                        );
                      })}
                      {c.fileLink && (
                        <p className="text-xs text-[#4b524c] pt-1">
                          Lien externe :{' '}
                          <a
                            href={c.fileLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#257a1b] underline break-all"
                          >
                            {c.fileLink}
                          </a>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#dde2dd] space-y-3">
                    <input
                      type="text"
                      value={noteDrafts[c.id] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [c.id]: e.target.value,
                        }))
                      }
                      placeholder="Note interne (visible par l'administrateur uniquement)"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#c7cec7] text-xs bg-white"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            'recue',
                            'en_etude',
                            'retenue',
                            'non_retenue',
                          ] as CandidatureStatus[]
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleSaveCandidature(c, st)}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition ${
                              c.status === st
                                ? 'bg-[#257a1b] text-white'
                                : 'border border-[#dde2dd] bg-white text-[#141414] hover:bg-[#f5f7f5]'
                            }`}
                          >
                            {CANDIDATURE_STATUS_LABELS[st]}
                          </button>
                        ))}
                      </div>

                      {confirmDeleteCandId === c.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteCandidature(c)}
                            className="min-h-[36px] px-3 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirmer suppression
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCandId(null)}
                            className="min-h-[36px] px-3 rounded-lg border border-[#dde2dd] text-xs font-semibold cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCandId(c.id)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Supprimer données</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3 : MESSAGES DE CONTACT ==================== */}
      {tab === 'messages' && (
        <div className="space-y-4">
          {loadingContacts ? (
            <p className="text-sm text-[#4b524c]">Chargement…</p>
          ) : contacts.length === 0 ? (
            <p className="p-5 rounded-2xl bg-[#f5f7f5] border border-[#dde2dd] text-sm text-[#4b524c]">
              Aucun message reçu via le formulaire de contact.
            </p>
          ) : (
            <div className="space-y-3">
              {contacts.map((m) => (
                <article
                  key={m.id}
                  className={`p-5 rounded-2xl border ${
                    m.read
                      ? 'border-[#dde2dd] bg-white'
                      : 'border-[#cfe4cb] bg-[#eef7ec]'
                  } space-y-2`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold text-[#141414]">
                        {m.subject}
                      </p>
                      <p className="text-xs text-[#4b524c]">
                        {m.fullName} · {m.contactInfo} · {m.createdAtText}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleContact(m)}
                        className="min-h-[34px] px-3 rounded-lg border border-[#dde2dd] bg-white text-xs font-semibold cursor-pointer"
                      >
                        {m.read ? 'Marquer non lu' : 'Marquer lu'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(m.id)}
                        aria-label="Supprimer le message"
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-[#dde2dd] bg-white text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-[#141414] leading-relaxed whitespace-pre-line">
                    {m.message}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB : TEXTES ==================== */}
      {tab === 'textes' && <SiteTextsSettingsCard />}

      {/* ==================== TAB 5 : LOGO & À PROPOS ==================== */}
      {tab === 'logo' && (
        <div className="space-y-6">
          <LogoSettingsCard />
          <AboutSettingsCard />
        </div>
      )}

      {/* ==================== TAB 4 : OFFRES & CONTENUS ==================== */}
      {tab === 'contenus' && (
        <div className="space-y-8">
          {/* Offres d'emploi */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#141414]">
              Publier une offre (Emploi / Stage / Bénévolat)
            </h3>
            <form
              onSubmit={handleCreateOffer}
              className="p-5 rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Titre de l’offre *"
                  value={offerTitle}
                  onChange={(e) => setOfferTitle(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <select
                  value={offerType}
                  onChange={(e) => setOfferType(e.target.value as CandidatureType)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                >
                  <option value="emploi">Emploi</option>
                  <option value="stage">Stage</option>
                  <option value="benevolat">Bénévolat</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Lieu (ex. : Diffa) *"
                  value={offerLoc}
                  onChange={(e) => setOfferLoc(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Date limite (ex. : 30 mai 2027) *"
                  value={offerDeadline}
                  onChange={(e) => setOfferDeadline(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
              </div>
              <textarea
                rows={3}
                required
                placeholder="Description du poste, profil recherché… *"
                value={offerDesc}
                onChange={(e) => setOfferDesc(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
              />
              <ImagePickerField
                label="Affiche ou photo de l’offre"
                imageData={offerImageData}
                imageInfo={offerImageInfo}
                busy={offerImageBusy}
                onPick={handlePickOfferImage}
                onRemove={() => {
                  setOfferImageData('');
                  setOfferImageInfo('');
                }}
              />
              <button
                type="submit"
                disabled={offerImageBusy}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Publier l’offre</span>
              </button>
            </form>

            {!loadingContent && offers.length > 0 && (
              <div className="divide-y divide-[#dde2dd] border border-[#dde2dd] rounded-2xl bg-white">
                {offers.map((o) => (
                  <div
                    key={o.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {o.imageData && (
                        <img
                          src={o.imageData}
                          alt={o.title}
                          className="w-14 h-14 rounded-xl object-cover border border-[#dde2dd] bg-[#f5f7f5] shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#141414]">
                          {o.title}
                        </p>
                        <p className="text-xs text-[#4b524c]">
                          {CANDIDATURE_TYPE_LABELS[o.type]} · {o.location} · Limite :{' '}
                          {o.deadline} · {o.active ? 'Visible' : 'Masquée'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleOfferActiveAdmin(o.id, !o.active);
                          setOffers((prev) =>
                            prev.map((x) =>
                              x.id === o.id ? { ...x, active: !o.active } : x
                            )
                          );
                        }}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg border border-[#dde2dd] bg-[#f5f7f5] text-xs font-semibold cursor-pointer"
                      >
                        {o.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{o.active ? 'Masquer' : 'Activer'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteOfferAdmin(o.id);
                          setOffers((prev) => prev.filter((x) => x.id !== o.id));
                          notify('Offre supprimée.');
                        }}
                        aria-label="Supprimer l'offre"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#dde2dd] text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Réalisations, Galerie, Actualités */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#141414]">
              Ajouter une réalisation, photo ou actualité / annonce
            </h3>
            <form
              onSubmit={handleCreateContenu}
              className="p-5 rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] space-y-4"
            >
              {/* Gros boutons de type de publication */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#4b524c]">
                  Type de publication
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'realisation', label: 'Réalisation' },
                      { id: 'photo', label: 'Photo (Galerie)' },
                      { id: 'actualite', label: 'Actualité / Annonce' },
                    ] as const
                  ).map((cat) => {
                    const active = pubCat === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setErrorMsg('');
                          setPubCat(cat.id);
                        }}
                        className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold cursor-pointer transition ${
                          active
                            ? 'bg-[#257a1b] text-white'
                            : 'bg-white border border-[#c7cec7] text-[#141414] hover:bg-[#eef7ec]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  aria-label="Domaine d’intervention"
                  value={pubDomain}
                  onChange={(e) => setPubDomain(e.target.value as DomainId)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                >
                  {(Object.keys(DOMAIN_LABELS) as DomainId[]).map((d) => (
                    <option key={d} value={d}>
                      {DOMAIN_LABELS[d]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Titre *"
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <input
                  type="text"
                  placeholder="Localité (ex. : Diffa)"
                  value={pubLoc}
                  onChange={(e) => setPubLoc(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
                <input
                  type="text"
                  placeholder="Date / période (ex. : Mars 2026)"
                  value={pubDate}
                  onChange={(e) => setPubDate(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
                />
              </div>

              {pubCat === 'realisation' ? (
                <MultiImagePickerField
                  label="Photos de la réalisation"
                  images={pubGalleryImages}
                  maxCount={3}
                  busy={pubImageBusy}
                  onAddFiles={handleAddPubGalleryFiles}
                  onRemoveAt={(idx) =>
                    setPubGalleryImages((prev) =>
                      prev.filter((_, i) => i !== idx)
                    )
                  }
                />
              ) : (
                <ImagePickerField
                  label={
                    pubCat === 'photo'
                      ? 'Photo à publier dans la galerie'
                      : 'Photo de l’actualité / annonce'
                  }
                  required={pubCat === 'photo'}
                  imageData={pubImageData}
                  imageInfo={pubImageInfo}
                  busy={pubImageBusy}
                  onPick={handlePickPubImage}
                  onRemove={() => {
                    setPubImageData('');
                    setPubImageInfo('');
                  }}
                />
              )}

              <textarea
                rows={3}
                placeholder="Résumé court…"
                value={pubSummary}
                onChange={(e) => setPubSummary(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#c7cec7] bg-white text-sm"
              />
              <button
                type="submit"
                disabled={pubImageBusy}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Publier sur Nos actions</span>
              </button>
            </form>

            {!loadingContent && contenus.length > 0 && (
              <div className="divide-y divide-[#dde2dd] border border-[#dde2dd] rounded-2xl bg-white">
                {contenus.map((item) => {
                  const allPhotos = Array.from(
                    new Set([
                      ...(item.galleryImages || []),
                      ...(item.imageData ? [item.imageData] : []),
                      ...(item.imageUrl ? [item.imageUrl] : []),
                    ])
                  );
                  const thumb = allPhotos[0];
                  const isEditingThis = editingPhotosId === item.id;
                  return (
                    <div key={item.id} className="p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {thumb && (
                            <img
                              src={thumb}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-xl object-cover border border-[#dde2dd] bg-[#f5f7f5] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#141414]">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#4b524c]">
                              {CONTENU_CATEGORY_LABELS[item.category]} ·{' '}
                              {DOMAIN_LABELS[item.domain]} ·{' '}
                              {allPhotos.length > 0
                                ? `${allPhotos.length} photo${allPhotos.length > 1 ? 's' : ''}`
                                : 'Aucune photo'}{' '}
                              · {item.published ? 'Publié' : 'Masqué'}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditPhotos(item)}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[#cfe4cb] bg-[#eef7ec] hover:bg-[#dfeedc] text-xs font-semibold text-[#1a5c12] cursor-pointer"
                          >
                            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {isEditingThis
                                ? 'Fermer'
                                : allPhotos.length > 0
                                  ? 'Photos'
                                  : 'Ajouter photo'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await toggleContenuPublishedAdmin(
                                item.id,
                                !item.published
                              );
                              setContenus((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, published: !item.published }
                                    : x
                                )
                              );
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-[#dde2dd] bg-[#f5f7f5] text-xs font-semibold cursor-pointer"
                          >
                            {item.published ? 'Masquer' : 'Publier'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteContenuAdmin(item.id);
                              setContenus((prev) =>
                                prev.filter((x) => x.id !== item.id)
                              );
                              if (editingPhotosId === item.id) {
                                setEditingPhotosId(null);
                              }
                              notify('Contenu supprimé.');
                            }}
                            aria-label="Supprimer le contenu"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#dde2dd] text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isEditingThis && (
                        <div className="p-3.5 rounded-xl bg-[#f5f7f5] border border-[#dde2dd] space-y-3">
                          {item.category === 'realisation' ? (
                            <MultiImagePickerField
                              label="Photos de cette réalisation"
                              images={editGalleryImages}
                              maxCount={3}
                              busy={editImageBusy}
                              onAddFiles={handleAddEditGalleryFiles}
                              onRemoveAt={(idx) =>
                                setEditGalleryImages((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                            />
                          ) : (
                            <ImagePickerField
                              label="Photo de cette publication"
                              required={item.category === 'photo'}
                              imageData={editSingleImage}
                              imageInfo=""
                              busy={editImageBusy}
                              onPick={handlePickEditSingleImage}
                              onRemove={() => setEditSingleImage('')}
                            />
                          )}
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={editImageBusy || savingEditPhotos}
                              onClick={() => handleSaveEditPhotos(item)}
                              className="min-h-[40px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {savingEditPhotos
                                ? 'Enregistrement…'
                                : 'Enregistrer les photos'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPhotosId(null)}
                              className="min-h-[40px] px-4 rounded-xl border border-[#dde2dd] bg-white text-xs font-semibold text-[#141414] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
