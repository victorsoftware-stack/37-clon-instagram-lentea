"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Hash, Heart, Layers, MessageCircle } from "lucide-react";
import type { EnrichedPost } from "@/lib/social";
import { PostDetailModal } from "@/components/PostDetailModal";
import { useApp } from "@/components/AppProviders";

export default function HashtagPage() {
  const params = useParams<{ tag: string }>();
  const tag = decodeURIComponent(params.tag || "").toLowerCase();
  const { dict } = useApp();
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<EnrichedPost | null>(null);

  useEffect(() => {
    if (!tag) return;
    setLoading(true);
    fetch(`/api/posts?mode=hashtag&tag=${encodeURIComponent(tag)}&limit=30`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: EnrichedPost[] }) => setPosts(d.items ?? []))
      .finally(() => setLoading(false));
  }, [tag]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl ig-story-ring flex items-center justify-center text-white shrink-0">
          <Hash className="w-8 h-8" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">#{tag}</h1>
          <p className="text-sm text-zinc-500">
            {posts.length} {dict.profile.posts}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-center py-10 text-sm text-zinc-500">
          {dict.feed.loading}
        </p>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center text-sm text-zinc-500">
          {dict.feed.noPosts}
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
