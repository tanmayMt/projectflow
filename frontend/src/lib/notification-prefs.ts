import { useEffect, useState } from "react";

export type NotificationPrefs = {
  mentions: boolean;
  overdue: boolean;
  digest: boolean;
};

const DEFAULT_PREFS: NotificationPrefs = { mentions: true, overdue: true, digest: false };

export function notificationPrefsKey(userId?: string) {
  return `projectflow.notification-prefs.${userId ?? "anon"}`;
}

export function readNotificationPrefs(userId?: string): NotificationPrefs {
  try {
    const raw = localStorage.getItem(notificationPrefsKey(userId));
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      mentions: parsed.mentions ?? true,
      overdue: parsed.overdue ?? true,
      digest: parsed.digest ?? false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const NOTIFICATION_PREFS_EVENT = "projectflow-notification-prefs";

export function writeNotificationPrefs(userId: string | undefined, prefs: NotificationPrefs) {
  localStorage.setItem(notificationPrefsKey(userId), JSON.stringify(prefs));
  window.dispatchEvent(new Event(NOTIFICATION_PREFS_EVENT));
}

export function useNotificationPrefs(userId?: string) {
  const [prefs, setPrefs] = useState(() => readNotificationPrefs(userId));

  useEffect(() => {
    setPrefs(readNotificationPrefs(userId));
    const sync = () => setPrefs(readNotificationPrefs(userId));
    window.addEventListener(NOTIFICATION_PREFS_EVENT, sync);
    return () => window.removeEventListener(NOTIFICATION_PREFS_EVENT, sync);
  }, [userId]);

  return prefs;
}

export function notificationAllowed(type: string | undefined, prefs: NotificationPrefs) {
  if (!prefs.mentions && type === "MENTION") return false;
  if (!prefs.overdue && (type === "OVERDUE_REMINDER" || type === "DEADLINE_REMINDER")) return false;
  return true;
}
