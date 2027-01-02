import {
  BellOff,
  BellRing,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Video,
  VideoOff,
  Volume1,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ActiveCallDoc, formatCallTimer, getInitials } from '../lib/calls';

export interface RemotePeerMedia {
  uid: string;
  stream: MediaStream;
}

interface CallModalProps {
  call: ActiveCallDoc;
  phase: 'incoming' | 'outgoing' | 'connecting' | 'connected' | 'ending';
  statusLabel: string;
  elapsedSeconds: number;
  micMuted: boolean;
  cameraOff: boolean;
  softVolume: boolean;
  ringMuted: boolean;
  errorMsg: string;
  localStream: MediaStream | null;
  remotePeers: RemotePeerMedia[];
  canSwitchCamera: boolean;
  isReconnecting: boolean;
  audioOnlyFallback: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onHangUp: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
  onSwitchToAudioOnly: () => void;
  onToggleSoftVolume: () => void;
  onToggleRingMuted: () => void;
}

function RemoteAudioElement({
  stream,
  volume,
}: {
  stream: MediaStream;
  volume: number;
}) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.volume = volume;
    void el.play().catch(() => {});
  }, [stream, volume]);
  return <audio ref={ref} autoPlay playsInline className="hidden" />;
}

function RemoteVideoElement({
  stream,
  volume,
  className,
}: {
  stream: MediaStream;
  volume: number;
  className: string;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.volume = volume;
    void el.play().catch(() => {});
  }, [stream, volume]);
  return <video ref={ref} autoPlay playsInline className={className} />;
}

