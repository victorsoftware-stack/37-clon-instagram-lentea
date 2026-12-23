"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Camera,
  Compass,
  Globe,
  Heart,
  Home,
  LogIn,
  LogOut,
  Moon,
  PlusSquare,
  Settings,
  ShieldAlert,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { Avatar } from "./Avatar";
import { CreateModal } from "./CreateModal";
import { useApp } from "./AppProviders";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    theme,
    toggleTheme,
    locale,
    toggleLocale,
    dict,
    user,
    unreadNotifications,
    pendingRequests,
    logout,
    openCreateModal,
  } = useApp();

  const isAuthPage = pathname === "/login" || pathname === "/register";
  const badgeCount = unreadNotifications + pendingRequests;

  if (isAuthPage) {
    return (
      <div className="relative min-h-screen flex flex-col">
        <div className="lentea-photo-bg" aria-hidden="true" />
        <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <span className="w-8 h-8 rounded-xl ig-story-ring flex items-center justify-center text-white">
              <Camera className="w-4 h-4" />
            </span>
            <span className="ig-brand-gradient tracking-tight">
              {dict.brand}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              data-testid="lang-toggle"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Globe className="w-3.5 h-3.5" />
              {locale.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="theme-toggle"
              aria-label={
                theme === "dark" ? dict.nav.lightMode : dict.nav.darkMode
              }
              className="p-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" />
              )}
            </button>
          </div>
        </header>
        <main className="relative z-10 flex-1 flex items-center justify-center px-4 pb-10">
          {children}
        </main>
      </div>
    );
  }

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm transition-colors ${
      active
        ? "font-bold bg-zinc-100 dark:bg-zinc-800/90 text-zinc-950 dark:text-white"
        : "font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60"
    }`;

  return (
    <div className="relative min-h-screen flex flex-col md:flex-row">
      <div className="lentea-photo-bg" aria-hidden="true" />

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
          <span className="w-7 h-7 rounded-lg ig-story-ring flex items-center justify-center text-white">
            <Camera className="w-4 h-4" />
          </span>
          <span className="ig-brand-gradient tracking-tight">{dict.brand}</span>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLocale}
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-zinc-200 dark:border-zinc-800"
          >
            {locale.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? dict.nav.lightMode : dict.nav.darkMode
            }
            className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
          {!user && (
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold"
            >
              {dict.nav.login}
            </Link>
          )}
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 z-30 w-[74px] xl:w-[244px] flex-col justify-between bg-white/92 dark:bg-zinc-950/92 backdrop-blur-md border-r border-zinc-200/80 dark:border-zinc-800 px-3 py-6">
        <div className="space-y-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-2.5 font-bold text-xl"
          >
            <span className="w-9 h-9 rounded-xl ig-story-ring flex items-center justify-center text-white shrink-0 shadow-xs">
              <Camera className="w-5 h-5" />
            </span>
            <span className="hidden xl:inline ig-brand-gradient tracking-tight text-2xl">
              {dict.brand}
            </span>
          </Link>

          <nav className="space-y-1">
            <Link href="/" className={navLinkClass(pathname === "/")}>
              <Home className="w-6 h-6 shrink-0" />
              <span className="hidden xl:inline">{dict.nav.home}</span>
            </Link>

            <Link
              href="/explore"
              className={navLinkClass(pathname.startsWith("/explore"))}
            >
              <Compass className="w-6 h-6 shrink-0" />
              <span className="hidden xl:inline">{dict.nav.explore}</span>
            </Link>

            {user && (
              <>
                <button
                  type="button"
                  onClick={() => openCreateModal("post")}
                  data-testid="nav-create-button"
                  className={`${navLinkClass(false)} w-full text-left`}
                >
                  <PlusSquare className="w-6 h-6 shrink-0" />
                  <span className="hidden xl:inline">{dict.nav.create}</span>
                </button>

                <Link
                  href="/activity"
                  className={navLinkClass(pathname.startsWith("/activity"))}
                >
                  <span className="relative shrink-0">
                    <Heart className="w-6 h-6" />
                    {badgeCount > 0 && (
                      <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                        {badgeCount > 9 ? "9+" : badgeCount}
                      </span>
                    )}
                  </span>
                  <span className="hidden xl:inline">{dict.nav.activity}</span>
                </Link>

                <Link
                  href={`/${user.username}`}
                  className={navLinkClass(pathname === `/${user.username}`)}
                >
                  <Avatar
                    src={user.avatarUrl}
                    username={user.username}
                    size="xs"
                  />
                  <span className="hidden xl:inline truncate">
                    {dict.nav.profile}
                  </span>
                </Link>

                <Link
                  href="/settings"
                  className={navLinkClass(pathname.startsWith("/settings"))}
                >
                  <Settings className="w-6 h-6 shrink-0" />
                  <span className="hidden xl:inline">{dict.nav.settings}</span>
                </Link>

                {(user.role === "ADMIN" || user.role === "MODERATOR") && (
                  <Link
                    href="/moderation"
                    className={navLinkClass(pathname.startsWith("/moderation"))}
                  >
                    <ShieldAlert className="w-6 h-6 shrink-0 text-amber-500" />
                    <span className="hidden xl:inline">
                      {dict.nav.moderation}
                    </span>
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Bottom Controls: Theme, Language, Auth */}
        <div className="space-y-1.5 pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="theme-toggle"
            className={`${navLinkClass(false)} w-full text-left`}
          >
            {theme === "dark" ? (
              <Sun className="w-5 h-5 shrink-0 text-amber-400" />
            ) : (
              <Moon className="w-5 h-5 shrink-0" />
            )}
            <span className="hidden xl:inline">
              {theme === "dark" ? dict.nav.lightMode : dict.nav.darkMode}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            data-testid="lang-toggle"
            className={`${navLinkClass(false)} w-full text-left`}
          >
            <Globe className="w-5 h-5 shrink-0" />
            <span className="hidden xl:inline">
              {dict.nav.language}: {locale.toUpperCase()}
            </span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              data-testid="logout-button"
              className={`${navLinkClass(false)} w-full text-left text-rose-600 dark:text-rose-400`}
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline">{dict.nav.logout}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="flex items-center justify-center xl:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold bg-sky-600 hover:bg-sky-700 text-white"
            >
              <LogIn className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline">{dict.nav.login}</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="relative z-10 flex-1 md:pl-[74px] xl:pl-[244px] pb-20 md:pb-10">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-around px-2"
      >
        <Link
          href="/"
          aria-label={dict.nav.home}
          className={`p-2 ${pathname === "/" ? "text-pink-600" : "text-zinc-600 dark:text-zinc-400"}`}
        >
          <Home className="w-6 h-6" />
        </Link>
        <Link
          href="/explore"
          aria-label={dict.nav.explore}
          className={`p-2 ${pathname.startsWith("/explore") ? "text-pink-600" : "text-zinc-600 dark:text-zinc-400"}`}
        >
          <Compass className="w-6 h-6" />
        </Link>
        {user ? (
          <>
            <button
              type="button"
              onClick={() => openCreateModal("post")}
              aria-label={dict.nav.create}
              className="p-2 text-zinc-700 dark:text-zinc-200"
            >
              <PlusSquare className="w-6 h-6" />
            </button>
            <Link
              href="/activity"
              aria-label={dict.nav.activity}
              className={`relative p-2 ${pathname.startsWith("/activity") ? "text-pink-600" : "text-zinc-600 dark:text-zinc-400"}`}
            >
              <Heart className="w-6 h-6" />
              {badgeCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </Link>
            <Link
              href={`/${user.username}`}
              aria-label={dict.nav.profile}
              className="p-1.5"
            >
              <Avatar src={user.avatarUrl} username={user.username} size="xs" />
            </Link>
          </>
        ) : (
          <Link
            href="/login"
            aria-label={dict.nav.login}
            className="p-2 text-zinc-600 dark:text-zinc-400"
          >
            <UserIcon className="w-6 h-6" />
          </Link>
        )}
      </nav>

      <CreateModal />
    </div>
  );
}
