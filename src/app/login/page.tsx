"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Lock, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/AppProviders";

const DEMO_ACCOUNTS = [
  {
    username: "camila.lens",
    password: "Lentea2026!",
    badgeKey: "rolePublic" as const,
  },
  {
    username: "sofia.botanica",
    password: "Lentea2026!",
    badgeKey: "rolePrivate" as const,
  },
  {
    username: "admin.lentea",
    password: "AdminLentea2026!",
    badgeKey: "roleAdmin" as const,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { dict, refreshAuth, bumpFeedVersion } = useApp();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }
      await refreshAuth();
      bumpFeedVersion();
      router.push("/");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
      {/* Visual photographic showcase */}
      <div className="hidden md:flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/seed/sunset-coast.webp"
            alt="Sunset coast"
            className="rounded-2xl aspect-square object-cover shadow-lg border border-zinc-200/70 dark:border-zinc-800"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/seed/architecture-arch.webp"
            alt="Architecture"
            className="rounded-2xl aspect-square object-cover shadow-lg border border-zinc-200/70 dark:border-zinc-800 translate-y-4"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/seed/coffee-minimal.webp"
            alt="Coffee"
            className="rounded-2xl aspect-square object-cover shadow-lg border border-zinc-200/70 dark:border-zinc-800"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/seed/urban-neon.webp"
            alt="Neon city"
            className="rounded-2xl aspect-square object-cover shadow-lg border border-zinc-200/70 dark:border-zinc-800 translate-y-4"
          />
        </div>
      </div>

      {/* Auth Form Card */}
      <div className="space-y-4">
        <div className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm border border-zinc-200 dark:border-zinc-800 p-7 shadow-xl space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 mx-auto rounded-2xl ig-story-ring flex items-center justify-center text-white shadow-md">
              <Camera className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold ig-brand-gradient">
              {dict.auth.loginTitle}
            </h1>
            <p className="text-xs text-zinc-500">{dict.tagline}</p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 text-sm"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1"
              >
                {dict.auth.identifierLabel}
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                placeholder="camila.lens"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1"
              >
                {dict.auth.passwordLabel}
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="login-submit"
              className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-amber-500 via-pink-600 to-violet-600 hover:opacity-95 disabled:opacity-50 shadow-md"
            >
              {submitting ? dict.feed.loading : dict.auth.loginBtn}
            </button>
          </form>

          {/* Demo Accounts Quick-Fill */}
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
            <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              {dict.auth.demoTitle}
            </p>
            <p className="text-[11px] text-zinc-500">{dict.auth.demoHint}</p>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.username);
                    setPassword(acc.password);
                  }}
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-pink-500/50 transition-colors"
                >
                  <span className="font-mono font-semibold">@{acc.username}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                    {acc.badgeKey === "rolePrivate" && (
                      <Lock className="w-3 h-3" />
                    )}
                    {acc.badgeKey === "roleAdmin" && (
                      <ShieldCheck className="w-3 h-3 text-sky-500" />
                    )}
                    {dict.auth[acc.badgeKey]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-4 text-center text-sm">
          {dict.auth.noAccount}{" "}
          <Link
            href="/register"
            className="font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            {dict.nav.register}
          </Link>
        </div>
      </div>
    </div>
  );
}
