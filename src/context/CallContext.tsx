import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { CallModal, RemotePeerMedia } from '../components/CallModal';
import {
  answerCallSession,
  CallSignalDoc,
  declineCallSession,
  endCallSession,
  sendCallSignal,
  startCallSession,
  subscribeCallDoc,
  subscribeCallSignals,
  subscribeMyCalls,
} from '../lib/callService';
import { ActiveCallDoc, CallMode } from '../lib/calls';
import { showDeviceNotification } from '../lib/notifications';
import { ringtone } from '../lib/ringtone';
import { sendChatMessage } from '../lib/teamService';
import { useAuth } from './AuthContext';

type CallPhase = 'idle' | 'incoming' | 'outgoing' | 'connecting' | 'connected' | 'ending';

interface StartCallInput {
  conversationId: string;
  conversationTitle: string;
  kind: 'privee' | 'groupe';
  mode: CallMode;
  participantIds: string[];
}

interface CallContextValue {
  hasActiveCall: boolean;
  startCall: (input: StartCallInput) => Promise<{ ok: boolean; error?: string }>;
}

const CallContext = createContext<CallContextValue>({
  hasActiveCall: false,
  startCall: async () => ({ ok: false }),
});

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

let cachedIceServers: RTCIceServer[] | null = null;
let cachedIceExpiresAt = 0;

async function fetchIceServers(): Promise<RTCIceServer[]> {
  if (cachedIceServers && Date.now() < cachedIceExpiresAt) {
    return cachedIceServers;
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch('/api/turn-credentials', {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return DEFAULT_ICE_SERVERS;
    const data = (await res.json()) as { iceServers?: unknown };
    if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
      cachedIceServers = data.iceServers as RTCIceServer[];
      cachedIceExpiresAt = Date.now() + 10 * 60 * 1000;
      return cachedIceServers;
    }
  } catch {
    // Repli automatique sur STUN si hors ligne ou relais non configuré
  }
  return DEFAULT_ICE_SERVERS;
}

const RING_TIMEOUT_MS = 45000;
const FRESH_INCOMING_MS = 65000;
const MAX_ICE_RESTARTS = 3;
const ICE_RESTART_DELAY_MS = 1600;
const AUDIO_MAX_BITRATE = 24_000;
const VIDEO_MAX_BITRATE = 350_000;
const VIDEO_MAX_FRAMERATE = 20;

function tuneSdpForLowBandwidth(sdp?: string): string {
  if (!sdp) return '';
  const eol = sdp.includes('\r\n') ? '\r\n' : '\n';
  const lines = sdp.split(/\r?\n/);
  let opusPayload: string | null = null;
  let opusRtpmapIdx = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (m) {
      opusPayload = m[1];
      opusRtpmapIdx = i;
      break;
    }
  }
  if (!opusPayload) return sdp;

  const targetParams: Record<string, string> = {
    useinbandfec: '1',
    usedtx: '1',
    maxaveragebitrate: String(AUDIO_MAX_BITRATE),
    stereo: '0',
    cbr: '0',
  };

  const fmtpPrefix = `a=fmtp:${opusPayload} `;
  const fmtpIdx = lines.findIndex((line) => line.startsWith(fmtpPrefix));
  if (fmtpIdx !== -1) {
    const rawParams = lines[fmtpIdx].slice(fmtpPrefix.length).trim();
    const map = new Map<string, string>();
    rawParams.split(';').forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        map.set(trimmed.slice(0, eq).trim().toLowerCase(), trimmed.slice(eq + 1).trim());
      } else {
        map.set(trimmed.toLowerCase(), '');
      }
    });
    Object.entries(targetParams).forEach(([k, v]) => map.set(k, v));
    const merged = Array.from(map.entries())
      .map(([k, v]) => (v === '' ? k : `${k}=${v}`))
      .join(';');
    lines[fmtpIdx] = `${fmtpPrefix}${merged}`;
  } else if (opusRtpmapIdx !== -1) {
    const merged = Object.entries(targetParams)
      .map(([k, v]) => `${k}=${v}`)
      .join(';');
    lines.splice(opusRtpmapIdx + 1, 0, `${fmtpPrefix}${merged}`);
  }

  return lines.join(eol);
}

