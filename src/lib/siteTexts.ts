import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { ONG_INFO } from '../data/ongInfo';
import { db, handleFirestoreError, OperationType } from './firebase';

const CACHE_KEY = 'ong_kouri_site_texts_v1';

export type SiteTextSectionId =
  | 'identite'
  | 'accueil'
  | 'apropos'
  | 'actions'
  | 'candidatures'
  | 'contact'
  | 'pied';

export interface SiteTexts {
  // Identité & coordonnées
  shortName: string;
  fullName: string;
  slogan: string;
  status: string;
  createdAt: string;
  updatedAtLabel: string;
  headquarters: string;
  phoneDisplay: string;
  email: string;
  websiteUrl: string;
  facebookUrl: string;
  addressNote: string;
  // Accueil
  homeEyebrow: string;
  homeBtnDiscover: string;
  homeBtnApply: string;
  homeBtnContact: string;
  homeStat1Label: string;
  homeStat2Label: string;
  homeStat3Label: string;
  homeMissionTitle: string;
  homeActionsLink: string;
  homeCtaBadge: string;
  homeCtaTitle: string;
  homeCtaText: string;
  homeCtaButton: string;
  // À propos
  aboutEyebrow: string;
  aboutVisionTitle: string;
  vision: string;
  aboutMissionTitle: string;
  mission: string;
  aboutObjectivesTitle: string;
  objectivesText: string;
  aboutValuesTitle: string;
  valuesText: string;
  // Actions & 4 Domaines
  actionsEyebrow: string;
  actionsTitle: string;
  actionsDomainsTitle: string;
  domain1Title: string;
  domain1Summary: string;
  domain2Title: string;
  domain2Summary: string;
  domain3Title: string;
  domain3Summary: string;
  domain4Title: string;
  domain4Summary: string;
  // Candidatures
  candEyebrow: string;
  candTitle: string;
  candIntro: string;
  // Contact
  contactEyebrow: string;
  contactTitle: string;
  contactIntro: string;
  contactLinksTitle: string;
  contactFormTitle: string;
  // Pied de page
  footerContactTitle: string;
  footerAccessTitle: string;
  footerWebsiteLabel: string;
  footerFacebookLabel: string;
}

export type SiteTextKey = keyof SiteTexts;

export interface SiteTextFieldMeta {
  key: SiteTextKey;
  section: SiteTextSectionId;
  label: string;
  hint?: string;
  maxLength: number;
  rows?: number;
  isUrl?: boolean;
  allowEmpty?: boolean;
}

export const SITE_TEXT_SECTIONS: Array<{ id: SiteTextSectionId; label: string }> = [
  { id: 'identite', label: 'Identité & Contacts' },
  { id: 'accueil', label: 'Accueil' },
  { id: 'apropos', label: 'À propos' },
  { id: 'actions', label: 'Actions & Domaines' },
  { id: 'candidatures', label: 'Candidatures' },
  { id: 'contact', label: 'Contact' },
  { id: 'pied', label: 'Bas de page' },
];

