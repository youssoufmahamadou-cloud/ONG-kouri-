const NOTIF_PREF_KEY = 'ong_kouri_notif_enabled_v1';

export type AppNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): AppNotificationPermission {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function getSavedNotificationsEnabled(): boolean {
  try {
    return localStorage.getItem(NOTIF_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSavedNotificationsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(NOTIF_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignorer si le stockage local est indisponible
  }
}

export async function requestNotificationPermission(): Promise<AppNotificationPermission> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermission();
  }
}

export async function showDeviceNotification(options: {
  title: string;
  body: string;
  tag: string;
}): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }
  const notifOptions: NotificationOptions = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/favicon.png',
    tag: options.tag,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(options.title, notifOptions);
        return;
      }
    }
  } catch {
    // Fallback vers Notification standard (ordinateur)
  }

  try {
    new Notification(options.title, notifOptions);
  } catch {
    // Certains navigateurs mobiles bloquent new Notification() hors Service Worker
  }
}
