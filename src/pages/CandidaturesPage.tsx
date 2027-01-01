import {
  Briefcase,
  CheckCircle2,
  Copy,
  FileText,
  MapPin,
  Search,
  Upload,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { MediaViewerModal, ViewerMediaItem } from '../components/MediaViewerModal';
import { useSiteContent } from '../context/SiteContentContext';
import {
  CandidatureFileSlot,
  fetchActiveOffres,
  lookupSuiviByCode,
  submitCandidature,
  uploadCandidatureFiles,
} from '../lib/firestoreService';
import {
  canSubmitNow,
  getLocalReceipts,
  recordSubmissionTimestamp,
  saveLocalReceipt,
} from '../lib/offlineQueue';
import {
  FIELD_LIMITS,
  formatFileSize,
  formatFrenchDate,
  generateSafeId,
  generateTrackingCode,
  isValidOptionalUrl,
  validateDocumentFile,
} from '../lib/validation';
import {
  CANDIDATURE_STATUS_LABELS,
  CANDIDATURE_TYPE_LABELS,
  CandidatureType,
  OffreEmploi,
  SavedLocalReceipt,
  SuiviResult,
} from '../types';

type SubTab = 'offres' | 'formulaire' | 'suivi';

export function CandidaturesPage() {
  const { texts } = useSiteContent();
  const [subTab, setSubTab] = useState<SubTab>('offres');
  const [offers, setOffers] = useState<OffreEmploi[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [viewerItem, setViewerItem] = useState<ViewerMediaItem | null>(null);

  // Offre sélectionnée pour préremplir le formulaire
  const [selectedOffer, setSelectedOffer] = useState<OffreEmploi | null>(null);

  // Formulaire
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState<CandidatureType>('stage');
  const [message, setMessage] = useState('');
  const [fileLink, setFileLink] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [letterFile, setLetterFile] = useState<File | null>(null);
  const [diplomaFile, setDiplomaFile] = useState<File | null>(null);
  const [certificatesFile, setCertificatesFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  // Confirmation après dépôt
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submittedQueued, setSubmittedQueued] = useState(false);
  const [copied, setCopied] = useState(false);

  // Historique local sur ce téléphone
  const [receipts, setReceipts] = useState<SavedLocalReceipt[]>([]);

  // Suivi par numéro
  const [searchCode, setSearchCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [suiviResult, setSuiviResult] = useState<SuiviResult | null>(null);
  const [searchDone, setSearchDone] = useState(false);

  useEffect(() => {
    setReceipts(getLocalReceipts());
    let active = true;
    fetchActiveOffres()
      .then((res) => {
        if (!active) return;
        setOffers(res.items);
        setFromCache(res.fromCache);
        setLoadingOffers(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadingOffers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasPublishedJobOffer = offers.some((o) => o.type === 'emploi');

  useEffect(() => {
    if (!loadingOffers && !hasPublishedJobOffer && !selectedOffer && type === 'emploi') {
      setType('stage');
    }
  }, [loadingOffers, hasPublishedJobOffer, selectedOffer, type]);

  const openSpontaneousForm = () => {
    setSelectedOffer(null);
    if (!hasPublishedJobOffer && type === 'emploi') {
      setType('stage');
    }
    setSubmittedCode(null);
    setFormError('');
    setSubTab('formulaire');
  };

  const openOfferForm = (offer: OffreEmploi) => {
    setSelectedOffer(offer);
    setType(offer.type);
    setSubmittedCode(null);
    setFormError('');
    setSubTab('formulaire');
  };

  useEffect(() => {
    if (type !== 'emploi') {
      setDiplomaFile(null);
      setCertificatesFile(null);
    }
  }, [type]);

  const handleFileChange = (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'cv' | 'letter' | 'diploma' | 'certificates'
  ) => {
    const file = e.target.files?.[0] || null;
    const setTarget = (val: File | null) => {
      if (kind === 'cv') setCvFile(val);
      else if (kind === 'letter') setLetterFile(val);
      else if (kind === 'diploma') setDiplomaFile(val);
      else setCertificatesFile(val);
    };
    if (!file) {
      setTarget(null);
      return;
    }
    const err = validateDocumentFile(file);
    if (err) {
      setFormError(err);
      e.target.value = '';
      setTarget(null);
      return;
    }
    setFormError('');
    setTarget(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    // Protection anti-robot (champ invisible)
    if (honeypot.trim() !== '') {
      return;
    }

    const waitSec = canSubmitNow(15000);
    if (waitSec > 0) {
      setFormError(
        `Veuillez patienter ${waitSec} seconde${waitSec > 1 ? 's' : ''} avant d’envoyer un autre dossier.`
      );
      return;
    }

    if (lastName.trim().length < FIELD_LIMITS.nameMin) {
      setFormError('Veuillez renseigner votre nom (2 caractères minimum).');
      return;
    }
    if (firstName.trim().length < FIELD_LIMITS.nameMin) {
      setFormError('Veuillez renseigner votre prénom (2 caractères minimum).');
      return;
    }
    if (phone.trim().length < FIELD_LIMITS.phoneMin) {
      setFormError('Veuillez indiquer un numéro de téléphone valide.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('L’adresse e-mail saisie semble invalide.');
      return;
    }
    if (location.trim().length < FIELD_LIMITS.locationMin) {
      setFormError('Veuillez préciser votre localité (ville ou village).');
      return;
    }
    if (type === 'emploi' && !hasPublishedJobOffer && !selectedOffer) {
      setFormError(
        'Le choix « Emploi » est disponible uniquement lorsqu’une offre d’emploi est publiée.'
      );
      return;
    }
    if (message.trim().length < FIELD_LIMITS.messageMin) {
      setFormError(
        'Votre message de motivation doit contenir au moins 10 caractères.'
      );
      return;
    }
    if (!isValidOptionalUrl(fileLink)) {
      setFormError(
        'Le lien vers vos fichiers doit commencer par https:// ou http://'
      );
      return;
    }
    if (!consent) {
      setFormError(
        'Vous devez accepter l’utilisation de vos données pour déposer votre candidature.'
      );
      return;
    }

    const applicationId = generateSafeId('cand');
    const trackingCode = generateTrackingCode();
    const offerTitle = selectedOffer
      ? selectedOffer.title
      : 'Candidature spontanée';
    const createdAtIso = new Date().toISOString();

    setSubmitting(true);
    setUploadStatus('Envoi de votre dossier…');
    try {
      const res = await submitCandidature({
        id: applicationId,
        trackingCode,
        isSpontaneous: !selectedOffer,
        offerId: selectedOffer ? selectedOffer.id : '',
        offerTitle,
        lastName: lastName.trim(),
        firstName: firstName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        location: location.trim(),
        type,
        message: message.trim(),
        cvFileName: cvFile ? cvFile.name : '',
        cvFileSize: cvFile ? cvFile.size : 0,
        cvMimeType: cvFile ? cvFile.type || 'application/octet-stream' : '',
        letterFileName: letterFile ? letterFile.name : '',
        letterFileSize: letterFile ? letterFile.size : 0,
        letterMimeType: letterFile
          ? letterFile.type || 'application/octet-stream'
          : '',
        diplomaFileName: type === 'emploi' && diplomaFile ? diplomaFile.name : '',
        diplomaFileSize: type === 'emploi' && diplomaFile ? diplomaFile.size : 0,
        diplomaMimeType:
          type === 'emploi' && diplomaFile
            ? diplomaFile.type || 'application/octet-stream'
            : '',
        certificatesFileName:
          type === 'emploi' && certificatesFile ? certificatesFile.name : '',
        certificatesFileSize:
          type === 'emploi' && certificatesFile ? certificatesFile.size : 0,
        certificatesMimeType:
          type === 'emploi' && certificatesFile
            ? certificatesFile.type || 'application/octet-stream'
            : '',
        fileLink: fileLink.trim(),
        consentement: true,
        createdAtIso,
      });

      // Enregistrement direct des vrais fichiers PDF/Word dans l'espace administrateur (Firestore)
      if (!res.queued) {
        const filesToUpload: Array<{ slot: CandidatureFileSlot; file: File }> = [];
        if (cvFile) filesToUpload.push({ slot: 'cv', file: cvFile });
        if (letterFile) filesToUpload.push({ slot: 'letter', file: letterFile });
        if (type === 'emploi' && diplomaFile) {
          filesToUpload.push({ slot: 'diploma', file: diplomaFile });
        }
        if (type === 'emploi' && certificatesFile) {
          filesToUpload.push({ slot: 'certificates', file: certificatesFile });
        }

        if (filesToUpload.length > 0) {
          await uploadCandidatureFiles(applicationId, filesToUpload, (label) => {
            setUploadStatus(label);
          });
        }

        // Si le serveur e-mail est configuré ultérieurement, envoie aussi une copie silencieuse
        try {
          const formData = new FormData();
          formData.append('trackingCode', trackingCode);
          formData.append('offerTitle', offerTitle);
          formData.append('type', type);
          formData.append('lastName', lastName.trim());
          formData.append('firstName', firstName.trim());
          formData.append('phone', phone.trim());
          formData.append('email', email.trim());
          formData.append('location', location.trim());
          formData.append('message', message.trim());
          formData.append('fileLink', fileLink.trim());
          formData.append('consentement', 'true');
          formData.append('website', honeypot);
          if (cvFile) formData.append('cv', cvFile);
          if (letterFile) formData.append('letter', letterFile);
          if (type === 'emploi' && diplomaFile) {
            formData.append('diploma', diplomaFile);
          }
          if (type === 'emploi' && certificatesFile) {
            formData.append('certificates', certificatesFile);
          }
          fetch('/api/send-candidature', {
            method: 'POST',
            body: formData,
          }).catch(() => {
            // Optionnel : ne bloque jamais l'enregistrement direct
          });
        } catch {
          // Optionnel
        }
      }

      setUploadStatus('');
      recordSubmissionTimestamp();
      saveLocalReceipt({
        trackingCode,
        offerTitle,
        type,
        createdAtIso,
        synced: !res.queued,
        cvFileName: cvFile?.name || '',
        letterFileName: letterFile?.name || '',
      });
      setReceipts(getLocalReceipts());

      setSubmittedCode(trackingCode);
      setSubmittedQueued(res.queued);
      setLastName('');
      setFirstName('');
      setPhone('');
      setEmail('');
      setLocation('');
      setMessage('');
      setFileLink('');
      setCvFile(null);
      setLetterFile(null);
      setDiplomaFile(null);
      setCertificatesFile(null);
      setConsent(false);
    } catch {
      setFormError(
        'Impossible d’enregistrer votre candidature pour le moment. Vérifiez votre connexion et réessayez.'
      );
    } finally {
      setSubmitting(false);
      setUploadStatus('');
    }
  };

  const handleCopyCode = async () => {
    if (!submittedCode) return;
    try {
      await navigator.clipboard.writeText(submittedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleLookup = async (e: FormEvent, explicitCode?: string) => {
    e.preventDefault();
    const target = (explicitCode ?? searchCode).trim().toUpperCase();
    if (explicitCode) setSearchCode(target);
    setSearchError('');
    setSuiviResult(null);
    setSearchDone(false);
    if (!target) {
      setSearchError('Saisissez votre numéro de suivi (ex. : KR-2026-AB12CD).');
      return;
    }
    setSearching(true);
    try {
      const res = await lookupSuiviByCode(target);
      setSuiviResult(res);
      setSearchDone(true);
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la vérification du dossier.'
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#257a1b]">
          {texts.candEyebrow}
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#141414]">
          {texts.candTitle}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4b524c] leading-relaxed">
          {texts.candIntro}
        </p>
      </div>

      {/* Sous-onglets */}
      <div
        role="tablist"
        aria-label="Sections candidatures"
        className="grid grid-cols-3 gap-1.5 p-1 bg-[#f5f7f5] rounded-xl border border-[#dde2dd]"
      >
        {(
          [
            { id: 'offres', label: 'Offres' },
            { id: 'formulaire', label: 'Postuler' },
            { id: 'suivi', label: 'Suivi' },
          ] as const
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id)}
              className={`min-h-[44px] px-2 rounded-lg text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-[#257a1b] shadow-sm'
                  : 'text-[#4b524c] hover:text-[#141414]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Onglet 1 : Offres publiées */}
      {subTab === 'offres' && (
        <section className="space-y-5">
          {fromCache && (
            <p className="text-xs text-[#4b524c]">
              Affichage des dernières offres enregistrées sur ce téléphone.
            </p>
          )}

          {loadingOffers ? (
            <p className="text-sm text-[#4b524c]">Chargement des offres…</p>
          ) : offers.length === 0 ? (
            <div className="p-6 rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] space-y-4">
              <div className="flex items-start gap-3">
                <Briefcase
                  className="w-5 h-5 text-[#257a1b] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-display text-base font-bold text-[#141414]">
                    Aucune offre publiée pour le moment
                  </h2>
                  <p className="mt-1 text-sm text-[#4b524c] leading-relaxed">
                    L’administrateur publiera les prochaines offres ici. En
                    attendant, vous pouvez déposer gratuitement une candidature
                    spontanée.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openSpontaneousForm}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm transition cursor-pointer"
              >
                Déposer une candidature spontanée
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {offers.map((offer) => (
                <article
                  key={offer.id}
                  className="p-5 sm:p-6 rounded-2xl border border-[#dde2dd] bg-white space-y-3"
                >
                  {offer.imageData && (
                    <button
                      type="button"
                      onClick={() =>
                        setViewerItem({
                          url: offer.imageData || '',
                          title: offer.title,
                          kind: 'image',
                        })
                      }
                      aria-label={`Agrandir l’image : ${offer.title}`}
                      className="block w-full cursor-pointer group"
                    >
                      <img
                        src={offer.imageData}
                        alt={offer.title}
                        className="w-full max-h-72 object-cover rounded-xl border border-[#dde2dd] bg-[#f5f7f5] transition group-hover:opacity-90"
                      />
                    </button>
                  )}
                  <p className="text-xs text-[#4b524c] flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-[#257a1b]">
                      {CANDIDATURE_TYPE_LABELS[offer.type]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      {offer.location}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Date limite : {offer.deadline}
                    </span>
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#141414]">
                    {offer.title}
                  </h2>
                  <p className="text-sm text-[#4b524c] leading-relaxed whitespace-pre-line">
                    {offer.description}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => openOfferForm(offer)}
                      className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm transition cursor-pointer"
                    >
                      Postuler à cette offre
                    </button>
                  </div>
                </article>
              ))}

              <div className="p-5 rounded-2xl border border-dashed border-[#c7cec7] bg-[#f5f7f5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#141414]">
                    Vous souhaitez proposer votre profil librement ?
                  </h3>
                  <p className="text-xs text-[#4b524c] mt-0.5">
                    Les candidatures spontanées sont acceptées toute l’année.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openSpontaneousForm}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#141414] bg-white hover:bg-neutral-50 text-[#141414] font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Candidature spontanée
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Onglet 2 : Formulaire de candidature */}
      {subTab === 'formulaire' && (
        <section>
          {submittedCode ? (
            <div className="p-6 sm:p-8 rounded-2xl border border-[#cfe4cb] bg-[#eef7ec] space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-6 h-6 text-[#257a1b] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-[#141414]">
                    {submittedQueued
                      ? 'Candidature enregistrée sur votre téléphone'
                      : 'Candidature envoyée avec succès'}
                  </h2>
                  <p className="mt-1 text-sm text-[#4b524c] leading-relaxed">
                    {submittedQueued
                      ? 'Vous êtes hors ligne : votre dossier sera transmis automatiquement dès le retour du réseau.'
                      : 'Conservez précieusement votre numéro de suivi pour consulter l’avancement de votre dossier.'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#cfe4cb] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs text-[#4b524c]">Numéro de suivi</p>
                  <p className="font-mono text-xl font-bold text-[#141414] tracking-wide tabular-nums">
                    {submittedCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#141414] bg-white hover:bg-[#f5f7f5] text-[#141414] font-semibold text-sm cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>{copied ? 'Numéro copié' : 'Copier le numéro'}</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearchCode(submittedCode);
                    setSubTab('suivi');
                  }}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm cursor-pointer"
                >
                  Suivre ce dossier
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedCode(null)}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[#141414] bg-white hover:bg-neutral-50 text-[#141414] font-semibold text-sm cursor-pointer"
                >
                  Nouvelle candidature
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-5 sm:p-8 rounded-2xl border border-[#dde2dd] bg-white space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#dde2dd]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#141414]">
                    {selectedOffer
                      ? selectedOffer.title
                      : 'Candidature spontanée'}
                  </h2>
                  <p className="text-xs font-semibold text-[#257a1b] mt-0.5">
                    Dépôt gratuit · Champs marqués * obligatoires
                  </p>
                </div>
                {selectedOffer && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOffer(null);
                      if (!hasPublishedJobOffer && type === 'emploi') {
                        setType('stage');
                      }
                    }}
                    className="text-xs font-semibold text-[#4b524c] hover:text-[#141414] underline self-start cursor-pointer"
                  >
                    Passer en candidature spontanée
                  </button>
                )}
              </div>

              {/* Champ invisible anti-spam */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website-field">Ne pas remplir</label>
                <input
                  id="website-field"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cand-lastName"
                    className="block text-sm font-semibold text-[#141414] mb-1.5"
                  >
                    Nom *
                  </label>
                  <input
                    id="cand-lastName"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ex. : Mahamadou"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cand-firstName"
                    className="block text-sm font-semibold text-[#141414] mb-1.5"
                  >
                    Prénom *
                  </label>
                  <input
                    id="cand-firstName"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ex. : Aminata"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cand-phone"
                    className="block text-sm font-semibold text-[#141414] mb-1.5"
                  >
                    Téléphone *
                  </label>
                  <input
                    id="cand-phone"
                    type="tel"
                    required
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+227 90 00 00 00"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cand-email"
                    className="block text-sm font-semibold text-[#141414] mb-1.5"
                  >
                    E-mail (facultatif)
                  </label>
                  <input
                    id="cand-email"
                    type="email"
                    maxLength={FIELD_LIMITS.emailMax}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="exemple@email.com"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cand-location"
                    className="block text-sm font-semibold text-[#141414] mb-1.5"
                  >
                    Localité *
                  </label>
                  <input
                    id="cand-location"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.locationMax}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ex. : Diffa, Maïné-Soroa, Niamey…"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white"
                  />
                </div>
                <div>
                  <span className="block text-sm font-semibold text-[#141414] mb-1.5">
                    Type de candidature *
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Type de candidature"
                    className="grid grid-cols-3 gap-2"
                  >
                    {(
                      [
                        {
                          id: 'emploi' as CandidatureType,
                          label: 'Emploi',
                          disabled: !hasPublishedJobOffer || (!!selectedOffer && selectedOffer.type !== 'emploi'),
                        },
                        {
                          id: 'stage' as CandidatureType,
                          label: 'Stage',
                          disabled: !!selectedOffer && selectedOffer.type !== 'stage',
                        },
                        {
                          id: 'benevolat' as CandidatureType,
                          label: 'Bénévolat',
                          disabled: !!selectedOffer && selectedOffer.type !== 'benevolat',
                        },
                      ]
                    ).map((opt) => {
                      const active = type === opt.id;
                      return (
                        <label
                          key={opt.id}
                          className={`flex items-center justify-center gap-2 min-h-[46px] px-2 rounded-xl border text-xs sm:text-sm font-semibold transition select-none ${
                            opt.disabled
                              ? 'border-[#dde2dd] bg-[#f5f7f5] text-neutral-400 cursor-not-allowed'
                              : active
                                ? 'border-[#257a1b] bg-[#eef7ec] text-[#1a5c12] cursor-pointer'
                                : 'border-[#c7cec7] bg-white text-[#141414] hover:border-[#257a1b] cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            disabled={opt.disabled}
                            onChange={() => {
                              if (!opt.disabled) setType(opt.id);
                            }}
                            className="w-4 h-4 accent-[#257a1b] shrink-0 disabled:cursor-not-allowed"
                          />
                          <span className="whitespace-nowrap">{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                  {!hasPublishedJobOffer && (
                    <p className="mt-1.5 text-xs text-[#4b524c]">
                      La case <strong>Emploi</strong> sera disponible dès qu’une
                      offre d’emploi sera publiée par l’administrateur.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="cand-message"
                  className="block text-sm font-semibold text-[#141414] mb-1.5"
                >
                  Message / motivations *
                </label>
                <textarea
                  id="cand-message"
                  required
                  rows={4}
                  maxLength={FIELD_LIMITS.messageMax}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Présentez brièvement votre parcours et vos motivations…"
                  className="w-full p-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white resize-y"
                />
                <p className="mt-1 text-xs text-[#4b524c] text-right tabular-nums">
                  {message.length} / {FIELD_LIMITS.messageMax}
                </p>
              </div>

              {/* Sélection pièces jointes selon le type (PDF/Word 5 Mo max) */}
              <div className="p-4 rounded-xl bg-[#f5f7f5] border border-[#dde2dd] space-y-4">
                <div>
                  <p className="text-sm font-semibold text-[#141414]">
                    {type === 'emploi'
                      ? 'CV, lettre de motivation, diplôme et attestations (PDF ou Word, 5 Mo max)'
                      : type === 'stage'
                        ? 'CV et demande de stage (PDF ou Word, 5 Mo max)'
                        : 'CV et demande de bénévolat (PDF ou Word, 5 Mo max)'}
                  </p>
                  <p className="mt-1 text-xs text-[#4b524c] leading-relaxed">
                    Vos fichiers PDF ou Word (5 Mo maximum chacun) sont joints
                    automatiquement lors de l’envoi de votre candidature. Vous
                    pouvez aussi ajouter un lien Google Drive ci-dessous.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center gap-3 p-3 rounded-xl border border-[#c7cec7] bg-white hover:border-[#257a1b] cursor-pointer min-h-[54px]">
                    <Upload
                      className="w-4 h-4 text-[#257a1b] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141414]">
                        CV (.pdf, .doc, .docx)
                      </p>
                      <p className="text-xs text-[#4b524c] truncate">
                        {cvFile
                          ? `${cvFile.name} (${formatFileSize(cvFile.size)})`
                          : 'Choisir un fichier (max 5 Mo)'}
                      </p>
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => handleFileChange(e, 'cv')}
                      className="sr-only"
                    />
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-xl border border-[#c7cec7] bg-white hover:border-[#257a1b] cursor-pointer min-h-[54px]">
                    <FileText
                      className="w-4 h-4 text-[#257a1b] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141414]">
                        {type === 'emploi'
                          ? 'Lettre de motivation'
                          : type === 'stage'
                            ? 'Demande de stage'
                            : 'Demande de bénévolat'}
                      </p>
                      <p className="text-xs text-[#4b524c] truncate">
                        {letterFile
                          ? `${letterFile.name} (${formatFileSize(letterFile.size)})`
                          : 'Choisir un fichier (max 5 Mo)'}
                      </p>
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => handleFileChange(e, 'letter')}
                      className="sr-only"
                    />
                  </label>

                  {type === 'emploi' && (
                    <>
                      <label className="flex items-center gap-3 p-3 rounded-xl border border-[#c7cec7] bg-white hover:border-[#257a1b] cursor-pointer min-h-[54px]">
                        <FileText
                          className="w-4 h-4 text-[#257a1b] shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#141414]">
                            Diplôme
                          </p>
                          <p className="text-xs text-[#4b524c] truncate">
                            {diplomaFile
                              ? `${diplomaFile.name} (${formatFileSize(diplomaFile.size)})`
                              : 'Choisir un fichier (max 5 Mo)'}
                          </p>
                        </div>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          onChange={(e) => handleFileChange(e, 'diploma')}
                          className="sr-only"
                        />
                      </label>

                      <label className="flex items-center gap-3 p-3 rounded-xl border border-[#c7cec7] bg-white hover:border-[#257a1b] cursor-pointer min-h-[54px]">
                        <FileText
                          className="w-4 h-4 text-[#257a1b] shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#141414]">
                            Attestations
                          </p>
                          <p className="text-xs text-[#4b524c] truncate">
                            {certificatesFile
                              ? `${certificatesFile.name} (${formatFileSize(certificatesFile.size)})`
                              : 'Choisir un fichier (max 5 Mo)'}
                          </p>
                        </div>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          onChange={(e) => handleFileChange(e, 'certificates')}
                          className="sr-only"
                        />
                      </label>
                    </>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="cand-fileLink"
                    className="block text-xs font-semibold text-[#141414] mb-1"
                  >
                    Ou lien vers vos documents (facultatif — Google Drive, etc.)
                  </label>
                  <input
                    id="cand-fileLink"
                    type="url"
                    maxLength={FIELD_LIMITS.fileLinkMax}
                    value={fileLink}
                    onChange={(e) => setFileLink(e.target.value)}
                    placeholder="https://…"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] bg-white"
                  />
                </div>
              </div>

              {/* Consentement RGPD / données personnelles */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#dde2dd] bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-[#257a1b] shrink-0 cursor-pointer"
                />
                <span className="text-xs sm:text-sm text-[#141414] leading-relaxed">
                  J’accepte que les informations saisies et mes pièces jointes
                  soient transmises à l’administration de l’ONG Kouri pour
                  traiter ma candidature. Je peux demander leur suppression à
                  tout moment. *
                </span>
              </label>

              {formError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
                >
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-base transition cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? uploadStatus || 'Enregistrement en cours…'
                  : 'Envoyer ma candidature (gratuit)'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* Onglet 3 : Suivi de dossier par numéro */}
      {subTab === 'suivi' && (
        <section className="space-y-6">
          <form
            onSubmit={handleLookup}
            className="p-5 sm:p-6 rounded-2xl border border-[#dde2dd] bg-white space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#141414]">
                Suivre mon dossier
              </h2>
              <p className="mt-1 text-sm text-[#4b524c]">
                Entrez votre numéro personnel reçu après le dépôt. Aucune donnée
                personnelle n’est affichée publiquement.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                placeholder="KR-2026-AB12CD"
                maxLength={16}
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] font-mono text-sm uppercase tracking-wide text-[#141414]"
              />
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#141414] hover:bg-black text-white font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{searching ? 'Recherche…' : 'Vérifier'}</span>
              </button>
            </div>

            {searchError && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {searchError}
              </p>
            )}

            {searchDone && !suiviResult && !searchError && (
              <p className="p-3.5 rounded-xl bg-[#f5f7f5] border border-[#dde2dd] text-sm text-[#4b524c]">
                Aucun dossier trouvé avec ce numéro. Vérifiez l’orthographe ou
                réessayez plus tard si votre envoi était hors ligne.
              </p>
            )}

            {suiviResult && (
              <div className="p-5 rounded-xl bg-[#eef7ec] border border-[#cfe4cb] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-sm font-bold text-[#141414]">
                    {suiviResult.trackingCode}
                  </p>
                  <p className="text-sm font-bold text-[#257a1b]">
                    Statut : {CANDIDATURE_STATUS_LABELS[suiviResult.status]}
                  </p>
                </div>
                <p className="text-sm text-[#141414] font-semibold">
                  {suiviResult.offerTitle}
                </p>
                <p className="text-xs text-[#4b524c] tabular-nums">
                  {CANDIDATURE_TYPE_LABELS[suiviResult.type]} · Déposée le{' '}
                  {suiviResult.createdAtText} · Mise à jour le{' '}
                  {suiviResult.updatedAtText}
                </p>
              </div>
            )}
          </form>

          {receipts.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#141414]">
                Vos dépôts récents sur ce téléphone
              </h3>
              <div className="divide-y divide-[#dde2dd] border border-[#dde2dd] rounded-2xl bg-white">
                {receipts.map((r) => (
                  <div
                    key={r.trackingCode}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-sm font-bold text-[#141414]">
                        {r.trackingCode}
                      </p>
                      <p className="text-xs text-[#4b524c] mt-0.5">
                        {r.offerTitle} · {CANDIDATURE_TYPE_LABELS[r.type]} ·{' '}
                        {formatFrenchDate(r.createdAtIso)}
                        {!r.synced ? ' · En attente de réseau' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleLookup(e, r.trackingCode)}
                      className="min-h-[40px] px-4 py-1.5 rounded-lg border border-[#dde2dd] bg-[#f5f7f5] hover:bg-[#e8ece8] text-xs font-semibold text-[#141414] whitespace-nowrap cursor-pointer"
                    >
                      Voir le statut
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {viewerItem && (
        <MediaViewerModal
          items={[viewerItem]}
          initialIndex={0}
          onClose={() => setViewerItem(null)}
        />
      )}
    </div>
  );
}
