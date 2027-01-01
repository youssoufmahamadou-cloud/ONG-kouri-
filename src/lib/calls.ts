export type CallMode = 'audio' | 'video';

export const DEFAULT_JITSI_HOST = 'meet.ffmuc.net';
const ALLOWED_CALL_HOSTS = new Set(['meet.ffmuc.net', 'meet.jit.si']);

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

export function buildCallEmbedUrl(
  baseUrl: string,
  displayName: string,
  mode: CallMode
): string {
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
  return `${baseUrl.trim()}#${hashParams.join('&')}`;
}
