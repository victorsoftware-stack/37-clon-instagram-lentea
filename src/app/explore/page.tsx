"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Hash, Heart, Layers, MessageCircle, Search } from "lucide-react";
import type { EnrichedPost } from "@/lib/social";
import { Avatar } from "@/components/Avatar";
import { PostDetailModal } from "@/components/PostDetailModal";
import { useApp } from "@/components/AppProviders";

interface SearchUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

interface TagCount {
  name: string;
  count: number;
}

export default function ExplorePage() {
  const { dict } = useApp();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [tags, setTags] = useState<TagCount[]>([]);
  const [trending, setTrending] = useState<TagCount[]>([]);
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [selectedPost, setSelectedPost] = useState<EnrichedPost | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/posts?mode=explore&limit=24", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : { items: [] }
      ),
      fetch("/api/search", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : { trending: [] }
      ),
    ])
      .then(([postData, searchData]) => {
        setPosts((postData as { items?: EnrichedPost[] }).items ?? []);
        setTrending((searchData as { trending?: TagCount[] }).trending ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setUsers([]);
      setTags([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          users: SearchUser[];
          hashtags: TagCount[];
        };
        setUsers(data.users ?? []);
        setTags(data.hashtags ?? []);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="space-y-6">
      {/* Live Search Bar */}
      <div className="relative max-w-xl mx-auto">
        <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="explore-search-input"
          placeholder={dict.explore.searchPlaceholder}
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40 shadow-xs"
        />

        {query.trim() && (
          <div
            data-testid="search-results"
            className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-3 z-20 space-y-3 max-h-96 overflow-y-auto"
          >
            {users.length === 0 && tags.length === 0 ? (
              <p className="text-center py-4 text-sm text-zinc-500">
                {dict.explore.noResults}
              </p>
            ) : (
              <>
                {users.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 px-2 mb-1">
                      {dict.explore.usersResults}
                    </p>
                    {users.map((u) => (
                      <Link
                        key={u.id}
                        href={`/${u.username}`}
                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Avatar
                          src={u.avatarUrl}
                          username={u.username}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            @{u.username}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {u.displayName}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                {tags.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 px-2 mb-1">
                      {dict.explore.tagsResults}
                    </p>
                    {tags.map((t) => (
                      <Link
                        key={t.name}
                        href={`/tags/${encodeURIComponent(t.name)}`}
                        className="flex items-center justify-between p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          <Hash className="w-4 h-4 text-pink-500" />#{t.name}
                        </span>
                        <span className="text-xs text-zinc-500">
                          {t.count} {dict.profile.posts}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Trending Hashtags */}
      {trending.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {trending.map((t) => (
            <Link
              key={t.name}
              href={`/tags/${encodeURIComponent(t.name)}`}
              className="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 hover:border-pink-500/50 transition-colors"
            >
              #{t.name}{" "}
              <span className="text-zinc-400 font-normal ml-0.5">{t.count}</span>
            </Link>
          ))}
        </div>
      )}

      {/* 3-Column Instagram Explore Grid */}
      {loading ? (
        <div className="grid grid-cols-3 gap-1 sm:gap-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-square rounded-lg bg-zinc-200 dark:bg-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1 sm:gap-3">
          {posts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setSelectedPost(post)}
              className="group relative aspect-square overflow-hidden rounded-md sm:rounded-xl bg-zinc-200 dark:bg-zinc-900"
            >
              {post.media[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.media[0].url}
                  alt={post.media[0].altText || post.caption}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
              )}
              {post.media.length > 1 && (
                <Layers className="w-4 h-4 text-white drop-shadow absolute top-2 right-2" />
              )}
              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-sm font-semibold">
                <span className="flex items-center gap-1">
                  <Heart className="w-4 h-4 fill-white" />
                  {post.likeCount}
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-4 h-4 fill-white" />
                  {post.commentCount}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <PostDetailModal
        post={selectedPost}
        onClose={() => setSelectedPost(null)}
        onUpdatePost={(updated) => {
          setPosts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          setSelectedPost(updated);
        }}
      />
    </div>
  );
}
