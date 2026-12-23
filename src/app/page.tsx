"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { EnrichedPost } from "@/lib/social";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import { PostDetailModal } from "@/components/PostDetailModal";
import { StoriesBar } from "@/components/StoriesBar";
import { useApp } from "@/components/AppProviders";

interface SuggestedUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isPrivate: boolean;
}

export default function HomePage() {
  const { user, authLoading, dict, feedVersion, bumpFeedVersion } = useApp();
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isFallbackExplore, setIsFallbackExplore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedPost, setSelectedPost] = useState<EnrichedPost | null>(null);
  const [suggested, setSuggested] = useState<SuggestedUser[]>([]);
  const [followStates, setFollowStates] = useState<Record<string, string>>({});
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const loadFeed = useCallback(async (cursor?: string | null) => {
    const isFirst = !cursor;
    if (isFirst) setLoading(true);
    else setLoadingMore(true);

    try {
      const qs = new URLSearchParams({ mode: "feed", limit: "6" });
      if (cursor) qs.set("cursor", cursor);
      const res = await fetch(`/api/posts?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          items: EnrichedPost[];
          nextCursor: string | null;
          isFallbackExplore?: boolean;
        };
        setPosts((prev) => (isFirst ? data.items : [...prev, ...data.items]));
        setNextCursor(data.nextCursor);
        if (isFirst) setIsFallbackExplore(Boolean(data.isFallbackExplore));
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  const loadSuggested = useCallback(async () => {
    const res = await fetch("/api/users/suggested", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { users: SuggestedUser[] };
      setSuggested(data.users ?? []);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      void loadFeed(null);
      void loadSuggested();
    }
  }, [authLoading, user?.id, feedVersion, loadFeed, loadSuggested]);

  // Infinite scroll observer
  useEffect(() => {
    if (!nextCursor || loadingMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadFeed(nextCursor);
        }
      },
      { rootMargin: "240px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [nextCursor, loadingMore, loadFeed]);

  async function handleFollowSuggested(username: string) {
    if (!user) return;
    const res = await fetch(`/api/users/${encodeURIComponent(username)}/follow`, {
      method: "POST",
    });
    if (res.ok) {
      const data = (await res.json()) as { status: string };
      setFollowStates((prev) => ({ ...prev, [username]: data.status }));
      if (data.status === "ACCEPTED") {
        bumpFeedVersion();
      }
    }
  }

  function handleUpdatePost(updated: EnrichedPost) {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setSelectedPost((curr) => (curr?.id === updated.id ? updated : curr));
  }

  function handleDeletePost(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setSelectedPost((curr) => (curr?.id === postId ? null : curr));
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,520px)_310px] gap-8 justify-center">
      {/* Main Feed Column */}
      <div className="space-y-5">
        {!authLoading && !user && (
          <div className="rounded-2xl bg-gradient-to-r from-amber-500/10 via-pink-500/10 to-violet-500/10 border border-pink-500/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-pink-500" />
                {dict.feed.guestBannerTitle}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {dict.feed.guestBannerDesc}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
              >
                {dict.nav.login}
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {dict.nav.register}
              </Link>
            </div>
          </div>
        )}

        <StoriesBar />

        {isFallbackExplore && user && (
          <div className="rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
            {dict.feed.fallbackNotice}
          </div>
        )}

        {loading ? (
          <div className="space-y-5">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden animate-pulse"
              >
                <div className="h-14 px-4 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-3 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
                </div>
                <div className="aspect-square bg-zinc-200 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center text-sm text-zinc-500">
            {dict.feed.noPosts}
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onOpenDetail={setSelectedPost}
                onUpdate={handleUpdatePost}
                onDelete={handleDeletePost}
              />
            ))}
          </div>
        )}

        {/* Infinite scroll sentinel + fallback button */}
        <div ref={sentinelRef} className="py-4 text-center">
          {loadingMore ? (
            <p className="text-xs text-zinc-500">{dict.feed.loading}</p>
          ) : nextCursor ? (
            <button
              type="button"
              onClick={() => void loadFeed(nextCursor)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {dict.feed.loadMore}
            </button>
          ) : (
            posts.length > 0 && (
              <p className="text-xs text-zinc-400">{dict.feed.endOfFeed}</p>
            )
          )}
        </div>
      </div>

      {/* Desktop Right Sidebar */}
      <aside className="hidden lg:block">
        <div className="sticky top-6 space-y-6">
          {user && (
            <Link
              href={`/${user.username}`}
              className="flex items-center gap-3 p-3 rounded-2xl bg-white/85 dark:bg-zinc-900/85 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <Avatar src={user.avatarUrl} username={user.username} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{user.username}</p>
                <p className="text-xs text-zinc-500 truncate">
                  {user.displayName}
                </p>
              </div>
            </Link>
          )}

          {suggested.length > 0 && (
            <div className="rounded-2xl bg-white/85 dark:bg-zinc-900/85 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {dict.feed.suggestedForYou}
                </h2>
                <Link
                  href="/explore"
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  {dict.nav.explore}
                </Link>
              </div>

              <div className="space-y-3">
                {suggested.map((s) => {
                  const st = followStates[s.username] ?? "NONE";
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <Link
                        href={`/${s.username}`}
                        className="flex items-center gap-2.5 min-w-0"
                      >
                        <Avatar
                          src={s.avatarUrl}
                          username={s.username}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate hover:underline">
                            {s.username}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {s.displayName}
                          </p>
                        </div>
                      </Link>
                      {user && (
                        <button
                          type="button"
                          onClick={() => void handleFollowSuggested(s.username)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg shrink-0 ${
                            st === "NONE"
                              ? "text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                              : "text-zinc-500 bg-zinc-100 dark:bg-zinc-800"
                          }`}
                        >
                          {st === "ACCEPTED"
                            ? dict.profile.followingBtn
                            : st === "PENDING"
                              ? dict.profile.requested
                              : dict.profile.follow}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-[11px] text-zinc-400 px-2">
            © {new Date().getFullYear()} {dict.brand} · Open Source · Neon +
            Vercel
          </p>
        </div>
      </aside>

      <PostDetailModal
        post={selectedPost}
        onClose={() => setSelectedPost(null)}
        onUpdatePost={handleUpdatePost}
      />
    </div>
  );
}
