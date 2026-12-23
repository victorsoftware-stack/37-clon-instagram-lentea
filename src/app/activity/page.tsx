"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, CheckCheck, UserPlus, X } from "lucide-react";
import { formatRelativeTime } from "@/lib/i18n";
import { Avatar } from "@/components/Avatar";
import { useApp } from "@/components/AppProviders";

interface FollowRequestItem {
  followerId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
}

interface NotificationItem {
  id: string;
  type:
    | "FOLLOW"
    | "FOLLOW_REQUEST"
    | "FOLLOW_ACCEPTED"
    | "LIKE"
    | "COMMENT"
    | "REPLY"
    | "MENTION";
  postId: string | null;
  isRead: boolean;
  createdAt: string;
  postThumbnail: string | null;
  actor: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export default function ActivityPage() {
  const { user, dict, locale, refreshAuth } = useApp();
  const [requests, setRequests] = useState<FollowRequestItem[]>([]);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, notifRes] = await Promise.all([
        fetch("/api/follow-requests", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
      ]);
      if (reqRes.ok) {
        const d = (await reqRes.json()) as { requests: FollowRequestItem[] };
        setRequests(d.requests ?? []);
      }
      if (notifRes.ok) {
        const d = (await notifRes.json()) as {
          notifications: NotificationItem[];
        };
        setItems(d.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void loadData();
  }, [user, loadData]);

  async function handleRequestAction(
    followerId: string,
    action: "ACCEPT" | "DECLINE"
  ) {
    const res = await fetch(`/api/follow-requests/${followerId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      setRequests((prev) => prev.filter((r) => r.followerId !== followerId));
      void refreshAuth();
    }
  }

  async function markAllRead() {
    const res = await fetch("/api/notifications/read", { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      void refreshAuth();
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
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{dict.activity.title}</h1>
        {items.some((i) => !i.isRead) && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            <CheckCheck className="w-4 h-4" />
            {dict.activity.markAllRead}
          </button>
        )}
      </div>

      {/* Follow Requests */}
      {requests.length > 0 && (
        <section className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-pink-500" />
            {dict.activity.followRequests} ({requests.length})
          </h2>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {requests.map((req) => (
              <div
                key={req.followerId}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <Link
                  href={`/${req.username}`}
                  className="flex items-center gap-3 min-w-0"
                >
                  <Avatar
                    src={req.avatarUrl}
                    username={req.username}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      @{req.username}
                    </p>
                    <p className="text-xs text-zinc-500 truncate">
                      {req.displayName}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void handleRequestAction(req.followerId, "ACCEPT")
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {dict.activity.accept}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleRequestAction(req.followerId, "DECLINE")
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <X className="w-3.5 h-3.5" />
                    {dict.activity.decline}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Notifications List */}
      <section className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {loading ? (
          <p className="text-center py-10 text-sm text-zinc-500">
            {dict.feed.loading}
          </p>
        ) : items.length === 0 ? (
          <p className="text-center py-12 text-sm text-zinc-500">
            {dict.activity.empty}
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.map((item) => (
              <div
                key={item.id}
                className={`px-4 py-3.5 flex items-center justify-between gap-3 ${
                  !item.isRead ? "bg-sky-50/50 dark:bg-sky-950/20" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Link href={`/${item.actor.username}`}>
                    <Avatar
                      src={item.actor.avatarUrl}
                      username={item.actor.username}
                      size="sm"
                    />
                  </Link>
                  <p className="text-sm leading-snug">
                    <Link
                      href={`/${item.actor.username}`}
                      className="font-semibold hover:underline mr-1"
                    >
                      {item.actor.username}
                    </Link>
                    <span className="text-zinc-600 dark:text-zinc-300">
                      {dict.activity.types[item.type]}
                    </span>
                    <span className="text-xs text-zinc-400 ml-1.5">
                      {formatRelativeTime(item.createdAt, locale)}
                    </span>
                  </p>
                </div>

                {item.postThumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.postThumbnail}
                    alt=""
                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