async function setLocalDescriptionWithTuning(
  pc: RTCPeerConnection,
  desc: RTCSessionDescriptionInit
): Promise<RTCSessionDescriptionInit> {
  const tunedSdp = tuneSdpForLowBandwidth(desc.sdp);
  if (tunedSdp && tunedSdp !== desc.sdp) {
    try {
      const tunedDesc: RTCSessionDescriptionInit = { type: desc.type, sdp: tunedSdp };
      await pc.setLocalDescription(tunedDesc);
      return tunedDesc;
    } catch {
      // Repli automatique vers le SDP standard si le navigateur refuse un paramètre
    }
  }
  await pc.setLocalDescription(desc);
  return desc;
}

function applySenderBitrateLimits(pc: RTCPeerConnection) {
  pc.getSenders().forEach((sender) => {
    const kind = sender.track?.kind;
    if (kind !== 'audio' && kind !== 'video') return;
    try {
      const params = sender.getParameters();
      const encodings =
        params.encodings && params.encodings.length > 0 ? params.encodings : [{}];
      if (kind === 'audio') {
        encodings[0].maxBitrate = AUDIO_MAX_BITRATE;
      } else {
        encodings[0].maxBitrate = VIDEO_MAX_BITRATE;
        encodings[0].maxFramerate = VIDEO_MAX_FRAMERATE;
      }
      params.encodings = encodings;
      void sender.setParameters(params).catch(() => {});
    } catch {
      // Navigateur ne supportant pas setParameters
    }
  });
}

function applyTrackContentHints(stream: MediaStream) {
  stream.getAudioTracks().forEach((track) => {
    try {
      track.contentHint = 'speech';
    } catch {
      // Ignorer
    }
  });
  stream.getVideoTracks().forEach((track) => {
    try {
      track.contentHint = 'motion';
    } catch {
      // Ignorer
    }
  });
}

