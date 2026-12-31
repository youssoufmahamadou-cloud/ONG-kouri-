export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 Mo

export const ACCEPTED_DOCUMENT_EXTENSIONS = ['.pdf', '.doc', '.docx'];

export const ACCEPTED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export const TRACKING_CODE_REGEX = /^KR-[0-9]{4}-[A-Z0-9]{6}$/;

export const FIELD_LIMITS = {
  nameMin: 2,
  nameMax: 80,
  fullNameMax: 120,
  phoneMin: 6,
  phoneMax: 30,
  emailMax: 120,
  locationMin: 2,
  locationMax: 120,
  subjectMin: 2,
  subjectMax: 140,
  messageMin: 10,
  messageMax: 2000,
  fileLinkMax: 400,
  fileNameMax: 180,
} as const;

export function generateSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${Date.now()}-${random}`;
}

export function generateTrackingCode(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `KR-${year}-${suffix}`;
}

export function validateDocumentFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ACCEPTED_DOCUMENT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasValidMime =
    file.type === '' || ACCEPTED_DOCUMENT_MIME_TYPES.includes(file.type);

  if (!hasValidExt || !hasValidMime) {
    return 'Format non accepté. Choisissez un fichier PDF ou Word (.pdf, .doc, .docx).';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Ce fichier dépasse la taille maximale autorisée de 5 Mo.';
  }
  if (file.size === 0) {
    return 'Le fichier sélectionné est vide.';
  }
  return null;
}

export function isValidOptionalUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  if (value.length > FIELD_LIMITS.fileLinkMax) return false;
  return /^https?:\/\/.+/.test(value);
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '0 Ko';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export function formatFrenchDate(value: Date | string | null | undefined): string {
  if (!value) return 'Date non précisée';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d);
}