export const DEFAULT_SITE_TEXTS: SiteTexts = {
  shortName: ONG_INFO.shortName,
  fullName: ONG_INFO.fullName,
  slogan: ONG_INFO.slogan,
  status: ONG_INFO.status,
  createdAt: ONG_INFO.createdAt,
  updatedAtLabel: ONG_INFO.updatedAt,
  headquarters: ONG_INFO.headquarters,
  phoneDisplay: ONG_INFO.phoneDisplay,
  email: ONG_INFO.email,
  websiteUrl: ONG_INFO.websiteUrl,
  facebookUrl: ONG_INFO.facebookUrl,
  addressNote: '',

  homeEyebrow: 'Diffa, Niger · Depuis le 9 avril 2001',
  homeBtnDiscover: 'Découvrir',
  homeBtnApply: 'Postuler',
  homeBtnContact: 'Nous contacter',
  homeStat1Label: 'Création',
  homeStat2Label: 'Réactualisation',
  homeStat3Label: 'Siège',
  homeMissionTitle: 'Notre mission',
  homeActionsLink: 'Voir toutes nos actions',
  homeCtaBadge: 'Dépôt gratuit · Suivi par numéro',
  homeCtaTitle: 'Rejoignez l’engagement de l’ONG Kouri',
  homeCtaText:
    'Consultez les offres disponibles ou déposez une candidature spontanée pour un emploi, un stage ou du bénévolat. Aucun frais n’est demandé.',
  homeCtaButton: 'Déposer une candidature',

  aboutEyebrow: 'À propos de l’organisation',
  aboutVisionTitle: 'Notre vision',
  vision: ONG_INFO.vision,
  aboutMissionTitle: 'Notre mission',
  mission: ONG_INFO.mission,
  aboutObjectivesTitle: 'Nos objectifs',
  objectivesText: ONG_INFO.objectives.join('\n'),
  aboutValuesTitle: 'Nos valeurs',
  valuesText: ONG_INFO.values.map((v) => `${v.title} : ${v.description}`).join('\n'),

  actionsEyebrow: 'Nos actions',
  actionsTitle: 'Domaines, réalisations et actualités',
  actionsDomainsTitle: 'Domaines d’intervention',
  domain1Title: ONG_INFO.domains[0].title,
  domain1Summary: ONG_INFO.domains[0].summary,
  domain2Title: ONG_INFO.domains[1].title,
  domain2Summary: ONG_INFO.domains[1].summary,
  domain3Title: ONG_INFO.domains[2].title,
  domain3Summary: ONG_INFO.domains[2].summary,
  domain4Title: ONG_INFO.domains[3].title,
  domain4Summary: ONG_INFO.domains[3].summary,

  candEyebrow: 'Dépôt gratuit · Emploi, stage, bénévolat',
  candTitle: 'Candidatures',
  candIntro:
    'Aucun frais n’est exigé pour postuler à l’ONG Kouri. Chaque dossier reçoit un numéro de suivi personnel.',

  contactEyebrow: 'Contact',
  contactTitle: 'Nous contacter',
  contactIntro:
    'Joignez directement le siège de l’ONG Kouri à Diffa ou envoyez-nous un message via le formulaire.',
  contactLinksTitle: 'Liens officiels',
  contactFormTitle: 'Envoyer un message',

  footerContactTitle: 'Contact direct',
  footerAccessTitle: 'Accès rapide',
  footerWebsiteLabel: 'Site web officiel',
  footerFacebookLabel: 'Page Facebook',
};

