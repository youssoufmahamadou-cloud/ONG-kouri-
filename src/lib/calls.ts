export type CallMode = 'audio' | 'video';

export type CallStatus =
  | 'sonnerie'
  | 'en_cours'
  | 'termine'
  | 'refuse'
  | 'manque';

export interface ActiveCallDoc {
  callSessionId: string;
  conversationId: string;
  conversationTitle: string;
  kind: 'privee' | 'groupe';
  mode: CallMode;
  callerId: string;
  callerName: string;
  participantIds: string[];
  activeParticipantIds: string[];
  status: CallStatus;
  startedAtMs: number;
  updatedAtMs: number;
}

export const LEGACY_CALL_HOSTS = new Set([
  'jitsi.riot.im',
  'meet.element.io',
  'meet.ffmuc.net',
  'meet.jit.si',
]);

/** Détecte les anciennes invitations d'appel Jitsi dans l'historique des messages. */
export function isCallRoomUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!LEGACY_CALL_HOSTS.has(host)) return false;
    return parsed.pathname.replace(/\//g, '').length >= 4;
  } catch {
    return false;
  }
}

export function getInitials(name: string): string {
  const parts = (name || 'OK')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'OK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatCallTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}
