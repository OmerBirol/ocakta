import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "./AuthContext";
import { fetchNotificationCount } from "../api/me";
import { getSettings } from "../utils/settings";
import { shouldReload } from "../utils/focusReload";

const NotificationContext = createContext(null);
const POLL_MS = 20000;

export function NotificationProvider({ children }) {
  const { token, isLoggedIn } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [enabled, setEnabled] = useState(true);
  const pollRef = useRef(null);

  useEffect(() => {
    getSettings().then((s) => setEnabled(s.notificationsEnabled !== false));
  }, []);

  const refresh = useCallback(async () => {
    if (!token || !enabled) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await fetchNotificationCount(token);
      setUnreadCount(Number(data.unread || data.count || 0));
    } catch {
      // offline veya rate limit — sessizce gec
    }
  }, [token, enabled]);

  useEffect(() => {
    if (!isLoggedIn || !token || !enabled) {
      if (pollRef.current) clearInterval(pollRef.current);
      setUnreadCount(0);
      return;
    }

    if (shouldReload("notif-badge", POLL_MS)) refresh();
    pollRef.current = setInterval(refresh, POLL_MS);

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && shouldReload("notif-badge", 20000)) {
        refresh();
      }
    });

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      sub.remove();
    };
  }, [isLoggedIn, token, enabled, refresh]);

  const value = useMemo(
    () => ({ unreadCount, refresh, setUnreadCount, enabled, setEnabled }),
    [unreadCount, refresh, enabled]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications NotificationProvider icinde kullanilmali");
  return ctx;
}