export function CallModal({
  call,
  phase,
  statusLabel,
  elapsedSeconds,
  micMuted,
  cameraOff,
  softVolume,
  ringMuted,
  errorMsg,
  localStream,
  remotePeers,
  canSwitchCamera,
  isReconnecting,
  audioOnlyFallback,
  onAccept,
  onDecline,
  onHangUp,
  onToggleMic,
  onToggleCamera,
  onSwitchCamera,
  onSwitchToAudioOnly,
  onToggleSoftVolume,
  onToggleRingMuted,
}: CallModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const volumeLevel = softVolume ? 0.55 : 0.88;
  const displayName =
    call.kind === 'groupe'
      ? call.conversationTitle || 'Groupe ONG Kouri'
      : phase === 'incoming'
        ? call.callerName
        : call.conversationTitle || call.callerName;
  const initials = getInitials(displayName);
  const isVideo = call.mode === 'video' && !audioOnlyFallback;
  const hasRemoteVideo =
    isVideo &&
    remotePeers.some((p) =>
      p.stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
    );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const el = localVideoRef.current;
    if (!el) return;
    if (localStream && el.srcObject !== localStream) {
      el.srcObject = localStream;
    }
    void el.play().catch(() => {});
  }, [localStream, cameraOff, phase]);

  // Lecture audio propre (uniquement quand pas de balise vidéo active pour ce pair)
  const audioOnlyPeers = isVideo && hasRemoteVideo ? [] : remotePeers;

  const subtitle =
    phase === 'connected'
      ? isReconnecting
        ? `Reconnexion… • ${formatCallTimer(elapsedSeconds)}`
        : formatCallTimer(elapsedSeconds)
      : statusLabel ||
        (phase === 'incoming'
          ? isVideo
            ? 'Appel vidéo entrant…'
            : 'Appel vocal entrant…'
          : 'Appel en cours…');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? 'Appel vidéo' : 'Appel vocal'} — ${displayName}`}
      className="fixed inset-0 z-[90] w-screen h-[100dvh] pt-safe pb-safe text-white flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0f2e16] via-[#13381c] to-[#0a1d0e]"
    >
      {/* Flux audio distants contrôlés (jamais de larsen local) */}
      {audioOnlyPeers.map((peer) => (
        <RemoteAudioElement
          key={peer.uid}
          stream={peer.stream}
          volume={volumeLevel}
        />
      ))}

      {/* Arrière-plan vidéo plein écran */}
      {isVideo && hasRemoteVideo && phase !== 'incoming' && (
        <div className="absolute inset-0 bg-black">
          {remotePeers.length === 1 ? (
            <RemoteVideoElement
              stream={remotePeers[0].stream}
              volume={volumeLevel}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full grid grid-cols-1 sm:grid-cols-2 gap-1 p-1">
              {remotePeers.map((peer) => (
                <RemoteVideoElement
                  key={peer.uid}
                  stream={peer.stream}
                  volume={volumeLevel}
                  className="w-full h-full object-cover rounded-xl bg-black"
                />
              ))}
            </div>
          )}
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />
        </div>
      )}

      {/* En-tête épuré */}
      <header className="relative z-10 px-5 pt-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/70">
            {isVideo ? 'Appel vidéo' : 'Appel vocal'} • ONG Kouri
          </p>
          {(isVideo && hasRemoteVideo && phase !== 'incoming') && (
            <div className="mt-1">
              <h2 className="font-display text-lg font-bold leading-tight truncate drop-shadow">
                {displayName}
              </h2>
              <p className="text-xs text-white/85 tabular-nums drop-shadow">
                {subtitle}
              </p>
            </div>
          )}
        </div>

        {phase === 'incoming' ? (
          <button
            type="button"
            onClick={onToggleRingMuted}
            aria-label={ringMuted ? 'Réactiver la sonnerie' : 'Couper la sonnerie'}
            title={ringMuted ? 'Sonnerie coupée' : 'Couper la sonnerie'}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
          >
            {ringMuted ? (
              <BellOff className="w-4 h-4 text-white" aria-hidden="true" />
            ) : (
              <BellRing className="w-4 h-4 text-white" aria-hidden="true" />
            )}
          </button>
        ) : (
          isVideo &&
          phase !== 'ending' && (
            <button
              type="button"
              onClick={onSwitchToAudioOnly}
              aria-label="Passer en audio seul"
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer shrink-0 backdrop-blur-sm ${
                isReconnecting
                  ? 'bg-amber-400/25 border border-amber-300/45 text-amber-50 hover:bg-amber-400/35'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isReconnecting ? 'Passer en audio seul' : 'Audio seul'}</span>
            </button>
          )
        )}
      </header>

      {/* Aperçu caméra locale discret (mode vidéo) */}
      {isVideo && localStream && !cameraOff && phase !== 'incoming' && (
        <div className="absolute top-20 right-4 z-20 w-24 h-32 sm:w-28 sm:h-40 rounded-2xl overflow-hidden border border-white/25 shadow-lg bg-black">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover scale-x-[-1]"
          />
        </div>
      )}

      {/* Centre : avatar et nom (comme WhatsApp) */}
      {!(isVideo && hasRemoteVideo && phase !== 'incoming') && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
          <div className="relative flex items-center justify-center mb-7">
            {(phase === 'incoming' || phase === 'outgoing' || phase === 'connecting') && (
              <>
                <span className="absolute w-36 h-36 rounded-full bg-white/10 animate-ping" />
                <span className="absolute w-32 h-32 rounded-full bg-white/10" />
              </>
            )}
            <div className="relative w-28 h-28 rounded-full bg-[#257a1b] border-2 border-white/30 flex items-center justify-center shadow-2xl">
              <span className="font-display text-3xl font-bold text-white tracking-wide">
                {initials}
              </span>
            </div>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight max-w-sm truncate">
            {displayName}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-white/80 tabular-nums flex items-center justify-center gap-2">
            {isReconnecting && phase === 'connected' && (
              <span
                className="w-2 h-2 rounded-full bg-amber-300 animate-pulse"
                aria-hidden="true"
              />
            )}
            <span>{subtitle}</span>
          </p>

          {phase === 'incoming' && call.kind === 'groupe' && (
            <p className="mt-1 text-xs text-white/65">
              {call.callerName} vous appelle
            </p>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="mt-4 max-w-xs text-xs text-red-100 bg-red-900/60 border border-red-400/30 rounded-xl px-3.5 py-2"
            >
              {errorMsg}
            </p>
          )}
        </div>
      )}

      {/* Commandes simples en bas */}
      <footer className="relative z-10 px-6 pb-10 pt-4">
        {phase === 'incoming' ? (
          <div className="flex items-center justify-center gap-16 max-w-sm mx-auto">
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onDecline}
                aria-label="Refuser l’appel"
                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 active:scale-95 text-white flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                <PhoneOff className="w-7 h-7" aria-hidden="true" />
              </button>
              <span className="text-xs font-medium text-white/85">Refuser</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onAccept}
                aria-label="Décrocher"
                className="w-16 h-16 rounded-full bg-[#2ca02c] hover:bg-[#238823] active:scale-95 text-white flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                {isVideo ? (
                  <Video className="w-7 h-7" aria-hidden="true" />
                ) : (
                  <Phone className="w-7 h-7" aria-hidden="true" />
                )}
              </button>
              <span className="text-xs font-medium text-white/85">Décrocher</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-4 sm:gap-6 max-w-md mx-auto">
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMic}
                aria-label={micMuted ? 'Réactiver le micro' : 'Couper le micro'}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition cursor-pointer ${
                  micMuted
                    ? 'bg-white text-[#141414]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {micMuted ? (
                  <MicOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Mic className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
              <span className="text-[11px] text-white/80">
                {micMuted ? 'Coupé' : 'Micro'}
              </span>
            </div>

            {isVideo ? (
              <>
                <div className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    aria-label={
                      cameraOff ? 'Activer la caméra' : 'Couper la caméra'
                    }
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition cursor-pointer ${
                      cameraOff
                        ? 'bg-white text-[#141414]'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    {cameraOff ? (
                      <VideoOff className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Video className="w-5 h-5" aria-hidden="true" />
                    )}
                  </button>
                  <span className="text-[11px] text-white/80">Caméra</span>
                </div>

                {canSwitchCamera && (
                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onSwitchCamera}
                      aria-label="Changer de caméra"
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <RefreshCw className="w-5 h-5" aria-hidden="true" />
                    </button>
                    <span className="text-[11px] text-white/80">Tourner</span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleSoftVolume}
                  aria-label={softVolume ? 'Volume doux' : 'Volume normal'}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition cursor-pointer ${
                    softVolume
                      ? 'bg-white text-[#141414]'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {softVolume ? (
                    <Volume1 className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
                <span className="text-[11px] text-white/80">
                  {softVolume ? 'Doux' : 'Volume'}
                </span>
              </div>
            )}

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={onHangUp}
                aria-label="Raccrocher"
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 active:scale-95 text-white flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                <PhoneOff className="w-6 h-6" aria-hidden="true" />
              </button>
              <span className="text-[11px] text-white/80">Raccrocher</span>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
