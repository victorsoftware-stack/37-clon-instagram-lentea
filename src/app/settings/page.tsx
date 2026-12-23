"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Ban, Camera, Globe, Lock, Moon, Sun } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useApp } from "@/components/AppProviders";

interface BlockedUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export default function SettingsPage() {
  const {
    user,
    dict,
    theme,
    toggleTheme,
    locale,
    setLocale,
    refreshAuth,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setBio(user.bio);
      setWebsiteUrl(user.websiteUrl || "");
      setIsPrivate(user.isPrivate);
      setAvatarUrl(user.avatarUrl);
      fetch("/api/users/blocked", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { users: [] }))
        .then((d: { users?: BlockedUser[] }) => setBlockedUsers(d.users ?? []));
    }
  }, [user]);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "avatars");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error || "Upload failed");
      return;
    }
    const data = (await res.json()) as { url: string };
    setAvatarUrl(data.url);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          bio,
          websiteUrl,
          isPrivate,
          avatarUrl: avatarUrl || "",
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Failed to update profile");
        return;
      }
      await refreshAuth();
      showToast(dict.settings.savedToast);
    } finally {
      setSaving(false);
    }
  }

  async function handleUnblock(username: string) {
    const res = await fetch(`/api/users/${encodeURIComponent(username)}/block`, {
      method: "POST",
    });
    if (res.ok) {
      setBlockedUsers((prev) => prev.filter((u) => u.username !== username));
    }
  }

  if (!user) {
    return (
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
        <p className="text-sm text-zinc-500">{dict.feed.guestBannerDesc}</p>
        <Link
          href="/login"
          className="inline-block px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold"
        >
          {dict.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-bold">{dict.settings.title}</h1>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-6 space-y-5"
      >
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">
          {dict.settings.profileSection}
        </h2>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-4 py-2.5 text-sm">
            {error}
          </div>
        )}

        <div className="flex items-center gap-4">
          <Avatar src={avatarUrl} username={user.username} size="lg" />
          <div>
            <p className="font-semibold text-sm">@{user.username}</p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              <Camera className="w-3.5 h-3.5" />
              {dict.settings.changeAvatar}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>
        </div>

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="settings-displayName"
              className="block text-xs font-semibold mb-1"
            >
              {dict.settings.displayName}
            </label>
            <input
              id="settings-displayName"
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="settings-bio"
              className="block text-xs font-semibold mb-1"
            >
              {dict.settings.bio}
            </label>
            <textarea
              id="settings-bio"
              rows={3}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="settings-website"
              className="block text-xs font-semibold mb-1"
            >
              {dict.settings.website}
            </label>
            <input
              id="settings-website"
              type="url"
              placeholder="https://tusitio.com"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-zinc-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                {dict.settings.privateAccount}
              </p>
              <p className="text-xs text-zinc-500">
                {dict.settings.privateAccountDesc}
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
            aria-label={dict.settings.privateAccount}
            className="w-5 h-5 accent-pink-600 cursor-pointer"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          data-testid="settings-save-button"
          className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          {saving ? dict.feed.loading : dict.settings.saveBtn}
        </button>
      </form>

      {/* Appearance & Language */}
      <section className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">
          {dict.settings.preferencesSection}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
            {theme === "dark" ? dict.nav.lightMode : dict.nav.darkMode}
          </button>

          <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-zinc-700 p-1">
            <Globe className="w-4 h-4 text-zinc-500 ml-2 mr-1" />
            {(["es", "en"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLocale(lang)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  locale === lang
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                    : "text-zinc-500"
                }`}
              >
                {lang === "es" ? "Español" : "English"}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Blocked Accounts */}
      <section className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-6 space-y-3">
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide flex items-center gap-2">
          <Ban className="w-4 h-4" />
          {dict.settings.blockedSection}
        </h2>
        {blockedUsers.length === 0 ? (
          <p className="text-sm text-zinc-500">{dict.settings.noBlocked}</p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {blockedUsers.map((b) => (
              <div
                key={b.id}
                className="py-2.5 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <Avatar src={b.avatarUrl} username={b.username} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">@{b.username}</p>
                    <p className="text-xs text-zinc-500">{b.displayName}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleUnblock(b.username)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {dict.profile.unblock}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