export const SITE_TEXT_FIELDS: SiteTextFieldMeta[] = [
  // Identité & contacts
  { key: 'shortName', section: 'identite', label: 'Nom court (en-tête et pied de page)', maxLength: 60 },
  { key: 'fullName', section: 'identite', label: 'Nom complet officiel', maxLength: 200, rows: 2 },
  { key: 'slogan', section: 'identite', label: 'Slogan principal', maxLength: 160 },
  { key: 'status', section: 'identite', label: 'Statut de l’organisation', maxLength: 180 },
  { key: 'createdAt', section: 'identite', label: 'Date / lieu de création', maxLength: 80 },
  { key: 'updatedAtLabel', section: 'identite', label: 'Réactualisation', maxLength: 80 },
  { key: 'headquarters', section: 'identite', label: 'Siège social', maxLength: 120 },
  { key: 'phoneDisplay', section: 'identite', label: 'Numéro de téléphone affiché', maxLength: 40 },
  { key: 'email', section: 'identite', label: 'Adresse e-mail officielle', maxLength: 120 },
  { key: 'websiteUrl', section: 'identite', label: 'Lien du site web officiel', hint: 'Doit commencer par https://', maxLength: 300, isUrl: true },
  { key: 'facebookUrl', section: 'identite', label: 'Lien de la page Facebook', hint: 'Doit commencer par https://', maxLength: 300, isUrl: true },
  { key: 'addressNote', section: 'identite', label: 'Précision d’adresse (facultatif)', hint: 'Masquée sur la page Contact si laissée vide.', maxLength: 200, allowEmpty: true },

  // Accueil
  { key: 'homeEyebrow', section: 'accueil', label: 'Petite ligne au-dessus du slogan', maxLength: 120 },
  { key: 'homeBtnDiscover', section: 'accueil', label: 'Bouton 1 (vert)', maxLength: 60 },
  { key: 'homeBtnApply', section: 'accueil', label: 'Bouton 2 (noir)', maxLength: 60 },
  { key: 'homeBtnContact', section: 'accueil', label: 'Bouton 3 (blanc)', maxLength: 60 },
  { key: 'homeStat1Label', section: 'accueil', label: 'Libellé repère 1', maxLength: 60 },
  { key: 'homeStat2Label', section: 'accueil', label: 'Libellé repère 2', maxLength: 60 },
  { key: 'homeStat3Label', section: 'accueil', label: 'Libellé repère 3', maxLength: 60 },
  { key: 'homeMissionTitle', section: 'accueil', label: 'Titre de la section Mission', maxLength: 100 },
  { key: 'homeActionsLink', section: 'accueil', label: 'Lien vers les actions', maxLength: 80 },
  { key: 'homeCtaBadge', section: 'accueil', label: 'Petite ligne du bandeau candidatures', maxLength: 120 },
  { key: 'homeCtaTitle', section: 'accueil', label: 'Titre du bandeau candidatures', maxLength: 160 },
  { key: 'homeCtaText', section: 'accueil', label: 'Texte du bandeau candidatures', maxLength: 600, rows: 3 },
  { key: 'homeCtaButton', section: 'accueil', label: 'Bouton du bandeau candidatures', maxLength: 60 },

  // À propos
  { key: 'aboutEyebrow', section: 'apropos', label: 'Petite ligne d’en-tête', maxLength: 100 },
  { key: 'aboutVisionTitle', section: 'apropos', label: 'Titre bloc Vision', maxLength: 80 },
  { key: 'vision', section: 'apropos', label: 'Texte de la vision', maxLength: 800, rows: 3 },
  { key: 'aboutMissionTitle', section: 'apropos', label: 'Titre bloc Mission', maxLength: 80 },
  { key: 'mission', section: 'apropos', label: 'Texte de la mission (utilisé aussi sur l’accueil)', maxLength: 800, rows: 3 },
  { key: 'aboutObjectivesTitle', section: 'apropos', label: 'Titre section Objectifs', maxLength: 80 },
  { key: 'objectivesText', section: 'apropos', label: 'Liste des objectifs', hint: 'Écrivez un objectif par ligne.', maxLength: 2000, rows: 6 },
  { key: 'aboutValuesTitle', section: 'apropos', label: 'Titre section Valeurs', maxLength: 80 },
  { key: 'valuesText', section: 'apropos', label: 'Liste des valeurs', hint: 'Une valeur par ligne au format : Titre : description', maxLength: 2500, rows: 6 },

  // Actions & 4 domaines
  { key: 'actionsEyebrow', section: 'actions', label: 'Petite ligne d’en-tête', maxLength: 80 },
  { key: 'actionsTitle', section: 'actions', label: 'Titre principal', maxLength: 160 },
  { key: 'actionsDomainsTitle', section: 'actions', label: 'Titre de la liste des domaines', maxLength: 100 },
  { key: 'domain1Title', section: 'actions', label: 'Domaine 1 — Titre', maxLength: 100 },
  { key: 'domain1Summary', section: 'actions', label: 'Domaine 1 — Description', maxLength: 400, rows: 2 },
  { key: 'domain2Title', section: 'actions', label: 'Domaine 2 — Titre', maxLength: 100 },
  { key: 'domain2Summary', section: 'actions', label: 'Domaine 2 — Description', maxLength: 400, rows: 2 },
  { key: 'domain3Title', section: 'actions', label: 'Domaine 3 — Titre', maxLength: 100 },
  { key: 'domain3Summary', section: 'actions', label: 'Domaine 3 — Description', maxLength: 400, rows: 2 },
  { key: 'domain4Title', section: 'actions', label: 'Domaine 4 — Titre', maxLength: 100 },
  { key: 'domain4Summary', section: 'actions', label: 'Domaine 4 — Description', maxLength: 400, rows: 2 },

  // Candidatures
  { key: 'candEyebrow', section: 'candidatures', label: 'Petite ligne d’en-tête', maxLength: 120 },
  { key: 'candTitle', section: 'candidatures', label: 'Titre principal', maxLength: 100 },
  { key: 'candIntro', section: 'candidatures', label: 'Texte d’introduction', maxLength: 500, rows: 3 },

  // Contact
  { key: 'contactEyebrow', section: 'contact', label: 'Petite ligne d’en-tête', maxLength: 80 },
  { key: 'contactTitle', section: 'contact', label: 'Titre principal', maxLength: 100 },
  { key: 'contactIntro', section: 'contact', label: 'Texte d’introduction', maxLength: 400, rows: 2 },
  { key: 'contactLinksTitle', section: 'contact', label: 'Titre bloc liens officiels', maxLength: 80 },
  { key: 'contactFormTitle', section: 'contact', label: 'Titre du formulaire', maxLength: 100 },

  // Bas de page
  { key: 'footerContactTitle', section: 'pied', label: 'Titre colonne Contact', maxLength: 80 },
  { key: 'footerAccessTitle', section: 'pied', label: 'Titre colonne Accès rapide', maxLength: 80 },
  { key: 'footerWebsiteLabel', section: 'pied', label: 'Libellé lien site web', maxLength: 80 },
  { key: 'footerFacebookLabel', section: 'pied', label: 'Libellé lien Facebook', maxLength: 80 },
];

