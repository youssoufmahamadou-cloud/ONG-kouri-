export type CallMode = 'audio' | 'video';

export const DEFAULT_JITSI_HOST = 'jitsi.riot.im';
const ALLOWED_CALL_HOSTS = new Set([
  'jitsi.riot.im',
  'meet.element.io',
  'meet.ffmuc.net',
  'meet.jit.si',
]);

export function createCallRoomUrl(conversationId: string): string {
  const safePrefix = (conversationId || 'salon')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 12);
  const randBytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randBytes);
  } else {
    for (let i = 0; i < randBytes.length; i += 1) {
      randBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const token = Array.from(randBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const roomName = `ONG-Kouri-${safePrefix || 'equipe'}-${token}`;
  return `https://${DEFAULT_JITSI_HOST}/${roomName}`;
}

export function isCallRoomUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_CALL_HOSTS.has(host)) return false;
    return parsed.pathname.replace(/\//g, '').length >= 4;
  } catch {
    return false;
  }
}

/**
 * Convertit automatiquement les anciens liens meet.ffmuc.net (qui bloquent
 * l'intégration iframe via X-Frame-Options) vers jitsi.riot.im.
 */
export function normalizeEmbedCallUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (host === 'meet.ffmuc.net' || host === 'meet.jit.si') {
      const room = parsed.pathname.replace(/^\/+/, '');
      if (room) return `https://${DEFAULT_JITSI_HOST}/${room}`;
    }
    return rawUrl.trim();
  } catch {
    return rawUrl.trim();
  }
}

export function buildCallEmbedUrl(
  baseUrl: string,
  displayName: string,
  mode: CallMode
): string {
  const safeBase = normalizeEmbedCallUrl(baseUrl);
  const safeName = (displayName || 'Membre ONG Kouri').trim().slice(0, 60);
  const hashParams = [
    `userInfo.displayName=${encodeURIComponent(JSON.stringify(safeName))}`,
    `config.startWithVideoMuted=${mode === 'audio' ? 'true' : 'false'}`,
    'config.startWithAudioMuted=false',
    'config.prejoinPageEnabled=false',
    'config.disableDeepLinking=true',
    'config.defaultLanguage="fr"',
    'interfaceConfig.SHOW_JITSI_WATERMARK=false',
    'interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false',
  ];
  return `${safeBase}#${hashParams.join('&')}`;
}
