import {
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckSquare,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Mic,
  Minimize2,
  Paperclip,
  Phone,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CallModal } from './CallModal';
import { GroupInfoModal } from './GroupInfoModal';
import { MediaViewerModal, ViewerMediaItem } from './MediaViewerModal';
import { useNotifications } from '../context/NotificationContext';
import { CallMode, createCallRoomUrl, isCallRoomUrl } from '../lib/calls';
import { detectPreviewMediaKind } from '../lib/mediaViewer';
import {
  blobToDataUrl,
  compressImageToDataUrl,
  MAX_VOICE_MEDIA_CHARS,
} from '../lib/mediaUtils';
import {
  createConversation,
  deleteMessageForEveryone,
  deleteMessageForMe,
  deleteMessagesForEveryone,
  deleteMessagesForMe,
  fetchValidatedDirectory,
  flushChatOutbox,
  getQueuedMessagesForConversation,
  markMessageAsRead,
  removeQueuedMessage,
  sendChatMessage,
  subscribeConversations,
  subscribeMessages,
} from '../lib/teamService';
import { formatFileSize, isValidOptionalUrl } from '../lib/validation';
import {
  ChatMessageDoc,
  ConversationDoc,
  UtilisateurProfile,
} from '../types';

interface Props {
  currentUser: UtilisateurProfile;
}

