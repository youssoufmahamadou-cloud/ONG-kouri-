import { Bell, X } from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { db } from '../lib/firebase';
import {
  AppNotificationPermission,
  getNotificationPermission,
  getSavedNotificationsEnabled,
  isNotificationSupported,
  requestNotificationPermission,
  setSavedNotificationsEnabled,
  showDeviceNotification,
} from '../lib/notifications';
import { PublicRoute } from '../types';
import { useAuth } from './AuthContext';

export interface NotificationToast {
  id: string;
  title: string;
  body: string;
  targetRoute: PublicRoute;
}

interface NotificationContextValue {
  supported: boolean;
  permission: AppNotificationPermission;
  enabled: boolean;
  enableNotifications: () => Promise<AppNotificationPermission>;
  disableNotifications: () => void;
  toast: NotificationToast | null;
  dismissToast: () => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  supported: false,
  permission: 'unsupported',
  enabled: false,
  enableNotifications: async () => 'unsupported',
  disableNotifications: () => {},
  toast: null,
  dismissToast: () => {},
});

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

export function NotificationProvider({
  children,
  onNavigate,
}: {
  children: ReactNode;
  onNavigate: (route: PublicRoute) => void;
}) {
  const { user, isValidated, isAdmin } = useAuth();
  const [supported] = useState(() => isNotificationSupported());
  const [permission, setPermission] = useState<AppNotificationPermission>(() =>
    getNotificationPermission()
  );
  const [enabled, setEnabled] = useState<boolean>(
    () => getSavedNotificationsEnabled() && getNotificationPermission() === 'granted'
  );
  const [toast, setToast] = useState<NotificationToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const triggerAlert = useCallback(
    (payload: Omit<NotificationToast, 'id'>, tag: string) => {
      const id = `${tag}-${Date.now()}`;
      setToast({ ...payload, id });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 7000);

      if (enabled && permission === 'granted') {
        void showDeviceNotification({
          title: payload.title,
          body: payload.body,
          tag,
        });
      }
    },
    [enabled, permission]
  );

  // 1. Surveillance temps réel des nouvelles publications publiques
  useEffect(() => {
    const seenIds = new Set<string>();
    let initialized = false;

    const q = query(
      collection(db, 'contenus_publics'),
      where('published', '==', true),
      limit(20)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!initialized) {
          snap.docs.forEach((d) => seenIds.add(d.id));
          initialized = true;
          return;
        }
        snap.docChanges().forEach((change) => {
          if (change.type === 'added' && !seenIds.has(change.doc.id)) {
            seenIds.add(change.doc.id);
            const data = change.doc.data();
            const cat = String(data.category || 'actualite');
            const label =
              cat === 'realisation'
                ? 'Nouvelle réalisation'
                : cat === 'photo'
                  ? 'Nouvelle photo dans la galerie'
                  : 'Nouvelle actualité / annonce';
            const title = String(data.title || '').trim();
            triggerAlert(
              {
                title: `ONG Kouri — ${label}`,
                body: title || 'Une nouvelle publication est disponible.',
                targetRoute: 'actions',
              },
              `pub-${change.doc.id}`
            );
          }
        });
      },
      () => {
        // Silencieux si hors ligne ou erreur temporaire
      }
    );

    return unsub;
  }, [triggerAlert]);

  // 2. Surveillance temps réel des nouvelles offres (emploi / stage / bénévolat)
  useEffect(() => {
    const seenIds = new Set<string>();
    let initialized = false;

    const q = query(
      collection(db, 'offres_emploi'),
      where('active', '==', true),
      limit(20)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!initialized) {
          snap.docs.forEach((d) => seenIds.add(d.id));
          initialized = true;
          return;
        }
        snap.docChanges().forEach((change) => {
          if (change.type === 'added' && !seenIds.has(change.doc.id)) {
            seenIds.add(change.doc.id);
            const data = change.doc.data();
            const title = String(data.title || '').trim();
            triggerAlert(
              {
                title: 'ONG Kouri — Nouvelle offre',
                body: title || 'Une nouvelle offre est ouverte aux candidatures.',
                targetRoute: 'candidatures',
              },
              `offer-${change.doc.id}`
            );
          }
        });
      },
      () => {
        // Silencieux si hors ligne
      }
    );

    return unsub;
  }, [triggerAlert]);

  // 3. Surveillance temps réel des nouveaux messages d'équipe (membres validés)
  useEffect(() => {
    if (!user || !isValidated) return;
    const lastSeenByConv = new Map<string, number>();
    let initialized = false;

    const q = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', user.uid),
      limit(30)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!initialized) {
          snap.docs.forEach((d) => {
            lastSeenByConv.set(d.id, toMillis(d.data().lastMessageAt));
          });
          initialized = true;
          return;
        }
        snap.docChanges().forEach((change) => {
          const data = change.doc.data();
          const convId = change.doc.id;
          const nextMs = toMillis(data.lastMessageAt);
          const prevMs = lastSeenByConv.get(convId) ?? 0;
          const senderId = String(data.lastMessageSenderId || '');

          if (
            nextMs > prevMs &&
            senderId !== '' &&
            senderId !== user.uid &&
            (change.type === 'added' || change.type === 'modified')
          ) {
            lastSeenByConv.set(convId, nextMs);
            const convTitle = String(data.title || '').trim();
            const preview = String(data.lastMessageText || 'Nouveau message');
            triggerAlert(
              {
                title: convTitle
                  ? `Message — ${convTitle}`
                  : 'Nouveau message — ONG Kouri',
                body: preview,
                targetRoute: 'equipe',
              },
              `msg-${convId}`
            );
          } else if (nextMs > prevMs) {
            lastSeenByConv.set(convId, nextMs);
          }
        });
      },
      () => {
        // Silencieux si hors ligne
      }
    );

    return unsub;
  }, [user, isValidated, triggerAlert]);

  // 4. Surveillance temps réel des nouvelles demandes d'inscription (admin uniquement)
  useEffect(() => {
    if (!user || !isAdmin) return;
    const seenIds = new Set<string>();
    let initialized = false;

    const q = query(
      collection(db, 'utilisateurs'),
      where('status', '==', 'en_attente'),
      limit(20)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!initialized) {
          snap.docs.forEach((d) => seenIds.add(d.id));
          initialized = true;
          return;
        }
        snap.docChanges().forEach((change) => {
          if (change.type === 'added' && !seenIds.has(change.doc.id)) {
            seenIds.add(change.doc.id);
            const data = change.doc.data();
            const name = String(data.displayName || '').trim();
            const email = String(data.email || '').trim();
            triggerAlert(
              {
                title: 'Nouvelle demande de membre',
                body: name
                  ? `${name}${email ? ` (${email})` : ''} attend votre validation.`
                  : email || 'Un nouveau compte attend votre validation.',
                targetRoute: 'equipe',
              },
              `pending-${change.doc.id}`
            );
          }
        });
      },
      () => {
        // Silencieux si hors ligne
      }
    );

    return unsub;
  }, [user, isAdmin, triggerAlert]);

  const enableNotifications = async (): Promise<AppNotificationPermission> => {
    const res = await requestNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      setEnabled(true);
      setSavedNotificationsEnabled(true);
      void showDeviceNotification({
        title: 'ONG Kouri — Notifications activées',
        body: 'Vous serez prévenu des nouveaux messages et publications.',
        tag: 'ong-kouri-notif-ok',
      });
    } else {
      setEnabled(false);
      setSavedNotificationsEnabled(false);
    }
    return res;
  };

  const disableNotifications = () => {
    setEnabled(false);
    setSavedNotificationsEnabled(false);
  };

  const dismissToast = () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  };

  return (
    <NotificationContext.Provider
      value={{
        supported,
        permission,
        enabled,
        enableNotifications,
        disableNotifications,
        toast,
        dismissToast,
      }}
    >
      {children}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-[#141414] text-white shadow-xl border border-white/10 p-3.5 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-[#257a1b] flex items-center justify-center shrink-0 mt-0.5">
            <Bell className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold leading-snug truncate">
              {toast.title}
            </p>
            <p className="text-xs text-neutral-300 mt-0.5 line-clamp-2">
              {toast.body}
            </p>
            <button
              type="button"
              onClick={() => {
                const target = toast.targetRoute;
                dismissToast();
                onNavigate(target);
              }}
              className="mt-2 inline-flex items-center text-xs font-semibold text-[#6ee05a] hover:underline cursor-pointer"
            >
              Voir maintenant
            </button>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Fermer la notification"
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg hover:bg-white/10 text-neutral-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
