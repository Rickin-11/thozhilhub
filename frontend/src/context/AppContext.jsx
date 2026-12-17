import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import api, { API_BASE_URL } from "../api/client";
import { TRANSLATIONS } from "../i18n";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("tholizh_session") || "null");
    } catch {
      return null;
    }
  });
  const [lang, setLang] = useState(() => localStorage.getItem("tholizh_lang") || "en");
  const [area, setArea] = useState(() => localStorage.getItem("tholizh_area") || "RS Puram");
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [banner, setBanner] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [socket, setSocket] = useState(null);

  const notify = useCallback((message, type = "info") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const saveSession = useCallback((data) => {
    localStorage.setItem("tholizh_session", JSON.stringify(data));
    setSession(data);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("tholizh_session");
    setSession(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLang((prev) => {
      const next = prev === "en" ? "ta" : "en";
      localStorage.setItem("tholizh_lang", next);
      return next;
    });
  }, []);

  const changeArea = useCallback((nextArea) => {
    localStorage.setItem("tholizh_area", nextArea);
    setArea(nextArea);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [catsRes, svcsRes, bannerRes] = await Promise.all([
        api.get("/api/categories"),
        api.get("/api/services"),
        api.get("/api/banners"),
      ]);
      setCategories(catsRes.data || []);
      setServices(svcsRes.data || []);
      setBanner(bannerRes.data?.promo_banner || "");
    } catch {
      // Catalog will retry on reload
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!session?.access_token) return;
    try {
      const res = await api.get("/api/notifications");
      setNotifications(res.data.items || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // Ignore transient errors
    }
  }, [session?.access_token]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (!session?.access_token) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      return;
    }

    refreshNotifications();
    const s = io(API_BASE_URL, { transports: ["websocket", "polling"] });
    s.on("connect", () => {
      s.emit("join_user", { access_token: session.access_token });
    });
    s.on("notification", (item) => {
      setNotifications((prev) => [item, ...prev]);
      setUnreadCount((c) => c + 1);
      notify(`${item.title}: ${item.message}`, "info");
    });
    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [session?.access_token, refreshNotifications, notify]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <AppContext.Provider
      value={{
        session,
        user: session?.user || null,
        saveSession,
        logout,
        lang,
        toggleLanguage,
        area,
        changeArea,
        t,
        categories,
        services,
        banner,
        refreshCatalog,
        notifications,
        unreadCount,
        refreshNotifications,
        toasts,
        notify,
        dismissToast,
        socket,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
