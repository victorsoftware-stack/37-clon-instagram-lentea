"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Ban,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { EnrichedPost } from "@/lib/social";
import { formatRelativeTime } from "@/lib/i18n";
import { Avatar } from "./Avatar";
import { RichText } from "./RichText";
import { ReportModal } from "./ReportModal";
import { useApp } from "./AppProviders";

export function PostCard({
  post,
  onOpenDetail,
  onUpdate,
  onDelete,
}: {
  post: EnrichedPost;
  onOpenDetail: (post: EnrichedPost) => void;
  onUpdate: (post: EnrichedPost) => void;
  onDelete: (postId: string) => void;
}) {
  const { user, dict, locale, showToast } = useApp();
  const [slideIdx, setSlideIdx] = useState(0);
  const [heartBurst, setHeartBurst] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption);
  const [quickComment, setQuickComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const isOwner = user?.id === post.author.id;
  const canDelete =
    isOwner || user?.role === "ADMIN" || user?.role === "MODERATOR";

  async function toggleLike(mode: "toggle" | "like" = "toggle") {
    if (!user) return;
    const res = await fetch(`/api/posts/${post.id}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    if (res.ok) {
      const data = (await res.json()) as { liked: boolean; likeCount: number };
      onUpdate({ ...post, likedByMe: data.liked, likeCount: data.likeCount });
    }
  }

  function handleDoubleClick() {
    if (!user) return;
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 750);
    if (!post.likedByMe) {
      void toggleLike("like");
    }
  }

  async function toggleSave() {
    if (!user) return;
    const res = await fetch(`/api/posts/${post.id}/save`, { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { saved: boolean };
      onUpdate({ ...post, savedByMe: data.saved });
    }
  }

  async function handleQuickComment(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !quickComment.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: quickComment.trim() }),
      });
      if (res.ok) {
        setQuickComment("");
        onUpdate({ ...post, commentCount: post.commentCount + 1 });
      }
    } finally {
      setPostingComment(false);
    }
  }

  async function handleSaveEdit() {
    const res = await fetch(`/api/posts/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: editCaption }),
    });
    if (res.ok) {
      const data = (await res.json()) as { post: EnrichedPost };
      onUpdate(data.post);
      setEditing(false);
      showToast(dict.post.captionUpdated);
    }
  }

  async function handleDelete() {
    setMenuOpen(false);
    const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
    if (res.ok) {
      onDelete(post.id);
      showToast(dict.post.postDeleted);
    }
  }

  async function handleBlock() {
    setMenuOpen(false);
    const res = await fetch(`/api/users/${post.author.username}/block`, {
      method: "POST",
    });
    if (res.ok) {
      onDelete(post.id);
      showToast(`@${post.author.username} · ${dict.profile.blockedNotice}`);
    }
  }

  return (
    <article
      data-testid="post-card"
      className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xs border border-zinc-200/80 dark:border-zinc-800 overflow-hidden shadow-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={`/${post.author.username}`}>
            <Avatar
              src={post.author.avatarUrl}
              username={post.author.username}
              size="sm"
            />
          </Link>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <Link
                href={`/${post.author.username}`}
                className="text-sm font-semibold hover:underline truncate"
              >
                {post.author.username}
              </Link>
              {(post.author.role === "ADMIN" ||
                post.author.role === "MODERATOR") && (
                <ShieldCheck
                  className="w-3.5 h-3.5 text-sky-500 shrink-0"
                  aria-label={post.author.role}
                />
              )}
              <span className="text-xs text-zinc-400">·</span>
              <time
                dateTime={post.createdAt}
                className="text-xs text-zinc-500 shrink-0"
              >
                {formatRelativeTime(post.createdAt, locale)}
              </time>
            </div>
            {post.location && (
              <p className="text-xs text-zinc-500 truncate">{post.location}</p>
            )}
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Post options"
            className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1 w-48 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl py-1 z-30 text-sm">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `${window.location.origin}/${post.author.username}`
                  );
                  showToast(dict.post.linkCopied);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Link2 className="w-4 h-4" />
                {dict.post.share}
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setEditCaption(post.caption);
                    setEditing(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Pencil className="w-4 h-4" />
                  {dict.post.editCaption}
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                  {dict.post.deletePost}
                </button>
              )}
              {user && !isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-amber-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Flag className="w-4 h-4" />
                    {dict.post.reportPost}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBlock()}
                    className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Ban className="w-4 h-4" />
                    {dict.post.blockUser}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Media Carousel */}
      <div
        className="relative bg-zinc-100 dark:bg-zinc-950 aspect-square select-none overflow-hidden"
        onDoubleClick={handleDoubleClick}
      >
        {post.media[slideIdx] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.media[slideIdx].url}
            alt={post.media[slideIdx].altText || post.caption || post.author.username}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        )}

        {heartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Heart className="w-24 h-24 fill-white text-white drop-shadow-2xl animate-heart-burst" />
          </div>
        )}

        {post.media.length > 1 && (
          <>
            <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/65 text-white text-xs font-medium">
              {slideIdx + 1}/{post.media.length}
            </span>
            {slideIdx > 0 && (
              <button
                type="button"
                onClick={() => setSlideIdx((i) => i - 1)}
                aria-label="Previous image"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/75"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            {slideIdx < post.media.length - 1 && (
              <button
                type="button"
                onClick={() => setSlideIdx((i) => i + 1)}
                aria-label="Next image"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/75"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {post.media.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`w-1.5 h-1.5 rounded-full transition-all ${
                    idx === slideIdx ? "bg-white scale-125" : "bg-white/45"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-4 pt-3 pb-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => void toggleLike("toggle")}
              disabled={!user}
              data-testid="like-button"
              aria-label={dict.post.like}
              className="hover:scale-110 active:scale-95 transition-transform disabled:opacity-40"
            >
              <Heart
                className={`w-6 h-6 ${
                  post.likedByMe
                    ? "fill-rose-500 text-rose-500"
                    : "text-zinc-900 dark:text-zinc-100"
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetail(post)}
              data-testid="comment-button"
              aria-label={dict.post.comment}
              className="hover:scale-110 active:scale-95 transition-transform"
            >
              <MessageCircle className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `${window.location.origin}/${post.author.username}`
                );
                showToast(dict.post.linkCopied);
              }}
              aria-label={dict.post.share}
              className="hover:scale-110 active:scale-95 transition-transform"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void toggleSave()}
            disabled={!user}
            data-testid="save-button"
            aria-label={dict.post.save}
            className="hover:scale-110 active:scale-95 transition-transform disabled:opacity-40"
          >
            <Bookmark
              className={`w-6 h-6 ${post.savedByMe ? "fill-current" : ""}`}
            />
          </button>
        </div>

        {/* Likes */}
        <p className="text-sm font-semibold" data-testid="like-count">
          {post.likeCount} {dict.post.likes}
        </p>

        {/* Caption or Inline Editor */}
        {editing ? (
          <div className="space-y-2">
            <textarea
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              rows={2}
              maxLength={2200}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-2 text-sm"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1 rounded-lg text-xs border border-zinc-300 dark:border-zinc-700"
              >
                {dict.post.cancel}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEdit()}
                className="px-3 py-1 rounded-lg text-xs font-semibold bg-sky-600 text-white"
              >
                {dict.post.saveChanges}
              </button>
            </div>
          </div>
        ) : (
          post.caption && (
            <p className="text-sm leading-relaxed break-words">
              <Link
                href={`/${post.author.username}`}
                className="font-semibold hover:underline mr-1.5"
              >
                {post.author.username}
              </Link>
              <RichText text={post.caption} />
            </p>
          )
        )}

        {/* Comments Link */}
        {post.commentCount > 0 && (
          <button
            type="button"
            onClick={() => onOpenDetail(post)}
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
          >
            {dict.post.viewAllComments.replace(
              "{count}",
              String(post.commentCount)
            )}
          </button>
        )}

        {/* Quick Comment Input */}
        {user && (
          <form
            onSubmit={handleQuickComment}
            className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80"
          >
            <input
              type="text"
              value={quickComment}
              onChange={(e) => setQuickComment(e.target.value)}
              maxLength={1000}
              placeholder={dict.post.addCommentPlaceholder}
              className="flex-1 bg-transparent text-sm placeholder:text-zinc-400 focus:outline-none"
            />
            {quickComment.trim() && (
              <button
                type="submit"
                disabled={postingComment}
                className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700"
              >
                {dict.post.publish}
              </button>
            )}
          </form>
        )}
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="POST"
        postId={post.id}
        targetUserId={post.author.id}
      />
    </article>
  );
}
