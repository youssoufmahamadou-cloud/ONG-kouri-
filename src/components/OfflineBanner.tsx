import { RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { flushOfflineQueue } from '../lib/firestoreService';
import { getOfflineQueue } from '../lib/offlineQueue';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [justSynced, setJustSynced] = useState(0);

  useEffect(() => {
    const updateCount = () => setQueueCount(getOfflineQueue().length);
    updateCount();
    window.addEventListener('kouri-queue-changed', updateCount);
    return () => window.removeEventListener('kouri-queue-changed', updateCount);
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    if (getOfflineQueue().length === 0) return;
    let active = true;
    setSyncing(true);
    flushOfflineQueue().then((res) => {
      if (!active) return;
      setSyncing(false);
      setQueueCount(res.remainingCount);
      if (res.sentCount > 0) {
        setJustSynced(res.sentCount);
        setTimeout(() => setJustSynced(0), 5000);
      }
    });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const handleManualSync = async () => {
    if (!isOnline || syncing) return;
    setSyncing(true);
    const res = await flushOfflineQueue();
    setSyncing(false);
    setQueueCount(res.remainingCount);
    if (res.sentCount > 0) {
      setJustSynced(res.sentCount);
      setTimeout(() => setJustSynced(0), 5000);
    }
  };

  if (isOnline && queueCount === 0 && justSynced === 0) {
    return null;
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="bg-[#141414] text-white px-4 py-2 text-xs font-medium"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 text-center">
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Mode hors ligne : lecture des données récentes
            {queueCount > 0
              ? ` · ${queueCount} envoi${queueCount > 1 ? 's' : ''} en attente`
              : ''}
          </span>
        </div>
      </div>
    );
  }

  if (queueCount > 0) {
    return (
      <div
        role="status"
        className="bg-[#eef7ec] border-b border-[#cfe4cb] text-[#141414] px-4 py-2 text-xs font-medium"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <span>
            {syncing
              ? 'Synchronisation de vos envois en attente…'
              : `${queueCount} envoi${queueCount > 1 ? 's' : ''} en attente d’expédition.`}
          </span>
          <button
            type="button"
            onClick={handleManualSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 font-semibold text-[#257a1b] hover:underline whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Envoyer maintenant
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="bg-[#eef7ec] border-b border-[#cfe4cb] text-[#1a5c12] px-4 py-2 text-xs font-semibold text-center"
    >
      {justSynced} envoi{justSynced > 1 ? 's' : ''} transmis avec succès au retour du réseau.
    </div>
  );
}