async function acquireCleanStream(
  mode: CallMode,
  facingMode: 'user' | 'environment' = 'user'
): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
      sampleRate: 16000,
    },
    video:
      mode === 'video'
        ? {
            facingMode,
            width: { ideal: 480, max: 640 },
            height: { ideal: 360, max: 480 },
            frameRate: { ideal: 18, max: 24 },
          }
        : false,
  });
  applyTrackContentHints(stream);
  return stream;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const { user, profile, isValidated } = useAuth();
  const myUid = user?.uid || '';
  const myName = profile?.displayName || user?.displayName || 'Membre';

  const [activeCall, setActiveCall] = useState<ActiveCallDoc | null>(null);
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [statusLabel, setStatusLabel] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [softVolume, setSoftVolume] = useState(true);
  const [ringMuted, setRingMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerMedia[]>([]);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [audioOnlyFallback, setAudioOnlyFallback] = useState(false);

  const activeCallRef = useRef<ActiveCallDoc | null>(null);
  const phaseRef = useRef<CallPhase>('idle');
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const iceRetryCountRef = useRef<Map<string, number>>(new Map());
  const reconnectTimersRef = useRef<Map<string, number>>(new Map());
  const audioOnlyFallbackRef = useRef(false);
  const handledSessionsRef = useRef<Set<string>>(new Set());
  const ringTimeoutRef = useRef<number | null>(null);
  const endCloseTimerRef = useRef<number | null>(null);
  const callTimerRef = useRef<number | null>(null);
  const docUnsubRef = useRef<(() => void) | null>(null);
  const sigUnsubRef = useRef<(() => void) | null>(null);
  const rtcIceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const stopCallTimers = useCallback(() => {
    if (ringTimeoutRef.current !== null) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    if (callTimerRef.current !== null) {
      window.clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
  }, []);

  const cleanupMediaAndPeers = useCallback(() => {
    ringtone.stop();
    stopCallTimers();

    if (docUnsubRef.current) {
      docUnsubRef.current();
      docUnsubRef.current = null;
    }
    if (sigUnsubRef.current) {
      sigUnsubRef.current();
      sigUnsubRef.current = null;
    }

    reconnectTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    reconnectTimersRef.current.clear();
    iceRetryCountRef.current.clear();

    peersRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // Ignorer
      }
    });
    peersRef.current.clear();
    remoteStreamsRef.current.clear();
    pendingIceRef.current.clear();
    setRemotePeers([]);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    audioOnlyFallbackRef.current = false;
    setLocalStream(null);
    setMicMuted(false);
    setCameraOff(false);
    setRingMuted(false);
    setIsReconnecting(false);
    setAudioOnlyFallback(false);
    setElapsedSeconds(0);
    setErrorMsg('');
  }, [stopCallTimers]);

  const resetCallSoon = useCallback(
    (label: string, delayMs = 1500) => {
      cleanupMediaAndPeers();
      phaseRef.current = 'ending';
      setPhase('ending');
      setStatusLabel(label);
      if (endCloseTimerRef.current !== null) {
        window.clearTimeout(endCloseTimerRef.current);
      }
      endCloseTimerRef.current = window.setTimeout(() => {
        setActiveCall(null);
        phaseRef.current = 'idle';
        setPhase('idle');
        setStatusLabel('');
      }, delayMs);
    },
    [cleanupMediaAndPeers]
  );

  useEffect(() => {
    return () => {
      if (endCloseTimerRef.current !== null) {
        window.clearTimeout(endCloseTimerRef.current);
      }
      cleanupMediaAndPeers();
    };
  }, [cleanupMediaAndPeers]);

  // Minuteur d'appel actif
  useEffect(() => {
    if (phase !== 'connected') {
      if (callTimerRef.current !== null) {
        window.clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
      return;
    }
    ringtone.stop();
    if (ringTimeoutRef.current !== null) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    setElapsedSeconds(0);
    callTimerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => {
      if (callTimerRef.current !== null) {
        window.clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
    };
  }, [phase]);

  const syncRemotePeersState = useCallback(() => {
    const arr: RemotePeerMedia[] = [];
    remoteStreamsRef.current.forEach((stream, uid) => {
      arr.push({ uid, stream });
    });
    setRemotePeers(arr);
  }, []);

  const clearPeerReconnect = useCallback((remoteUid: string) => {
    const existingTimer = reconnectTimersRef.current.get(remoteUid);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      reconnectTimersRef.current.delete(remoteUid);
    }
    iceRetryCountRef.current.delete(remoteUid);
    let anyReconnecting = false;
    peersRef.current.forEach((peerPc) => {
      if (
        peerPc.connectionState === 'disconnected' ||
        peerPc.connectionState === 'failed'
      ) {
        anyReconnecting = true;
      }
    });
    if (!anyReconnecting && reconnectTimersRef.current.size === 0) {
      setIsReconnecting(false);
    }
  }, []);

  const scheduleIceRestart = useCallback(
    (
      call: ActiveCallDoc,
      remoteUid: string,
      pc: RTCPeerConnection,
      immediate = false
    ) => {
      if (phaseRef.current === 'idle' || phaseRef.current === 'ending') return;
      if (pc.connectionState === 'closed' || pc.connectionState === 'connected') {
        return;
      }

      setIsReconnecting(true);
      setStatusLabel('Reconnexion…');

      const prevTimer = reconnectTimersRef.current.get(remoteUid);
      if (prevTimer !== undefined) {
        window.clearTimeout(prevTimer);
      }

      const delayMs = immediate
        ? 200
        : pc.connectionState === 'failed'
          ? 450
          : ICE_RESTART_DELAY_MS;

      const timerId = window.setTimeout(async () => {
        reconnectTimersRef.current.delete(remoteUid);
        if (phaseRef.current === 'idle' || phaseRef.current === 'ending') return;
        if (peersRef.current.get(remoteUid) !== pc) return;
        if (pc.connectionState === 'connected' || pc.connectionState === 'closed') {
          clearPeerReconnect(remoteUid);
          return;
        }

        const attempts = iceRetryCountRef.current.get(remoteUid) || 0;
        if (attempts >= MAX_ICE_RESTARTS) {
          if (call.kind === 'privee' && phaseRef.current === 'connected') {
            resetCallSoon('Connexion perdue', 1600);
          } else {
            setIsReconnecting(false);
            setStatusLabel('');
          }
          return;
        }

        iceRetryCountRef.current.set(remoteUid, attempts + 1);
        try {
          if (typeof pc.restartIce === 'function') {
            pc.restartIce();
          }
          if (myUid > remoteUid && pc.signalingState === 'stable') {
            const rawOffer = await pc.createOffer({
              iceRestart: true,
              offerToReceiveAudio: true,
              offerToReceiveVideo:
                call.mode === 'video' && !audioOnlyFallbackRef.current,
            });
            const localOffer = await setLocalDescriptionWithTuning(pc, rawOffer);
            applySenderBitrateLimits(pc);
            await sendCallSignal({
              conversationId: call.conversationId,
              callSessionId: call.callSessionId,
              fromUid: myUid,
              toUid: remoteUid,
              signalType: 'offer',
              payload: localOffer,
            });
          }
        } catch {
          // Nouvelle tentative gérée au prochain changement d'état ou retour réseau
        }
      }, delayMs);

      reconnectTimersRef.current.set(remoteUid, timerId);
    },
    [clearPeerReconnect, myUid, resetCallSoon]
  );

  const ensurePeerConnection = useCallback(
    (call: ActiveCallDoc, remoteUid: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remoteUid);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: rtcIceServersRef.current,
      });
      peersRef.current.set(remoteUid, pc);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
        applySenderBitrateLimits(pc);
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          void sendCallSignal({
            conversationId: call.conversationId,
            callSessionId: call.callSessionId,
            fromUid: myUid,
            toUid: remoteUid,
            signalType: 'ice',
            payload: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const stream =
          ev.streams && ev.streams[0]
            ? ev.streams[0]
            : (() => {
                const current =
                  remoteStreamsRef.current.get(remoteUid) || new MediaStream();
                current.addTrack(ev.track);
                return current;
              })();
        remoteStreamsRef.current.set(remoteUid, stream);
        syncRemotePeersState();
        if (phaseRef.current !== 'connected' && phaseRef.current !== 'ending') {
          phaseRef.current = 'connected';
          setPhase('connected');
          setStatusLabel('');
        }
      };

      pc.onconnectionstatechange = () => {
        const latestCall = activeCallRef.current || call;
        if (pc.connectionState === 'connected') {
          clearPeerReconnect(remoteUid);
          phaseRef.current = 'connected';
          setPhase('connected');
          setStatusLabel('');
        } else if (
          pc.connectionState === 'disconnected' ||
          pc.connectionState === 'failed'
        ) {
          scheduleIceRestart(latestCall, remoteUid, pc);
        } else if (pc.connectionState === 'closed') {
          clearPeerReconnect(remoteUid);
          if (latestCall.kind === 'privee' && phaseRef.current === 'connected') {
            resetCallSoon('Appel terminé', 1200);
          }
        }
      };

      return pc;
    },
    [clearPeerReconnect, myUid, resetCallSoon, scheduleIceRestart, syncRemotePeersState]
  );

  // Relance immédiate si la connexion Internet du téléphone revient
  useEffect(() => {
    if (phase !== 'connected' && phase !== 'connecting') return;
    const handleOnline = () => {
      const call = activeCallRef.current;
      if (!call) return;
      peersRef.current.forEach((pc, remoteUid) => {
        if (pc.connectionState !== 'connected' && pc.connectionState !== 'closed') {
          scheduleIceRestart(call, remoteUid, pc, true);
        }
      });
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, [phase, scheduleIceRestart]);

  const flushPendingIce = useCallback(
    async (remoteUid: string, pc: RTCPeerConnection) => {
      const queued = pendingIceRef.current.get(remoteUid) || [];
      pendingIceRef.current.delete(remoteUid);
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // Ignorer candidat obsolète
        }
      }
    },
    []
  );

  const handleIncomingSignal = useCallback(
    async (call: ActiveCallDoc, signal: CallSignalDoc) => {
      const pc = ensurePeerConnection(call, signal.fromUid);
      let parsed: unknown;
      try {
        parsed = JSON.parse(signal.payload);
      } catch {
        return;
      }

      if (signal.signalType === 'offer') {
        try {
          if (pc.signalingState === 'have-local-offer') {
            if (myUid > signal.fromUid) {
              return;
            }
            await pc.setLocalDescription({ type: 'rollback' });
          }
          await pc.setRemoteDescription(
            new RTCSessionDescription(parsed as RTCSessionDescriptionInit)
          );
          await flushPendingIce(signal.fromUid, pc);
          const rawAnswer = await pc.createAnswer();
          const localAnswer = await setLocalDescriptionWithTuning(pc, rawAnswer);
          applySenderBitrateLimits(pc);
          await sendCallSignal({
            conversationId: call.conversationId,
            callSessionId: call.callSessionId,
            fromUid: myUid,
            toUid: signal.fromUid,
            signalType: 'answer',
            payload: localAnswer,
          });
        } catch {
          setErrorMsg('Connexion audio instable. Réessayez.');
        }
      } else if (signal.signalType === 'answer') {
        try {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(
              new RTCSessionDescription(parsed as RTCSessionDescriptionInit)
            );
            applySenderBitrateLimits(pc);
            await flushPendingIce(signal.fromUid, pc);
          }
        } catch {
          // Ignorer si déjà appliqué
        }
      } else if (signal.signalType === 'ice') {
        const cand = parsed as RTCIceCandidateInit;
        if (pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // Ignorer
          }
        } else {
          const list = pendingIceRef.current.get(signal.fromUid) || [];
          list.push(cand);
          pendingIceRef.current.set(signal.fromUid, list);
        }
      }
    },
    [ensurePeerConnection, flushPendingIce, myUid]
  );

  const initiateOffersForPeers = useCallback(
    async (call: ActiveCallDoc) => {
      const others = call.activeParticipantIds.filter((id) => id !== myUid);
      for (const remoteUid of others) {
        if (peersRef.current.has(remoteUid)) continue;
        // Règle déterministe pour éviter deux offres simultanées
        const shouldOffer = myUid > remoteUid;
        const pc = ensurePeerConnection(call, remoteUid);
        if (!shouldOffer) continue;
        try {
          const rawOffer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo:
              call.mode === 'video' && !audioOnlyFallbackRef.current,
          });
          const localOffer = await setLocalDescriptionWithTuning(pc, rawOffer);
          applySenderBitrateLimits(pc);
          await sendCallSignal({
            conversationId: call.conversationId,
            callSessionId: call.callSessionId,
            fromUid: myUid,
            toUid: remoteUid,
            signalType: 'offer',
            payload: localOffer,
          });
        } catch {
          setErrorMsg('Impossible d’établir la connexion avec le contact.');
        }
      }
    },
    [ensurePeerConnection, myUid]
  );

  const attachSessionListeners = useCallback(
    (call: ActiveCallDoc) => {
      if (docUnsubRef.current) docUnsubRef.current();
      if (sigUnsubRef.current) sigUnsubRef.current();

      sigUnsubRef.current = subscribeCallSignals(
        call.conversationId,
        call.callSessionId,
        myUid,
        (sig) => {
          void handleIncomingSignal(activeCallRef.current || call, sig);
        }
      );

      docUnsubRef.current = subscribeCallDoc(call.conversationId, (latest) => {
        if (!latest || latest.callSessionId !== call.callSessionId) {
          resetCallSoon('Appel terminé', 1000);
          return;
        }
        setActiveCall(latest);

        if (latest.status === 'refuse') {
          resetCallSoon('Appel refusé', 1600);
          return;
        }
        if (latest.status === 'manque') {
          resetCallSoon('Sans réponse', 1600);
          return;
        }
        if (latest.status === 'termine') {
          resetCallSoon('Appel terminé', 1200);
          return;
        }
        if (latest.status === 'en_cours') {
          if (phaseRef.current === 'outgoing') {
            ringtone.stop();
            phaseRef.current = 'connecting';
            setPhase('connecting');
            setStatusLabel('Connexion…');
          }
          if (phaseRef.current === 'connecting' || phaseRef.current === 'connected') {
            void initiateOffersForPeers(latest);
          }
        }
      });
    },
    [handleIncomingSignal, initiateOffersForPeers, myUid, resetCallSoon]
  );

  // Écoute globale des appels entrants pour l'utilisateur connecté
  useEffect(() => {
    if (!myUid || !isValidated) return;
    const unsub = subscribeMyCalls(myUid, (calls) => {
      const incoming = calls.find((c) => {
        if (c.status !== 'sonnerie') return false;
        if (c.callerId === myUid) return false;
        if (handledSessionsRef.current.has(c.callSessionId)) return false;
        const ageMs = Date.now() - c.startedAtMs;
        return c.startedAtMs === 0 || ageMs < FRESH_INCOMING_MS;
      });

      if (incoming && phaseRef.current === 'idle') {
        activeCallRef.current = incoming;
        phaseRef.current = 'incoming';
        setActiveCall(incoming);
        setPhase('incoming');
        setStatusLabel(
          incoming.mode === 'video'
            ? 'Appel vidéo entrant…'
            : 'Appel vocal entrant…'
        );
        ringtone.startIncoming();
        void showDeviceNotification({
          title:
            incoming.mode === 'video'
              ? 'Appel vidéo entrant — ONG Kouri'
              : 'Appel vocal entrant — ONG Kouri',
          body: `${incoming.callerName} vous appelle`,
          tag: `call-${incoming.callSessionId}`,
        });

        // Fermer automatiquement si l'appelant raccroche avant que je réponde
        if (docUnsubRef.current) docUnsubRef.current();
        docUnsubRef.current = subscribeCallDoc(
          incoming.conversationId,
          (latest) => {
            if (
              !latest ||
              latest.callSessionId !== incoming.callSessionId ||
              latest.status !== 'sonnerie'
            ) {
              if (phaseRef.current === 'incoming') {
                handledSessionsRef.current.add(incoming.callSessionId);
                resetCallSoon('Appel terminé', 900);
              }
            }
          }
        );
      }
    });
    return unsub;
  }, [isValidated, myUid, resetCallSoon]);

  const startCall = useCallback(
    async (
      input: StartCallInput
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!myUid) {
        return { ok: false, error: 'Connectez-vous pour passer un appel.' };
      }
      if (phaseRef.current !== 'idle') {
        return { ok: false, error: 'Un appel est déjà en cours.' };
      }
      setErrorMsg('');

      if (!navigator.mediaDevices?.getUserMedia) {
        return {
          ok: false,
          error: 'Le micro n’est pas disponible sur ce navigateur.',
        };
      }

      try {
        const [stream, iceServers] = await Promise.all([
          acquireCleanStream(input.mode, 'user'),
          fetchIceServers(),
        ]);
        rtcIceServersRef.current = iceServers;
        localStreamRef.current = stream;
        setLocalStream(stream);
        setFacingMode('user');
      } catch {
        return {
          ok: false,
          error:
            input.mode === 'video'
              ? 'Autorisez l’accès au micro et à la caméra pour passer un appel vidéo.'
              : 'Autorisez l’accès au micro pour passer un appel vocal.',
        };
      }

      try {
        const call = await startCallSession({
          conversationId: input.conversationId,
          conversationTitle: input.conversationTitle,
          kind: input.kind,
          mode: input.mode,
          callerId: myUid,
          callerName: myName,
          participantIds: input.participantIds,
        });
        handledSessionsRef.current.add(call.callSessionId);
        activeCallRef.current = call;
        phaseRef.current = 'outgoing';
        setActiveCall(call);
        setPhase('outgoing');
        setStatusLabel('Appel en cours…');
        ringtone.startOutgoing();
        attachSessionListeners(call);

        // Journal discret dans le fil (sans lien réunion Jitsi)
        void sendChatMessage({
          conversationId: input.conversationId,
          senderId: myUid,
          senderName: myName,
          msgType: 'texte',
          text:
            input.mode === 'video' ? 'Appel vidéo' : 'Appel vocal',
        }).catch(() => {});

        ringTimeoutRef.current = window.setTimeout(() => {
          if (
            phaseRef.current === 'outgoing' &&
            activeCallRef.current?.callSessionId === call.callSessionId
          ) {
            void endCallSession(activeCallRef.current, myUid, 'manque');
            resetCallSoon('Sans réponse', 1500);
          }
        }, RING_TIMEOUT_MS);
        return { ok: true };
      } catch {
        resetCallSoon('Impossible de lancer l’appel', 1800);
        return { ok: false, error: 'Impossible de lancer l’appel.' };
      }
    },
    [attachSessionListeners, myName, myUid, resetCallSoon]
  );

  const handleAccept = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call || !myUid) return;
    ringtone.stop();
    handledSessionsRef.current.add(call.callSessionId);
    setErrorMsg('');

    try {
      const [stream, iceServers] = await Promise.all([
        acquireCleanStream(call.mode, 'user'),
        fetchIceServers(),
      ]);
      rtcIceServersRef.current = iceServers;
      localStreamRef.current = stream;
      setLocalStream(stream);
      setFacingMode('user');
    } catch {
      setErrorMsg(
        'Autorisez le micro (et la caméra en vidéo) pour décrocher.'
      );
      return;
    }

    phaseRef.current = 'connecting';
    setPhase('connecting');
    setStatusLabel('Connexion…');
    attachSessionListeners(call);

    try {
      await answerCallSession(call.conversationId, myUid);
      const updatedCall: ActiveCallDoc = {
        ...call,
        status: 'en_cours',
        activeParticipantIds: Array.from(
          new Set([...call.activeParticipantIds, myUid])
        ),
      };
      activeCallRef.current = updatedCall;
      setActiveCall(updatedCall);
      await initiateOffersForPeers(updatedCall);
    } catch {
      resetCallSoon('Impossible de rejoindre l’appel', 1500);
    }
  }, [attachSessionListeners, initiateOffersForPeers, myUid, resetCallSoon]);

  const handleDecline = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call || !myUid) return;
    handledSessionsRef.current.add(call.callSessionId);
    ringtone.stop();
    try {
      await declineCallSession(call, myUid);
    } catch {
      // Ignorer
    }
    resetCallSoon('Appel refusé', 500);
  }, [myUid, resetCallSoon]);

  const handleHangUp = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call || !myUid) {
      resetCallSoon('Appel terminé', 500);
      return;
    }
    const reason = phaseRef.current === 'outgoing' ? 'manque' : 'termine';
    try {
      await endCallSession(call, myUid, reason);
    } catch {
      // Ignorer
    }
    resetCallSoon('Appel terminé', 900);
  }, [myUid, resetCallSoon]);

  const handleToggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  }, [micMuted]);

  const handleToggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !cameraOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setCameraOff(nextOff);
  }, [cameraOff]);

  const handleSwitchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (
      !stream ||
      activeCallRef.current?.mode !== 'video' ||
      audioOnlyFallbackRef.current
    ) {
      return;
    }
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextVideoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: nextFacing,
          width: { ideal: 480, max: 640 },
          height: { ideal: 360, max: 480 },
          frameRate: { ideal: 18, max: 24 },
        },
        audio: false,
      });
      applyTrackContentHints(nextVideoStream);
      const nextTrack = nextVideoStream.getVideoTracks()[0];
      if (!nextTrack) return;

      const oldTrack = stream.getVideoTracks()[0];
      if (oldTrack) {
        stream.removeTrack(oldTrack);
        oldTrack.stop();
      }
      stream.addTrack(nextTrack);
      nextTrack.enabled = !cameraOff;

      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          void sender
            .replaceTrack(nextTrack)
            .then(() => applySenderBitrateLimits(pc))
            .catch(() => {});
        }
      });
      setFacingMode(nextFacing);
      setLocalStream(new MediaStream(stream.getTracks()));
    } catch {
      // Caméra unique (ordinateur)
    }
  }, [cameraOff, facingMode]);

  const handleSwitchToAudioOnly = useCallback(async () => {
    if (audioOnlyFallbackRef.current) return;
    audioOnlyFallbackRef.current = true;
    setAudioOnlyFallback(true);
    setCameraOff(true);

    const stream = localStreamRef.current;
    if (stream) {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = false;
        track.stop();
        stream.removeTrack(track);
      });
      setLocalStream(new MediaStream(stream.getTracks()));
    }

    const replacements: Promise<void>[] = [];
    peersRef.current.forEach((pc) => {
      pc.getSenders().forEach((sender) => {
        if (sender.track?.kind === 'video') {
          replacements.push(sender.replaceTrack(null).catch(() => {}));
        }
      });
    });
    await Promise.all(replacements);
  }, []);

  const handleToggleSoftVolume = useCallback(() => {
    setSoftVolume((v) => !v);
  }, []);

  const handleToggleRingMuted = useCallback(() => {
    setRingMuted((prev) => {
      const next = !prev;
      ringtone.setMuted(next);
      return next;
    });
  }, []);

  return (
    <CallContext.Provider
      value={{
        hasActiveCall: phase !== 'idle',
        startCall,
      }}
    >
      {children}

      {activeCall && phase !== 'idle' && (
        <CallModal
          call={activeCall}
          phase={phase}
          statusLabel={statusLabel}
          elapsedSeconds={elapsedSeconds}
          micMuted={micMuted}
          cameraOff={cameraOff}
          softVolume={softVolume}
          ringMuted={ringMuted}
          errorMsg={errorMsg}
          localStream={localStream}
          remotePeers={remotePeers}
          canSwitchCamera={activeCall.mode === 'video' && !audioOnlyFallback}
          isReconnecting={isReconnecting}
          audioOnlyFallback={audioOnlyFallback}
          onAccept={() => void handleAccept()}
          onDecline={() => void handleDecline()}
          onHangUp={() => void handleHangUp()}
          onToggleMic={handleToggleMic}
          onToggleCamera={handleToggleCamera}
          onSwitchCamera={() => void handleSwitchCamera()}
          onSwitchToAudioOnly={() => void handleSwitchToAudioOnly()}
          onToggleSoftVolume={handleToggleSoftVolume}
          onToggleRingMuted={handleToggleRingMuted}
        />
      )}
    </CallContext.Provider>
  );
}

export function useCalls() {
  return useContext(CallContext);
}
