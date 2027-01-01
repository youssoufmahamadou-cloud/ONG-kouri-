import { ExternalLink, Phone, PhoneOff, Video } from 'lucide-react';
import { useEffect } from 'react';
import { buildCallEmbedUrl, CallMode, normalizeEmbedCallUrl } from '../lib/calls';

interface Props {
  roomUrl: string;
  title: string;
  displayName: string;
  mode: CallMode;
  onClose: () => void;
}

export function CallModal({
  roomUrl,
  title,
  displayName,
  mode,
  onClose,
}: Props) {
  const safeRoomUrl = normalizeEmbedCallUrl(roomUrl);
  const embedUrl = buildCallEmbedUrl(safeRoomUrl, displayName, mode);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${mode === 'audio' ? 'Appel vocal' : 'Appel vidéo'} — ${title}`}
      className="fixed inset-0 z-[75] bg-[#101411] text-white flex flex-col w-screen h-[100dvh] pt-safe pb-safe"
    >
      {/* En-tête de l'appel */}
      <header className="px-3 sm:px-5 py-2.5 bg-[#141915] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#257a1b] flex items-center justify-center shrink-0">
            {mode === 'audio' ? (
              <Phone className="w-4 h-4 text-white" aria-hidden="true" />
            ) : (
              <Video className="w-4 h-4 text-white" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-snug truncate">{title}</p>
            <p className="text-[11px] text-neutral-300 truncate">
              {mode === 'audio' ? 'Appel vocal' : 'Appel vidéo'} — ONG Kouri
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={safeRoomUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Ouvrir dans le navigateur si le micro ou la caméra ne démarre pas"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Navigateur</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 sm:px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
          >
            <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Raccrocher</span>
          </button>
        </div>
      </header>

      {/* Salle d'appel intégrée */}
      <div className="flex-1 min-h-0 bg-black">
        <iframe
          src={embedUrl}
          title={`${mode === 'audio' ? 'Appel vocal' : 'Appel vidéo'} — ${title}`}
          allow="camera; microphone; fullscreen; display-capture; autoplay; speaker-selection; clipboard-write"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    </div>
  );
}
