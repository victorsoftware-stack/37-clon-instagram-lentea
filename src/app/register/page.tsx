"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { useApp } from "@/components/AppProviders";

export default function RegisterPage() {
  const router = useRouter();
  const { dict, refreshAuth, bumpFeedVersion } = useApp();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, displayName, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Registration failed");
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
    <div className="w-full max-w-md space-y-4">
      <div className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm border border-zinc-200 dark:border-zinc-800 p-7 shadow-xl space-y-5">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 mx-auto rounded-2xl ig-story-ring flex items-center justify-center text-white shadow-md">
            <Camera className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold ig-brand-gradient">
            {dict.auth.registerTitle}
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
              htmlFor="reg-displayName"
              className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1"
            >
              {dict.auth.displayNameLabel}
            </label>
            <input
              id="reg-displayName"
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="reg-username"
              className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1"
            >
              {dict.auth.usernameLabel}
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              maxLength={30}
              pattern="[a-z0-9._]{3,30}"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              placeholder="tu.usuario"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1"
            >
              {dict.auth.emailLabel}
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1"
            >
              {dict.auth.passwordLabel}
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="register-submit"
            className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-amber-500 via-pink-600 to-violet-600 hover:opacity-95 disabled:opacity-50 shadow-md"
          >
            {submitting ? dict.feed.loading : dict.auth.registerBtn}
          </button>
        </form>
      </div>

      <div className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-4 text-center text-sm">
        {dict.auth.hasAccount}{" "}
        <Link
          href="/login"
          className="font-semibold text-sky-600 dark:text-sky-400 hover:underline"
        >
          {dict.nav.login}
        </Link>
      </div>
    </div>
  );
}