const MAX_VOICE_SECONDS = 120;

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function MessagingPanel({ currentUser }: Props) {
  const {
    supported: notifSupported,
    permission: notifPermission,
    enabled: notifEnabled,
    enableNotifications,
    disableNotifications,
  } = useNotifications();
  const [directory, setDirectory] = useState<UtilisateurProfile[]>([]);
  const [conversations, setConversations] = useState<ConversationDoc[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [messages, setMessages] = useState<ChatMessageDoc[]>([]);
  const [queuedMessages, setQueuedMessages] = useState<ChatMessageDoc[]>([]);
  const [text, setText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [sending, setSending] = useState(false);

  // Nouvelle discussion / groupe
  const [showNewModal, setShowNewModal] = useState(false);
  const [convKind, setConvKind] = useState<'privee' | 'groupe'>('privee');
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Partage de fichier ou de lien
  const [showFileBox, setShowFileBox] = useState(false);
  const [shareMode, setShareMode] = useState<'fichier' | 'lien'>('fichier');
  const [fileMeta, setFileMeta] = useState<{
    name: string;
    size: number;
    mime: string;
  } | null>(null);
  const [fileLink, setFileLink] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [viewerState, setViewerState] = useState<{
    items: ViewerMediaItem[];
    initialIndex: number;
  } | null>(null);
  const [activeCall, setActiveCall] = useState<{
    roomUrl: string;
    title: string;
    mode: CallMode;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessageDoc | null>(null);
  const [deletingMsg, setDeletingMsg] = useState(false);

  // Sélection multiple de messages (cocher et supprimer)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);

  // Enregistrement vocal (≤ 2 min)
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recordSecondsRef = useRef(0);
  const cancelRecordingRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetchValidatedDirectory()
      .then(setDirectory)
      .catch(() => {
        // Silencieux si hors ligne
      });
  }, []);

  useEffect(() => {
    const unsub = subscribeConversations(
      currentUser.uid,
      (items) => setConversations(items),
      (msg) => setErrorMsg(msg)
    );
    return unsub;
  }, [currentUser.uid]);

  useEffect(() => {
    const handleOnline = () => {
      flushChatOutbox().then((sent) => {
        if (sent > 0 && activeConvId) {
          setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
        }
      });
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [activeConvId]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      setQueuedMessages([]);
      return;
    }
    setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
    const unsub = subscribeMessages(
      activeConvId,
      (items) => {
        setMessages(items);
        items.forEach((m) => {
          if (
            m.senderId !== currentUser.uid &&
            !m.readBy.includes(currentUser.uid)
          ) {
            markMessageAsRead(activeConvId, m.id, currentUser.uid);
          }
        });
      },
      (msg) => setErrorMsg(msg)
    );
    return unsub;
  }, [activeConvId, currentUser.uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, queuedMessages.length]);

  useEffect(() => {
    setSelectionMode(false);
    setSelectedMsgIds([]);
    setShowBulkDeleteModal(false);
    setShowGroupInfo(false);
  }, [activeConvId]);

  useEffect(() => {
    if (!isFullscreen && !selectionMode) return;
    const prevOverflow = isFullscreen ? document.body.style.overflow : '';
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showBulkDeleteModal) {
          setShowBulkDeleteModal(false);
        } else if (selectionMode) {
          setSelectionMode(false);
          setSelectedMsgIds([]);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (isFullscreen) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, selectionMode, showBulkDeleteModal]);

  const userMap = useMemo(() => {
    const map = new Map<string, UtilisateurProfile>();
    for (const u of directory) map.set(u.uid, u);
    map.set(currentUser.uid, currentUser);
    return map;
  }, [directory, currentUser]);

  const otherMembers = useMemo(
    () => directory.filter((u) => u.uid !== currentUser.uid),
    [directory, currentUser.uid]
  );

  const getConversationTitle = (conv: ConversationDoc): string => {
    if (conv.kind === 'groupe' && conv.title) return conv.title;
    const otherId = conv.participantIds.find((id) => id !== currentUser.uid);
    if (otherId) {
      const member = userMap.get(otherId);
      if (member) return member.displayName;
    }
    return conv.title || 'Discussion privée';
  };

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const displayedMessages = [...messages, ...queuedMessages].filter(
    (m) => !m.deletedFor?.includes(currentUser.uid)
  );

  const handleConfirmDeleteForMe = async () => {
    if (!deleteTarget || deletingMsg) return;
    setErrorMsg('');
    if (deleteTarget.pending) {
      removeQueuedMessage(deleteTarget.conversationId, deleteTarget.id);
      if (activeConvId) {
        setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
      }
      setDeleteTarget(null);
      return;
    }
    setDeletingMsg(true);
    try {
      await deleteMessageForMe(
        deleteTarget.conversationId,
        deleteTarget.id,
        currentUser.uid
      );
      setDeleteTarget(null);
    } catch {
      setErrorMsg('Impossible de supprimer ce message de votre côté.');
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleConfirmDeleteForEveryone = async () => {
    if (!deleteTarget || deletingMsg) return;
    if (deleteTarget.senderId !== currentUser.uid || deleteTarget.pending) return;
    setErrorMsg('');
    setDeletingMsg(true);
    try {
      const isLatest =
        messages.length > 0 && messages[messages.length - 1].id === deleteTarget.id;
      await deleteMessageForEveryone(
        deleteTarget.conversationId,
        deleteTarget.id,
        isLatest
      );
      setDeleteTarget(null);
    } catch {
      setErrorMsg('Impossible de supprimer ce message pour tous.');
    } finally {
      setDeletingMsg(false);
    }
  };

  const selectedMessages = useMemo(
    () => displayedMessages.filter((m) => selectedMsgIds.includes(m.id)),
    [displayedMessages, selectedMsgIds]
  );

  const selectedDeletableForAll = useMemo(
    () =>
      selectedMessages.filter(
        (m) =>
          m.senderId === currentUser.uid && !m.deletedForAll && !m.pending
      ),
    [selectedMessages, currentUser.uid]
  );

  const allDisplayedSelected =
    displayedMessages.length > 0 &&
    selectedMessages.length === displayedMessages.length;

  const toggleMessageSelection = (messageId: string) => {
    setSelectedMsgIds((prev) =>
      prev.includes(messageId)
        ? prev.filter((id) => id !== messageId)
        : [...prev, messageId]
    );
  };

  const handleToggleSelectAll = () => {
    if (allDisplayedSelected) {
      setSelectedMsgIds([]);
    } else {
      setSelectedMsgIds(displayedMessages.map((m) => m.id));
    }
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedMsgIds([]);
    setShowBulkDeleteModal(false);
  };

  const handleBulkDeleteForMe = async () => {
    if (!activeConvId || selectedMessages.length === 0 || deletingMsg) return;
    setErrorMsg('');
    setDeletingMsg(true);
    try {
      const pendingItems = selectedMessages.filter((m) => m.pending);
      const serverIds = selectedMessages
        .filter((m) => !m.pending)
        .map((m) => m.id);

      pendingItems.forEach((m) => removeQueuedMessage(m.conversationId, m.id));
      if (pendingItems.length > 0) {
        setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
      }
      if (serverIds.length > 0) {
        await deleteMessagesForMe(activeConvId, serverIds, currentUser.uid);
      }
      exitSelectionMode();
    } catch {
      setErrorMsg('Impossible de supprimer les messages sélectionnés de votre côté.');
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleBulkDeleteForEveryone = async () => {
    if (!activeConvId || selectedMessages.length === 0 || deletingMsg) return;
    setErrorMsg('');
    setDeletingMsg(true);
    try {
      const forAllIds = selectedDeletableForAll.map((m) => m.id);
      const forAllSet = new Set(forAllIds);
      const remaining = selectedMessages.filter((m) => !forAllSet.has(m.id));
      const pendingRemaining = remaining.filter((m) => m.pending);
      const serverForMeIds = remaining
        .filter((m) => !m.pending)
        .map((m) => m.id);

      const latestServerId =
        messages.length > 0 ? messages[messages.length - 1].id : '';
      const updatesLatest = Boolean(latestServerId && forAllSet.has(latestServerId));

      pendingRemaining.forEach((m) =>
        removeQueuedMessage(m.conversationId, m.id)
      );
      if (pendingRemaining.length > 0) {
        setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
      }
      if (forAllIds.length > 0) {
        await deleteMessagesForEveryone(activeConvId, forAllIds, updatesLatest);
      }
      if (serverForMeIds.length > 0) {
        await deleteMessagesForMe(activeConvId, serverForMeIds, currentUser.uid);
      }
      exitSelectionMode();
    } catch {
      setErrorMsg('Impossible de supprimer certains messages pour tous.');
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleCreateConversation = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (selectedIds.length === 0) {
      setErrorMsg('Sélectionnez au moins un collègue validé.');
      return;
    }
    if (convKind === 'groupe' && groupTitle.trim().length < 2) {
      setErrorMsg('Donnez un nom au groupe.');
      return;
    }
    try {
      const convId = await createConversation({
        kind: convKind,
        title: convKind === 'groupe' ? groupTitle : '',
        participantIds:
          convKind === 'privee' ? [selectedIds[0]] : selectedIds,
        createdBy: currentUser.uid,
      });
      setShowNewModal(false);
      setGroupTitle('');
      setSelectedIds([]);
      setActiveConvId(convId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de créer la conversation.'
      );
    }
  };

  const handleSendText = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !text.trim() || sending) return;
    setErrorMsg('');
    setSending(true);
    try {
      const res = await sendChatMessage({
        conversationId: activeConvId,
        senderId: currentUser.uid,
        senderName: currentUser.displayName,
        msgType: 'texte',
        text: text.trim(),
      });
      setText('');
      if (res.queued) {
        setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
      }
    } catch {
      setErrorMsg('Erreur lors de l’envoi du message.');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConvId) return;
    setErrorMsg('');
    setSending(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      const res = await sendChatMessage({
        conversationId: activeConvId,
        senderId: currentUser.uid,
        senderName: currentUser.displayName,
        msgType: 'photo',
        text: '',
        attachmentName: file.name,
        attachmentMime: compressed.mimeType,
        attachmentSize: compressed.sizeBytes,
        mediaData: compressed.dataUrl,
      });
      if (res.queued) {
        setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Envoi de la photo impossible.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSendFile = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConvId || sending) return;
    setErrorMsg('');

    if (shareMode === 'fichier') {
      if (!fileMeta) {
        setErrorMsg('Choisissez un fichier avant d’envoyer.');
        return;
      }
      setSending(true);
      try {
        const res = await sendChatMessage({
          conversationId: activeConvId,
          senderId: currentUser.uid,
          senderName: currentUser.displayName,
          msgType: 'fichier',
          text: text.trim(),
          attachmentName: fileMeta.name,
          attachmentMime: fileMeta.mime || 'application/octet-stream',
          attachmentSize: fileMeta.size,
          attachmentUrl: '',
        });
        setFileMeta(null);
        setText('');
        setShowFileBox(false);
        if (res.queued) {
          setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
        }
      } catch {
        setErrorMsg('Impossible de partager ce fichier.');
      } finally {
        setSending(false);
      }
      return;
    }

    const trimmedUrl = fileLink.trim();
    if (!trimmedUrl) {
      setErrorMsg('Collez un lien avant d’envoyer.');
      return;
    }
    if (!isValidOptionalUrl(trimmedUrl)) {
      setErrorMsg('Le lien doit commencer par https:// ou http://');
      return;
    }
    setSending(true);
    try {
      const res = await sendChatMessage({
        conversationId: activeConvId,
        senderId: currentUser.uid,
        senderName: currentUser.displayName,
        msgType: 'fichier',
        text: text.trim(),
        attachmentName: linkLabel.trim() || 'Lien partagé',
        attachmentMime: 'text/uri-list',
        attachmentSize: 0,
        attachmentUrl: trimmedUrl,
      });
      setFileLink('');
      setLinkLabel('');
      setText('');
      setShowFileBox(false);
      if (res.queued) {
        setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
      }
    } catch {
      setErrorMsg('Impossible de partager ce lien.');
    } finally {
      setSending(false);
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRecordingRef.current = cancel;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const handleStartCall = (mode: CallMode) => {
    if (!activeConv || !activeConvId) return;
    setErrorMsg('');
    const roomUrl = createCallRoomUrl(activeConvId);
    const title = getConversationTitle(activeConv);
    setActiveCall({ roomUrl, title, mode });

    void sendChatMessage({
      conversationId: activeConvId,
      senderId: currentUser.uid,
      senderName: currentUser.displayName,
      msgType: 'fichier',
      text:
        mode === 'audio'
          ? 'Appel vocal démarré — appuyez sur Rejoindre.'
          : 'Appel vidéo démarré — appuyez sur Rejoindre.',
      attachmentName: mode === 'audio' ? 'Appel vocal' : 'Appel vidéo',
      attachmentMime: 'text/uri-list',
      attachmentSize: 0,
      attachmentUrl: roomUrl,
    })
      .then((res) => {
        if (res.queued) {
          setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
        }
      })
      .catch(() => {
        // L'appel reste ouvert même si l'envoi de l'invitation échoue
      });
  };

  const handleToggleNotifications = async () => {
    setErrorMsg('');
    if (notifEnabled) {
      disableNotifications();
      return;
    }
    const res = await enableNotifications();
    if (res === 'denied') {
      setErrorMsg(
        'Les notifications sont bloquées dans les paramètres de votre navigateur ou téléphone.'
      );
    } else if (res === 'unsupported') {
      setErrorMsg(
        'Les alertes système ne sont pas disponibles sur cet appareil (les bannières dans l’application restent actives).'
      );
    }
  };

  const startRecording = async () => {
    if (!activeConvId) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('L’enregistrement vocal n’est pas disponible sur ce navigateur.');
      return;
    }
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ];
      const mimeType = preferredTypes.find((t) =>
        MediaRecorder.isTypeSupported(t)
      );
      const recorder = new MediaRecorder(
        stream,
        mimeType
          ? { mimeType, audioBitsPerSecond: 16000 }
          : { audioBitsPerSecond: 16000 }
      );
      chunksRef.current = [];
      cancelRecordingRef.current = false;
      recordSecondsRef.current = 0;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (cancelRecordingRef.current) {
          chunksRef.current = [];
          recordSecondsRef.current = 0;
          setRecordSeconds(0);
          return;
        }
        const elapsed = Math.max(1, recordSecondsRef.current);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 300) {
          recordSecondsRef.current = 0;
          setRecordSeconds(0);
          return;
        }
        try {
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > MAX_VOICE_MEDIA_CHARS) {
            setErrorMsg(
              'Le message vocal est trop volumineux. Essayez un enregistrement un peu plus court.'
            );
            return;
          }
          setSending(true);
          const ext = (blob.type || '').includes('mp4') ? 'm4a' : 'webm';
          const res = await sendChatMessage({
            conversationId: activeConvId,
            senderId: currentUser.uid,
            senderName: currentUser.displayName,
            msgType: 'vocal',
            text: `Vocal (${formatDuration(elapsed)})`,
            attachmentName: `message-vocal.${ext}`,
            attachmentMime: blob.type || 'audio/webm',
            attachmentSize: blob.size,
            mediaData: dataUrl,
          });
          if (res.queued) {
            setQueuedMessages(getQueuedMessagesForConversation(activeConvId));
          }
        } catch {
          setErrorMsg('Impossible d’envoyer le message vocal.');
        } finally {
          setSending(false);
          recordSecondsRef.current = 0;
          setRecordSeconds(0);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        const next = recordSecondsRef.current + 1;
        recordSecondsRef.current = next;
        if (next >= MAX_VOICE_SECONDS) {
          setRecordSeconds(MAX_VOICE_SECONDS);
          stopRecording(false);
          return;
        }
        setRecordSeconds(next);
      }, 1000);
    } catch {
      setErrorMsg('Accès au micro refusé. Autorisez le micro dans votre navigateur.');
    }
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Fermer"
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Liste des conversations */}
        <aside
          className={`md:col-span-4 border border-[#dde2dd] rounded-2xl bg-white overflow-hidden ${
            activeConv ? 'hidden md:block' : 'block'
          }`}
        >
          <div className="p-4 border-b border-[#dde2dd] flex items-center justify-between gap-2 bg-[#f5f7f5]">
            <h3 className="font-display text-sm font-bold text-[#141414] truncate">
              Conversations
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              {notifSupported && (
                <button
                  type="button"
                  onClick={handleToggleNotifications}
                  title={
                    notifEnabled
                      ? 'Désactiver les notifications'
                      : notifPermission === 'denied'
                        ? 'Notifications bloquées'
                        : 'Activer les notifications'
                  }
                  aria-label={
                    notifEnabled
                      ? 'Désactiver les notifications'
                      : 'Activer les notifications'
                  }
                  className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border cursor-pointer transition ${
                    notifEnabled
                      ? 'bg-[#eef7ec] border-[#cfe4cb] text-[#257a1b]'
                      : 'bg-white border-[#dde2dd] text-[#4b524c] hover:text-[#141414]'
                  }`}
                >
                  {notifEnabled ? (
                    <Bell className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <BellOff className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nouveau</span>
              </button>
            </div>
          </div>

          {conversations.length === 0 ? (
            <div className="p-5 text-center space-y-2">
              <p className="text-sm font-semibold text-[#141414]">
                Aucune conversation
              </p>
              <p className="text-xs text-[#4b524c] leading-relaxed">
                Démarrez une discussion privée ou un groupe avec les membres
                validés de l’équipe.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#dde2dd]">
              {conversations.map((conv) => {
                const selected = conv.id === activeConvId;
                const isUnread =
                  conv.lastMessageSenderId !== '' &&
                  conv.lastMessageSenderId !== currentUser.uid &&
                  !selected;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full text-left p-4 transition cursor-pointer ${
                      selected ? 'bg-[#eef7ec]' : 'hover:bg-[#f5f7f5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold text-[#141414] truncate flex items-center gap-1.5">
                        {conv.kind === 'groupe' && (
                          <Users
                            className="w-3.5 h-3.5 text-[#257a1b] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {getConversationTitle(conv)}
                        </span>
                      </p>
                      <span className="text-[11px] text-[#4b524c] tabular-nums shrink-0">
                        {conv.lastMessageAtText}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs truncate ${
                        isUnread
                          ? 'font-semibold text-[#141414]'
                          : 'text-[#4b524c]'
                      }`}
                    >
                      {conv.lastMessageText || 'Conversation créée'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Fenêtre de chat */}
        <section
          className={
            isFullscreen && activeConv
              ? 'fixed inset-0 z-50 bg-white flex flex-col w-screen h-[100dvh] pt-safe pb-safe'
              : `md:col-span-8 border border-[#dde2dd] rounded-2xl bg-white overflow-hidden flex flex-col min-h-[440px] max-h-[680px] ${
                  activeConv ? 'flex' : 'hidden md:flex'
                }`
          }
        >
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <Users className="w-8 h-8 text-[#257a1b] mb-3" aria-hidden="true" />
              <p className="font-display text-base font-bold text-[#141414]">
                Messagerie d’équipe ONG Kouri
              </p>
              <p className="mt-1 text-sm text-[#4b524c] max-w-sm">
                Choisissez une conversation à gauche ou cliquez sur « Nouveau »
                pour échanger par texte, photo compressée, fichier ou vocal.
              </p>
            </div>
          ) : (
            <>
              {selectionMode ? (
                <div className="p-3 border-b border-[#cfe4cb] bg-[#eef7ec] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={exitSelectionMode}
                      aria-label="Annuler la sélection"
                      title="Annuler la sélection"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-white border border-[#cfe4cb] text-[#141414] hover:bg-[#f5f7f5] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <p className="font-display text-sm font-bold text-[#141414] truncate tabular-nums">
                      {selectedMessages.length}{' '}
                      {selectedMessages.length > 1 ? 'sélectionnés' : 'sélectionné'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      className="min-h-[36px] px-2.5 rounded-lg bg-white border border-[#cfe4cb] hover:bg-[#f5f7f5] text-xs font-semibold text-[#1a5c12] cursor-pointer"
                    >
                      {allDisplayedSelected ? 'Tout décocher' : 'Tout cocher'}
                    </button>
                    <button
                      type="button"
                      disabled={selectedMessages.length === 0}
                      onClick={() => setShowBulkDeleteModal(true)}
                      aria-label="Supprimer les messages sélectionnés"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="hidden sm:inline">Supprimer</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 border-b border-[#dde2dd] bg-[#f5f7f5] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsFullscreen(false);
                        setActiveConvId(null);
                      }}
                      aria-label="Retour aux conversations"
                      className={`${isFullscreen ? 'flex' : 'md:hidden flex'} min-w-[40px] min-h-[40px] items-center justify-center rounded-lg hover:bg-white cursor-pointer shrink-0`}
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="min-w-0">
                      {activeConv.kind === 'groupe' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowGroupInfo(true);
                            fetchValidatedDirectory()
                              .then(setDirectory)
                              .catch(() => {});
                          }}
                          title="Voir et gérer les membres du groupe"
                          className="text-left min-w-0 max-w-full cursor-pointer group"
                        >
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#141414] group-hover:text-[#257a1b] truncate transition">
                            {getConversationTitle(activeConv)}
                          </h3>
                          <p className="text-xs text-[#4b524c] truncate underline-offset-2 group-hover:underline">
                            {activeConv.participantIds.length} participants • Infos
                          </p>
                        </button>
                      ) : (
                        <>
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#141414] truncate">
                            {getConversationTitle(activeConv)}
                          </h3>
                          <p className="text-xs text-[#4b524c] truncate">
                            Discussion privée
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeConv.kind === 'groupe' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowGroupInfo(true);
                          fetchValidatedDirectory()
                            .then(setDirectory)
                            .catch(() => {});
                        }}
                        title="Membres et admins du groupe"
                        aria-label="Membres et admins du groupe"
                        className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg border border-[#dde2dd] bg-white hover:bg-[#eef7ec] hover:border-[#cfe4cb] text-[#257a1b] cursor-pointer shrink-0"
                      >
                        <Users className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                    {displayedMessages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowFileBox(false);
                          setSelectionMode(true);
                        }}
                        title="Cocher et supprimer des messages"
                        aria-label="Cocher des messages"
                        className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg border border-[#dde2dd] bg-white hover:bg-[#eef7ec] hover:border-[#cfe4cb] text-[#257a1b] cursor-pointer shrink-0"
                      >
                        <CheckSquare className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStartCall('audio')}
                      title="Démarrer un appel vocal"
                      aria-label="Démarrer un appel vocal"
                      className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg border border-[#dde2dd] bg-white hover:bg-[#eef7ec] hover:border-[#cfe4cb] text-[#257a1b] cursor-pointer shrink-0"
                    >
                      <Phone className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartCall('video')}
                      title="Démarrer un appel vidéo"
                      aria-label="Démarrer un appel vidéo"
                      className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg border border-[#dde2dd] bg-white hover:bg-[#eef7ec] hover:border-[#cfe4cb] text-[#257a1b] cursor-pointer shrink-0"
                    >
                      <Video className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullscreen((v) => !v)}
                      title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
                      aria-label={isFullscreen ? 'Quitter le plein écran' : 'Afficher en plein écran'}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg border border-[#dde2dd] bg-white hover:bg-[#eef7ec] hover:border-[#cfe4cb] text-xs font-semibold text-[#141414] cursor-pointer shrink-0"
                    >
                      {isFullscreen ? (
                        <>
                          <Minimize2 className="w-4 h-4 text-[#257a1b]" aria-hidden="true" />
                          <span className="hidden sm:inline">Réduire</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-4 h-4 text-[#257a1b]" aria-hidden="true" />
                          <span className="hidden sm:inline">Plein écran</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Fil des messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#fafafa]">
                {displayedMessages.length === 0 ? (
                  <p className="text-center text-xs text-[#4b524c] py-8">
                    Aucun message pour le moment. Écrivez le premier message !
                  </p>
                ) : (
                  displayedMessages.map((m) => {
                    const isMine = m.senderId === currentUser.uid;
                    const isSelected = selectedMsgIds.includes(m.id);
                    const readByOthers = m.readBy.some(
                      (id) => id !== m.senderId
                    );
                    return (
                      <div
                        key={m.id}
                        onClick={
                          selectionMode
                            ? () => toggleMessageSelection(m.id)
                            : undefined
                        }
                        className={`flex items-center gap-2 transition ${
                          selectionMode
                            ? `cursor-pointer rounded-xl -mx-2 px-2 py-1 ${
                                isSelected
                                  ? 'bg-[#e6f3e3]'
                                  : 'hover:bg-[#f0f4f0]'
                              }`
                            : ''
                        }`}
                      >
                        {selectionMode && (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isSelected}
                            aria-label={
                              isSelected
                                ? 'Décocher ce message'
                                : 'Cocher ce message'
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleMessageSelection(m.id);
                            }}
                            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition ${
                              isSelected
                                ? 'bg-[#257a1b] border-[#257a1b] text-white'
                                : 'bg-white border-[#9ca59d] hover:border-[#257a1b]'
                            }`}
                          >
                            {isSelected && (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                        <div
                          className={`flex-1 min-w-0 flex flex-col ${
                            isMine ? 'items-end' : 'items-start'
                          } ${selectionMode ? 'pointer-events-none' : ''}`}
                        >
                          <div
                            className={`flex items-end gap-1.5 group max-w-[92%] sm:max-w-[82%] ${
                              isMine ? 'flex-row' : 'flex-row-reverse'
                            }`}
                          >
                            {!selectionMode && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(m)}
                                title="Supprimer ce message"
                                aria-label="Supprimer ce message"
                                className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#4b524c] hover:text-red-700 hover:bg-red-50 opacity-55 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}

                            <div
                              className={`min-w-0 rounded-2xl px-3.5 py-2.5 text-sm space-y-1.5 ${
                                m.deletedForAll
                                  ? 'bg-[#f1f3f1] border border-[#dde2dd] text-[#4b524c]'
                                  : isMine
                                    ? 'bg-[#257a1b] text-white'
                                    : 'bg-white border border-[#dde2dd] text-[#141414]'
                              }`}
                            >
                            {!isMine && activeConv.kind === 'groupe' && (
                              <p className="text-[11px] font-bold text-[#257a1b]">
                                {m.senderName}
                              </p>
                            )}

                            {m.deletedForAll ? (
                              <p className="flex items-center gap-1.5 italic text-xs text-[#4b524c] py-0.5">
                                <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Ce message a été supprimé</span>
                              </p>
                            ) : (
                              <>
                          {m.msgType === 'photo' && m.mediaData && (
                            <button
                              type="button"
                              onClick={() =>
                                setViewerState({
                                  items: [
                                    {
                                      url: m.mediaData,
                                      title: m.attachmentName || 'Photo partagée',
                                      kind: 'image',
                                      downloadName: m.attachmentName || 'photo-ong-kouri.jpg',
                                    },
                                  ],
                                  initialIndex: 0,
                                })
                              }
                              className="block w-full text-left cursor-pointer group focus:outline-none"
                              aria-label="Agrandir la photo"
                            >
                              <img
                                src={m.mediaData}
                                alt={m.attachmentName || 'Photo partagée'}
                                className="rounded-xl max-h-60 w-auto object-cover bg-white transition group-hover:opacity-90"
                              />
                            </button>
                          )}

                          {m.msgType === 'vocal' && m.mediaData && (
                            <audio
                              controls
                              src={m.mediaData}
                              className="max-w-full h-9"
                            />
                          )}

                          {m.msgType === 'fichier' && (() => {
                            if (isCallRoomUrl(m.attachmentUrl)) {
                              const isAudioInvite = m.attachmentName
                                .toLowerCase()
                                .includes('vocal');
                              const inviteMode: CallMode = isAudioInvite
                                ? 'audio'
                                : 'video';
                              return (
                                <div
                                  className={`p-3 rounded-xl text-xs space-y-2.5 ${
                                    isMine
                                      ? 'bg-white/15'
                                      : 'bg-[#eef7ec] border border-[#cde5c8]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    {isAudioInvite ? (
                                      <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    ) : (
                                      <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    )}
                                    <p className="font-bold">
                                      {isAudioInvite ? 'Appel vocal' : 'Appel vidéo'}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveCall({
                                          roomUrl: m.attachmentUrl,
                                          title: getConversationTitle(activeConv),
                                          mode: inviteMode,
                                        })
                                      }
                                      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg font-semibold cursor-pointer ${
                                        isMine
                                          ? 'bg-white text-[#1a5c12]'
                                          : 'bg-[#257a1b] hover:bg-[#1a5c12] text-white'
                                      }`}
                                    >
                                      {isAudioInvite ? (
                                        <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      ) : (
                                        <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      )}
                                      <span>Rejoindre l’appel</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveCall({
                                          roomUrl: m.attachmentUrl,
                                          title: getConversationTitle(activeConv),
                                          mode: inviteMode === 'audio' ? 'video' : 'audio',
                                        })
                                      }
                                      className="underline font-semibold opacity-90 cursor-pointer"
                                    >
                                      {inviteMode === 'audio' ? 'Avec vidéo' : 'Audio seul'}
                                    </button>
                                  </div>
                                </div>
                              );
                            }
                            const urlKind = m.attachmentUrl
                              ? detectPreviewMediaKind(m.attachmentUrl, m.attachmentMime)
                              : 'other';
                            const isViewable = Boolean(m.attachmentUrl) && urlKind !== 'other';
                            return (
                              <div
                                className={`p-2.5 rounded-xl text-xs space-y-2 ${
                                  isMine ? 'bg-white/15' : 'bg-[#f5f7f5]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  {m.attachmentUrl ? (
                                    urlKind === 'video-file' ||
                                    urlKind === 'youtube' ||
                                    urlKind === 'vimeo' ? (
                                      <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    ) : urlKind === 'image' ? (
                                      <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    ) : (
                                      <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    )
                                  ) : (
                                    <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  )}
                                  <p className="font-semibold break-all">
                                    {m.attachmentName}
                                  </p>
                                </div>

                                {m.attachmentUrl && urlKind === 'image' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setViewerState({
                                        items: [
                                          {
                                            url: m.attachmentUrl,
                                            title: m.attachmentName || 'Image partagée',
                                            kind: 'image',
                                          },
                                        ],
                                        initialIndex: 0,
                                      })
                                    }
                                    className="block w-full cursor-pointer"
                                  >
                                    <img
                                      src={m.attachmentUrl}
                                      alt={m.attachmentName || 'Image partagée'}
                                      referrerPolicy="no-referrer"
                                      className="rounded-lg max-h-48 w-full object-cover bg-white"
                                    />
                                  </button>
                                )}

                                {m.attachmentUrl && urlKind === 'video-file' && (
                                  <video
                                    controls
                                    playsInline
                                    preload="metadata"
                                    src={m.attachmentUrl}
                                    className="rounded-lg max-h-48 w-full bg-black"
                                  />
                                )}

                                {m.attachmentSize > 0 && (
                                  <p className="opacity-80 pl-6">
                                    {formatFileSize(m.attachmentSize)}
                                  </p>
                                )}

                                {m.attachmentUrl && (
                                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                    {isViewable && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setViewerState({
                                            items: [
                                              {
                                                url: m.attachmentUrl,
                                                title: m.attachmentName || 'Média partagé',
                                                kind: urlKind,
                                              },
                                            ],
                                            initialIndex: 0,
                                          })
                                        }
                                        className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg font-semibold cursor-pointer ${
                                          isMine
                                            ? 'bg-white text-[#1a5c12]'
                                            : 'bg-[#257a1b] text-white'
                                        }`}
                                      >
                                        {urlKind === 'image' ? (
                                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        ) : (
                                          <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        )}
                                        <span>
                                          {urlKind === 'video-file'
                                            ? 'Plein écran'
                                            : 'Visualiser ici'}
                                        </span>
                                      </button>
                                    )}
                                    <a
                                      href={m.attachmentUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 underline font-semibold opacity-90"
                                    >
                                      <span>{isViewable ? 'Ouvrir' : 'Ouvrir le lien'}</span>
                                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    </a>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {m.text && (
                            <p className="leading-relaxed whitespace-pre-line break-words">
                              {m.text}
                            </p>
                          )}
                              </>
                            )}

                          <div
                            className={`flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                              m.deletedForAll
                                ? 'text-[#4b524c]'
                                : isMine
                                  ? 'text-white/80'
                                  : 'text-[#4b524c]'
                            }`}
                          >
                            <span>{m.createdAtTime}</span>
                            {isMine && !m.deletedForAll &&
                              (m.pending ? (
                                <Clock
                                  className="w-3 h-3"
                                  aria-label="En attente"
                                />
                              ) : readByOthers ? (
                                <CheckCheck
                                  className="w-3.5 h-3.5"
                                  aria-label="Lu"
                                />
                              ) : (
                                <Check
                                  className="w-3.5 h-3.5"
                                  aria-label="Envoyé"
                                />
                              ))}
                          </div>
                          </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Zone de partage : deux boutons clairs (Fichier / Lien) */}
              {showFileBox && (
                <form
                  onSubmit={handleSendFile}
                  className="p-3.5 border-t border-[#dde2dd] bg-[#f5f8f4] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#141414]">
                      Ajouter une pièce jointe
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowFileBox(false)}
                      aria-label="Fermer"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-black/5 text-[#4b524c] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Deux boutons de choix : Fichier | Lien */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShareMode('fichier');
                        setErrorMsg('');
                      }}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                        shareMode === 'fichier'
                          ? 'bg-[#257a1b] border-[#257a1b] text-white'
                          : 'bg-white border-[#dde2dd] text-[#141414] hover:bg-[#eef7ec]'
                      }`}
                    >
                      <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Fichier</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShareMode('lien');
                        setErrorMsg('');
                      }}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                        shareMode === 'lien'
                          ? 'bg-[#257a1b] border-[#257a1b] text-white'
                          : 'bg-white border-[#dde2dd] text-[#141414] hover:bg-[#eef7ec]'
                      }`}
                    >
                      <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lien</span>
                    </button>
                  </div>

                  {shareMode === 'fichier' ? (
                    <div className="space-y-2.5">
                      {fileMeta ? (
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#cde5c8]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#eef7ec] text-[#257a1b] flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#141414] truncate">
                                {fileMeta.name}
                              </p>
                              <p className="text-[11px] text-[#4b524c]">
                                {formatFileSize(fileMeta.size)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFileMeta(null)}
                            aria-label="Retirer le fichier"
                            className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-[#f5f7f5] text-[#4b524c] cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex items-center justify-center gap-2 w-full min-h-[48px] px-4 rounded-xl border border-dashed border-[#9fbf9b] bg-white hover:bg-[#eef7ec] text-xs font-semibold text-[#1a5c12] cursor-pointer transition">
                          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Choisir un fichier (max 5 Mo)</span>
                          <input
                            type="file"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              if (f.size > 5 * 1024 * 1024) {
                                setErrorMsg('Le fichier dépasse 5 Mo.');
                                return;
                              }
                              setErrorMsg('');
                              setFileMeta({
                                name: f.name,
                                size: f.size,
                                mime: f.type,
                              });
                            }}
                            className="sr-only"
                          />
                        </label>
                      )}
                      <button
                        type="submit"
                        disabled={!fileMeta || sending}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Envoyer le fichier
                      </button>
                      <p className="text-[11px] text-[#4b524c] leading-snug">
                        Partage les informations du fichier. Pour que vos collègues puissent l’ouvrir directement, utilisez l’onglet <strong>Lien</strong> (ex. Google Drive).
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={linkLabel}
                        onChange={(e) => setLinkLabel(e.target.value)}
                        maxLength={120}
                        placeholder="Nom du document (facultatif)"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] bg-white text-xs"
                      />
                      <input
                        type="url"
                        value={fileLink}
                        onChange={(e) => setFileLink(e.target.value)}
                        placeholder="Coller le lien (image, vidéo YouTube/Drive, site…)"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] bg-white text-xs"
                      />
                      <button
                        type="submit"
                        disabled={!fileLink.trim() || sending}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Envoyer le lien
                      </button>
                    </div>
                  )}
                </form>
              )}

              {/* Barre de saisie ou barre d'action de sélection */}
              {selectionMode ? (
                <div className="p-3.5 border-t border-[#cfe4cb] bg-[#eef7ec] flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#141414] tabular-nums">
                      {selectedMessages.length}{' '}
                      {selectedMessages.length > 1
                        ? 'messages cochés'
                        : 'message coché'}
                    </p>
                    <p className="text-[11px] text-[#4b524c] truncate">
                      Touchez les messages à supprimer
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={exitSelectionMode}
                      className="min-h-[40px] px-3 rounded-xl border border-[#cfe4cb] bg-white hover:bg-[#f5f7f5] text-xs font-semibold text-[#141414] cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      disabled={selectedMessages.length === 0}
                      onClick={() => setShowBulkDeleteModal(true)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Supprimer ({selectedMessages.length})</span>
                    </button>
                  </div>
                </div>
              ) : (
              <form
                onSubmit={handleSendText}
                className="p-3 border-t border-[#dde2dd] bg-white flex items-center gap-2"
              >
                <label
                  title="Envoyer une photo (compressée automatiquement)"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#dde2dd] text-[#141414] hover:bg-[#f5f7f5] cursor-pointer shrink-0"
                >
                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoPick}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowFileBox((v) => !v)}
                  title="Partager un fichier ou un lien"
                  aria-label="Partager un fichier ou un lien"
                  aria-expanded={showFileBox}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border cursor-pointer shrink-0 transition ${
                    showFileBox
                      ? 'bg-[#eef7ec] border-[#cfe4cb] text-[#257a1b]'
                      : 'border-[#dde2dd] text-[#141414] hover:bg-[#f5f7f5]'
                  }`}
                >
                  <Paperclip className="w-4 h-4" aria-hidden="true" />
                </button>

                {recording ? (
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => stopRecording(false)}
                      title="Arrêter et envoyer le message vocal"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer shrink-0 tabular-nums"
                    >
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {formatDuration(recordSeconds)} / {formatDuration(MAX_VOICE_SECONDS)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => stopRecording(true)}
                      aria-label="Annuler l’enregistrement vocal"
                      title="Annuler"
                      className="min-w-[36px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#dde2dd] bg-[#f5f7f5] text-[#4b524c] hover:text-red-700 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startRecording}
                    title="Enregistrer un message vocal (jusqu’à 2 min)"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#dde2dd] text-[#141414] hover:bg-[#f5f7f5] cursor-pointer shrink-0"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={2000}
                  placeholder="Écrire un message…"
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm min-w-0"
                />

                <button
                  type="submit"
                  disabled={!text.trim() || sending}
                  aria-label="Envoyer"
                  className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
              )}
            </>
          )}
        </section>
      </div>

      {/* Modale Nouvelle conversation / groupe */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowNewModal(false)}
        >
          <form
            onSubmit={handleCreateConversation}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#141414]">
                Nouvelle discussion
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1 text-[#4b524c] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f5f7f5] rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setConvKind('privee');
                  setSelectedIds((prev) => prev.slice(0, 1));
                }}
                className={`min-h-[40px] rounded-lg text-sm font-semibold cursor-pointer ${
                  convKind === 'privee'
                    ? 'bg-white text-[#257a1b] shadow-sm'
                    : 'text-[#4b524c]'
                }`}
              >
                Privée
              </button>
              <button
                type="button"
                onClick={() => setConvKind('groupe')}
                className={`min-h-[40px] rounded-lg text-sm font-semibold cursor-pointer ${
                  convKind === 'groupe'
                    ? 'bg-white text-[#257a1b] shadow-sm'
                    : 'text-[#4b524c]'
                }`}
              >
                Groupe
              </button>
            </div>

            {convKind === 'groupe' && (
              <input
                type="text"
                required
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="Nom du groupe (ex. : Équipe terrain Diffa)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#c7cec7] text-sm"
              />
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4b524c]">
                Membres validés ({otherMembers.length})
              </p>
              {otherMembers.length === 0 ? (
                <p className="p-3 rounded-xl bg-[#f5f7f5] text-xs text-[#4b524c]">
                  Aucun autre membre validé pour le moment. L’administrateur
                  doit d’abord valider les comptes dans l’onglet Administration.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {otherMembers.map((m) => {
                    const checked = selectedIds.includes(m.uid);
                    return (
                      <label
                        key={m.uid}
                        className="flex items-center gap-3 p-3 rounded-xl border border-[#dde2dd] hover:bg-[#f5f7f5] cursor-pointer"
                      >
                        <input
                          type={convKind === 'privee' ? 'radio' : 'checkbox'}
                          checked={checked}
                          onChange={() => {
                            if (convKind === 'privee') {
                              setSelectedIds([m.uid]);
                            } else {
                              setSelectedIds((prev) =>
                                prev.includes(m.uid)
                                  ? prev.filter((id) => id !== m.uid)
                                  : [...prev, m.uid]
                              );
                            }
                          }}
                          className="accent-[#257a1b] w-4 h-4"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#141414] truncate">
                            {m.displayName}
                          </p>
                          <p className="text-xs text-[#4b524c] truncate">
                            {m.position || m.email}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={selectedIds.length === 0}
              className="w-full min-h-[46px] rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              Ouvrir la discussion
            </button>
          </form>
        </div>
      )}

      {viewerState && (
        <MediaViewerModal
          items={viewerState.items}
          initialIndex={viewerState.initialIndex}
          onClose={() => setViewerState(null)}
        />
      )}

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-msg-title"
          className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !deletingMsg && setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-xl"
          >
            <div className="space-y-1">
              <h3
                id="delete-msg-title"
                className="font-display text-base font-bold text-[#141414]"
              >
                Supprimer ce message ?
              </h3>
              <p className="text-xs text-[#4b524c] leading-relaxed">
                {deleteTarget.senderId === currentUser.uid &&
                !deleteTarget.deletedForAll &&
                !deleteTarget.pending
                  ? 'Choisissez de le masquer uniquement de votre côté ou de l’effacer pour tous les membres de la discussion.'
                  : 'Ce message sera supprimé uniquement de votre côté. Les autres membres pourront toujours le voir.'}
              </p>
            </div>

            <div className="space-y-2">
              {deleteTarget.senderId === currentUser.uid &&
                !deleteTarget.deletedForAll &&
                !deleteTarget.pending && (
                  <button
                    type="button"
                    disabled={deletingMsg}
                    onClick={handleConfirmDeleteForEveryone}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    Supprimer pour tous
                  </button>
                )}

              <button
                type="button"
                disabled={deletingMsg}
                onClick={handleConfirmDeleteForMe}
                className="w-full min-h-[44px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                Supprimer pour moi
              </button>

              <button
                type="button"
                disabled={deletingMsg}
                onClick={() => setDeleteTarget(null)}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#f5f7f5] hover:bg-[#e8ece8] text-[#141414] text-sm font-semibold cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {showBulkDeleteModal && selectedMessages.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-msg-title"
          className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !deletingMsg && setShowBulkDeleteModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-xl"
          >
            <div className="space-y-1">
              <h3
                id="bulk-delete-msg-title"
                className="font-display text-base font-bold text-[#141414]"
              >
                Supprimer {selectedMessages.length}{' '}
                {selectedMessages.length > 1 ? 'messages' : 'message'} ?
              </h3>
              <p className="text-xs text-[#4b524c] leading-relaxed">
                {selectedDeletableForAll.length === selectedMessages.length
                  ? 'Vous pouvez les supprimer uniquement de votre côté ou les effacer pour tous les membres.'
                  : selectedDeletableForAll.length > 0
                    ? `Vous avez coché ${selectedDeletableForAll.length} message${selectedDeletableForAll.length > 1 ? 's' : ''} envoyé${selectedDeletableForAll.length > 1 ? 's' : ''} par vous. Les messages des autres membres seront supprimés uniquement de votre côté.`
                    : 'Ces messages seront supprimés uniquement de votre côté. Les autres membres pourront toujours les voir.'}
              </p>
            </div>

            <div className="space-y-2">
              {selectedDeletableForAll.length > 0 && (
                <button
                  type="button"
                  disabled={deletingMsg}
                  onClick={handleBulkDeleteForEveryone}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {selectedDeletableForAll.length === selectedMessages.length
                    ? `Supprimer pour tous (${selectedMessages.length})`
                    : `Les miens pour tous (${selectedDeletableForAll.length}), le reste pour moi`}
                </button>
              )}

              <button
                type="button"
                disabled={deletingMsg}
                onClick={handleBulkDeleteForMe}
                className="w-full min-h-[44px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {selectedMessages.length > 1
                  ? `Tout supprimer pour moi (${selectedMessages.length})`
                  : 'Supprimer pour moi'}
              </button>

              <button
                type="button"
                disabled={deletingMsg}
                onClick={() => setShowBulkDeleteModal(false)}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#f5f7f5] hover:bg-[#e8ece8] text-[#141414] text-sm font-semibold cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {showGroupInfo && activeConv && activeConv.kind === 'groupe' && (
        <GroupInfoModal
          conversation={activeConv}
          currentUserId={currentUser.uid}
          currentUserProfile={currentUser}
          directory={directory}
          onClose={() => setShowGroupInfo(false)}
        />
      )}

      {activeCall && (
        <CallModal
          roomUrl={activeCall.roomUrl}
          title={activeCall.title}
          displayName={currentUser.displayName}
          mode={activeCall.mode}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
