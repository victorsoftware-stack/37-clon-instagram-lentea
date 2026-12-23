"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, CheckCircle2, ShieldAlert, Trash2 } from "lucide-react";
import { formatRelativeTime } from "@/lib/i18n";
import { useApp } from "@/components/AppProviders";

interface ModerationReport {
  id: string;
  targetType: "POST" | "COMMENT" | "USER";
  reason: string;
  status: "OPEN" | "DISMISSED" | "RESOLVED";
  createdAt: string;
  reporter: { username: string } | null;
  targetUser: { id: string; username: string; isSuspended: boolean } | null;
  post: { id: string; caption: string } | null;
  comment: { id: string; content: string } | null;
}

export default function ModerationPage() {
  const { user, dict, locale } = useApp();
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [filter, setFilter] = useState<"OPEN" | "ALL">("OPEN");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/moderation/reports", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { reports: ModerationReport[] };
        setReports(data.reports ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void loadReports();
  }, [user, loadReports]);

  async function resolveReport(
    id: string,
    action: "DISMISS" | "REMOVE_CONTENT" | "SUSPEND_USER"
  ) {
    const res = await fetch(`/api/moderation/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      void loadReports();
    }
  }

  if (
    !user ||
    forbidden ||
    (user.role !== "ADMIN" && user.role !== "MODERATOR")
  ) {
    return (
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-2">
        <ShieldAlert className="w-10 h-10 mx-auto text-rose-500" />
        <p className="font-semibold">403 · Acceso restringido (RBAC)</p>
      </div>
    );
  }

  const visible =
    filter === "OPEN" ? reports.filter((r) => r.status === "OPEN") : reports;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500" />
            {dict.moderation.title}
          </h1>
          <p className="text-xs text-zinc-500">{dict.moderation.subtitle}</p>
        </div>

        <div className="flex gap-1.5">
          {(["OPEN", "ALL"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                filter === f
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400"
              }`}
            >
              {f === "OPEN"
                ? dict.moderation.filterOpen
                : dict.moderation.filterAll}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-center py-10 text-sm text-zinc-500">
          {dict.feed.loading}
        </p>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center text-sm text-zinc-500">
          {dict.moderation.noReports}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    {r.targetType}
                  </span>
                  <span className="text-zinc-500">
                    @{r.reporter?.username ?? "user"} ·{" "}
                    {formatRelativeTime(r.createdAt, locale)}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold ${
                    r.status === "OPEN"
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {dict.moderation.status[r.status]}
                </span>
              </div>

              <p className="text-sm font-medium">{r.reason}</p>

              {r.post && (
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3 text-xs text-zinc-600 dark:text-zinc-400">
                  Post: {r.post.caption || r.post.id}
                </div>
              )}
              {r.comment && (
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3 text-xs text-zinc-600 dark:text-zinc-400">
                  Comment: {r.comment.content}
                </div>
              )}

              {r.status === "OPEN" && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void resolveReport(r.id, "DISMISS")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {dict.moderation.dismiss}
                  </button>
                  {(r.post || r.comment) && (
                    <button
                      type="button"
                      onClick={() => void resolveReport(r.id, "REMOVE_CONTENT")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {dict.moderation.removeContent}
                    </button>
                  )}
                  {r.targetUser && !r.targetUser.isSuspended && (
                    <button
                      type="button"
                      onClick={() => void resolveReport(r.id, "SUSPEND_USER")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {dict.moderation.suspendUser} (@{r.targetUser.username})
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
