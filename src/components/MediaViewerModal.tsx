import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  detectPreviewMediaKind,
  getEmbedPreviewUrl,
  PreviewMediaKind,
} from '../lib/mediaViewer';

export interface ViewerMediaItem {
  url: string;
  title?: string;
  kind?: PreviewMediaKind;
  downloadName?: string;
}

interface Props {
  items: ViewerMediaItem[];
  initialIndex?: number;
  onClose: () => void;
}

export function MediaViewerModal({
  items,
  initialIndex = 0,
  onClose,
}: Props) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1))
  );
  const [zoomed, setZoomed] = useState(false);

  const current = items[index];
  const hasMultiple = items.length > 1;

  useEffect(() => {
    setZoomed(false);
  }, [index]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (hasMultiple && e.key === 'ArrowRight') {
        setIndex((i) => (i + 1) % items.length);
      }
      if (hasMultiple && e.key === 'ArrowLeft') {
        setIndex((i) => (i - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose, hasMultiple, items.length]);

  if (!current) return null;

  const kind = current.kind || detectPreviewMediaKind(current.url);
  const embedUrl = getEmbedPreviewUrl(current.url, kind);
  const isImage = kind === 'image';
  const isExternalHttp =
    current.url.startsWith('https://') || current.url.startsWith('http://');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.title || 'Visualisation du média'}
      className="fixed inset-0 z-[70] bg-black/92 text-white flex flex-col pt-safe pb-safe"
      onClick={onClose}
    >
      {/* Barre supérieure */}
      <div
        className="flex items-center justify-between gap-2 px-3 sm:px-5 py-3 shrink-0 bg-gradient-to-b from-black/70 to-transparent"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          {current.title && (
            <p className="text-sm font-semibold truncate">{current.title}</p>
          )}
          {hasMultiple && (
            <p className="text-xs text-white/70 tabular-nums">
              {index + 1} / {items.length}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isImage && (
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? 'Réduire le zoom' : 'Agrandir l’image'}
              title={zoomed ? 'Réduire' : 'Zoomer'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              {zoomed ? (
                <ZoomOut className="w-5 h-5" aria-hidden="true" />
              ) : (
                <ZoomIn className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          )}

          {(isImage || kind === 'video-file') && (
            <a
              href={current.url}
              download={current.downloadName || (isImage ? 'image-ong-kouri' : 'video-ong-kouri')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Télécharger"
              title="Télécharger"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white"
            >
              <Download className="w-5 h-5" aria-hidden="true" />
            </a>
          )}

          {isExternalHttp && (
            <a
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ouvrir dans un nouvel onglet"
              title="Ouvrir dans un nouvel onglet"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            title="Fermer"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Zone de visualisation */}
      <div className="flex-1 min-h-0 flex items-center justify-center relative px-3 sm:px-14 pb-4 overflow-auto">
        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((i) => (i - 1 + items.length) % items.length);
            }}
            aria-label="Élément précédent"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" aria-hidden="true" />
          </button>
        )}

        <div
          className="flex items-center justify-center w-full h-full"
          onClick={(e) => e.stopPropagation()}
        >
          {isImage && (
            <img
              src={current.url}
              alt={current.title || 'Image'}
              referrerPolicy="no-referrer"
              onClick={() => setZoomed((z) => !z)}
              className={`rounded-lg transition-transform duration-200 select-none ${
                zoomed
                  ? 'max-w-none max-h-none w-auto h-auto scale-100 cursor-zoom-out'
                  : 'max-w-full max-h-[82vh] object-contain cursor-zoom-in'
              }`}
            />
          )}

          {kind === 'video-file' && (
            <video
              key={current.url}
              src={current.url}
              controls
              autoPlay
              playsInline
              className="max-w-full max-h-[82vh] w-full sm:w-auto rounded-xl bg-black"
            />
          )}

          {embedUrl && (
            <div className="w-full max-w-4xl aspect-video rounded-xl overflow-hidden bg-black">
              <iframe
                key={embedUrl}
                src={embedUrl}
                title={current.title || 'Lecture vidéo'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          )}

          {!isImage && kind !== 'video-file' && !embedUrl && (
            <div className="max-w-sm text-center space-y-3 p-6 rounded-2xl bg-white/10">
              <p className="text-sm text-white/90">
                Ce contenu ne peut pas être affiché directement dans le lecteur.
              </p>
              {isExternalHttp && (
                <a
                  href={current.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold"
                >
                  <span>Ouvrir dans un nouvel onglet</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>

        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((i) => (i + 1) % items.length);
            }}
            aria-label="Élément suivant"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
