"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getDictionary, type Dictionary, type Locale } from "@/lib/i18n";

export interface ClientUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  websiteUrl: string | null;
  isPrivate: boolean;
  role: "USER" | "MODERATOR" | "ADMIN";
  isSuspended: boolean;
}

type Theme = "light" | "dark";

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
  locale: Locale;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  dict: Dictionary;
  user: ClientUser | null;
  authLoading: boolean;
  unreadNotifications: number;
  pendingRequests: number;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  showToast: (msg: string) => void;
  createModalOpen: boolean;
  createModalTab: "post" | "story";
  openCreateModal: (tab?: "post" | "story") => void;
  closeCreateModal: () => void;
  feedVersion: number;
  bumpFeedVersion: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [locale, setLocaleState] = useState<Locale>("es");
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalTab, setCreateModalTab] = useState<"post" | "story">("post");
  const [feedVersion, setFeedVersion] = useState(0);

  // Initialize theme & locale from localStorage / OS preference
  useEffect(() => {
    const storedTheme = localStorage.getItem("lentea_theme");
    let resolvedTheme: Theme = "light";
    if (storedTheme === "dark" || storedTheme === "light") {
      resolvedTheme = storedTheme;
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      resolvedTheme = "dark";
    }
    setThemeState(resolvedTheme);
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");

    const storedLocale = localStorage.getItem("lentea_lang");
    if (storedLocale === "en" || storedLocale === "es") {
      setLocaleState(storedLocale);
      document.documentElement.lang = storedLocale;
    }
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    localStorage.setItem("lentea_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStorage.setItem("lentea_lang", next);
    document.documentElement.lang = next;
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "es" ? "en" : "es");
  }, [locale, setLocale]);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          user: ClientUser | null;
          unreadNotifications: number;
          pendingRequests: number;
        };
        setUser(data.user);
        setUnreadNotifications(data.unreadNotifications || 0);
        setPendingRequests(data.pendingRequests || 0);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  // Lightweight polling for unread notifications every 45s when authenticated
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      void refreshAuth();
    }, 45_000);
    return () => clearInterval(interval);
  }, [user, refreshAuth]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadNotifications(0);
    setPendingRequests(0);
    setFeedVersion((v) => v + 1);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3200);
  }, []);

  const openCreateModal = useCallback((tab: "post" | "story" = "post") => {
    setCreateModalTab(tab);
    setCreateModalOpen(true);
  }, []);

  const closeCreateModal = useCallback(() => {
    setCreateModalOpen(false);
  }, []);

  const bumpFeedVersion = useCallback(() => {
    setFeedVersion((v) => v + 1);
  }, []);

  const dict = useMemo(() => getDictionary(locale), [locale]);

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      toggleTheme,
      setTheme,
      locale,
      setLocale,
      toggleLocale,
      dict,
      user,
      authLoading,
      unreadNotifications,
      pendingRequests,
      refreshAuth,
      logout,
      showToast,
      createModalOpen,
      createModalTab,
      openCreateModal,
      closeCreateModal,
      feedVersion,
      bumpFeedVersion,
    }),
    [
      theme,
      toggleTheme,
      setTheme,
      locale,
      setLocale,
      toggleLocale,
      dict,
      user,
      authLoading,
      unreadNotifications,
      pendingRequests,
      refreshAuth,
      logout,
      showToast,
      createModalOpen,
      createModalTab,
      openCreateModal,
      closeCreateModal,
      feedVersion,
      bumpFeedVersion,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-5 py-2.5 text-sm font-medium shadow-xl"
        >
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