export type SiteTextOverrides = Partial<SiteTexts>;

function sanitizeOverrides(raw: Record<string, unknown>): SiteTextOverrides {
  const out: SiteTextOverrides = {};
  for (const field of SITE_TEXT_FIELDS) {
    const val = raw[field.key];
    if (typeof val !== 'string') continue;
    const trimmed = val.trim().slice(0, field.maxLength);
    if (field.isUrl && trimmed.length > 0 && !/^https?:\/\/.+/.test(trimmed)) {
      continue;
    }
    if (trimmed.length > 0 || field.allowEmpty) {
      out[field.key] = trimmed;
    }
  }
  return out;
}

export function resolveSiteTexts(overrides: SiteTextOverrides): SiteTexts {
  const merged: SiteTexts = { ...DEFAULT_SITE_TEXTS };
  for (const field of SITE_TEXT_FIELDS) {
    const val = overrides[field.key];
    if (typeof val === 'string') {
      if (field.allowEmpty) {
        merged[field.key] = val;
      } else if (val.trim().length > 0) {
        merged[field.key] = val;
      }
    }
  }
  return merged;
}

export function parseObjectives(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function parseValues(text: string): Array<{ title: string; description: string }> {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const idx = line.indexOf(':');
      if (idx === -1) return { title: line, description: '' };
      return {
        title: line.slice(0, idx).trim(),
        description: line.slice(idx + 1).trim(),
      };
    })
    .filter((v) => v.title.length > 0);
}

export function buildPhoneHref(phoneDisplay: string): string {
  const cleaned = phoneDisplay.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : ONG_INFO.phoneHref;
}

export function buildEmailHref(email: string): string {
  const trimmed = email.trim();
  return trimmed ? `mailto:${trimmed}` : ONG_INFO.emailHref;
}

export function getCachedSiteTextOverrides(): SiteTextOverrides {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeOverrides(parsed);
  } catch {
    return {};
  }
}

function persistOverridesCache(overrides: SiteTextOverrides) {
  try {
    if (Object.keys(overrides).length > 0) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(overrides));
    } else {
      localStorage.removeItem(CACHE_KEY);
    }
  } catch {
    // Ignorer si le stockage local est plein
  }
}

export async function fetchSiteTextOverrides(): Promise<SiteTextOverrides> {
  if (!navigator.onLine) {
    return getCachedSiteTextOverrides();
  }
  try {
    const snap = await getDoc(doc(db, 'parametres_publics', 'textes_site'));
    if (!snap.exists()) {
      persistOverridesCache({});
      return {};
    }
    const clean = sanitizeOverrides(snap.data());
    persistOverridesCache(clean);
    return clean;
  } catch {
    return getCachedSiteTextOverrides();
  }
}

export async function saveSiteTextOverrides(
  next: SiteTextOverrides
): Promise<SiteTextOverrides> {
  const path = 'parametres_publics/textes_site';
  const clean = sanitizeOverrides(next as Record<string, unknown>);
  // Ne conserver que les valeurs différentes du texte d'origine (ou addressNote non vide)
  const diff: SiteTextOverrides = {};
  for (const field of SITE_TEXT_FIELDS) {
    const val = clean[field.key];
    if (typeof val !== 'string') continue;
    if (val !== DEFAULT_SITE_TEXTS[field.key] && (val.length > 0 || field.allowEmpty)) {
      if (field.allowEmpty && val === '') continue;
      diff[field.key] = val;
    }
  }

  try {
    if (Object.keys(diff).length === 0) {
      await deleteDoc(doc(db, 'parametres_publics', 'textes_site'));
      persistOverridesCache({});
      return {};
    }
    await setDoc(doc(db, 'parametres_publics', 'textes_site'), {
      ...diff,
      updatedAt: serverTimestamp(),
    });
    persistOverridesCache(diff);
    return diff;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetAllSiteTexts(): Promise<void> {
  const path = 'parametres_publics/textes_site';
  try {
    await deleteDoc(doc(db, 'parametres_publics', 'textes_site'));
    persistOverridesCache({});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
