export type PreviewMediaKind =
  | 'image'
  | 'video-file'
  | 'youtube'
  | 'vimeo'
  | 'gdrive'
  | 'other';

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif)(\?|#|$)/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogg|ogv)(\?|#|$)/i;

function isSafeHttpOrDataUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith('data:image/') || s.startsWith('data:video/')) return true;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeId(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace('/', '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function extractVimeoId(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return null;
    const match = u.pathname.match(/\/(?:video\/)?(\d+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function extractGoogleDriveId(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host !== 'drive.google.com') return null;
    const fileMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) return fileMatch[1];
    const idParam = u.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) return idParam;
    return null;
  } catch {
    return null;
  }
}

export function detectPreviewMediaKind(
  rawUrl: string,
  mimeHint?: string
): PreviewMediaKind {
  const url = (rawUrl || '').trim();
  if (!isSafeHttpOrDataUrl(url)) return 'other';

  if (url.startsWith('data:image/')) return 'image';
  if (url.startsWith('data:video/')) return 'video-file';

  if (mimeHint?.startsWith('image/')) return 'image';
  if (mimeHint?.startsWith('video/')) return 'video-file';

  if (extractYouTubeId(url)) return 'youtube';
  if (extractVimeoId(url)) return 'vimeo';
  if (extractGoogleDriveId(url)) return 'gdrive';
  if (IMAGE_EXT_RE.test(url)) return 'image';
  if (VIDEO_EXT_RE.test(url)) return 'video-file';

  return 'other';
}

export function getEmbedPreviewUrl(
  rawUrl: string,
  kind: PreviewMediaKind
): string | null {
  if (kind === 'youtube') {
    const id = extractYouTubeId(rawUrl);
    return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
  }
  if (kind === 'vimeo') {
    const id = extractVimeoId(rawUrl);
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (kind === 'gdrive') {
    const id = extractGoogleDriveId(rawUrl);
    return id ? `https://drive.google.com/file/d/${id}/preview` : null;
  }
  return null;
}
