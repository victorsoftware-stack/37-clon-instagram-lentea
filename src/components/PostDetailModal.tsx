"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { EnrichedPost } from "@/lib/social";
import { formatRelativeTime } from "@/lib/i18n";
import { Avatar } from "./Avatar";
import { RichText } from "./RichText";
import { ReportModal } from "./ReportModal";
import { useApp } from "./AppProviders";

interface CommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  content: string;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    role: string;
  };
}

export function PostDetailModal({
  post,
  onClose,
  onUpdatePost,
}: {
  post: EnrichedPost | null;
  onClose: () => void;
  onUpdatePost?: (updated: EnrichedPost) => void;
}) {
  const { user, dict, locale, showToast } = useApp();
  const [slideIdx, setSlideIdx] = useState(0);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [reportCommentId, setReportCommentId] = useState<string | null>(null);

  const loadComments = useCallback(async (postId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { comments: CommentItem[] };
        setComments(data.comments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (post) {
      setSlideIdx(0);
      setReplyTo(null);
      setText("");
      void loadComments(post.id);
    }
  }, [post, loadComments]);

  if (!post) return null;

  const topLevel = comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, CommentItem[]>();
  for (const c of comments) {
    if (c.parentId) {
      const arr = repliesByParent.get(c.parentId) ?? [];
      arr.push(c);
      repliesByParent.set(c.parentId, arr);
    }
  }

  async function handleLike() {
    if (!user || !post) return;
    const res = await fetch(`/api/posts/${post.id}/like`, { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { liked: boolean; likeCount: number };
      onUpdatePost?.({
        ...post,
        likedByMe: data.liked,
        likeCount: data.likeCount,
      });
    }
  }

  async function handleSave() {
    if (!user || !post) return;
    const res = await fetch(`/api/posts/${post.id}/save`, { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { saved: boolean };
      onUpdatePost?.({ ...post, savedByMe: data.saved });
    }
  }

  async function handleSubmitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !post || !text.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: text.trim(),
          parentId: replyTo?.id ?? null,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { comment: CommentItem };
        setComments((prev) => [...prev, data.comment]);
        setText("");
        setReplyTo(null);
        onUpdatePost?.({ ...post, commentCount: post.commentCount + 1 });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!post) return;
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (res.ok) {
      setComments((prev) =>
        prev.filter((c) => c.id !== commentId && c.parentId !== commentId)
      );
      onUpdatePost?.({
        ...post,
        commentCount: Math.max(0, post.commentCount - 1),
      });
    }
  }

  function renderComment(c: CommentItem, isReply = false) {
    const canDelete =
      user &&
      (user.id === c.author.id ||
        user.id === post!.author.id ||
        user.role === "ADMIN" ||
        user.role === "MODERATOR");

    return (
      <div
        key={c.id}
        className={`flex gap-2.5 group ${isReply ? "ml-9 mt-2.5" : "mt-3.5"}`}
      >
        <Link href={`/${c.author.username}`} onClick={onClose}>
          <Avatar src={c.author.avatarUrl} username={c.author.username} size="xs" />
        </Link>
        <div className="flex-1 min-w-0 text-sm">
          <div>
            <Link
              href={`/${c.author.username}`}
              onClick={onClose}
              className="font-semibold hover:underline mr-1.5"
            >
              {c.author.username}
            </Link>
            <RichText text={c.content} className="break-words" />
          </div>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-500">
            <span>{formatRelativeTime(c.createdAt, locale)}</span>
            {user && !isReply && (
              <button
                type="button"
                onClick={() =>
                  setReplyTo({ id: c.id, username: c.author.username })
                }
                className="font-semibold hover:text-zinc-900 dark:hover:text-zinc-200"
              >
                {dict.post.reply}
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => void handleDeleteComment(c.id)}
                className="opacity-70 hover:text-rose-500"
                aria-label="Delete comment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            {user && user.id !== c.author.id && (
              <button
                type="button"
                onClick={() => setReportCommentId(c.id)}
                className="opacity-0 group-hover:opacity-70 hover:text-rose-500 transition-opacity"
                aria-label={dict.post.reportComment}
              >
                <Flag className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 md:p-6"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={dict.post.cancel}
        className="fixed top-4 right-4 z-50 p-2 rounded-full bg-black/50 text-white hover:bg-black/75"
      >
        <X className="w-6 h-6" />
      </button>

      <div
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-2xl grid grid-cols-1 md:grid-cols-[1.2fr_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Media carousel */}
        <div className="relative bg-black flex items-center justify-center min-h-[280px] max-h-[50vh] md:max-h-[92vh]">
          {post.media[slideIdx] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.media[slideIdx].url}
              alt={post.media[slideIdx].altText || post.caption || post.author.username}
              className="w-full h-full object-contain max-h-[50vh] md:max-h-[90vh]"
            />
          )}
          {post.media.length > 1 && (
            <>
              {slideIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => i - 1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              {slideIdx < post.media.length - 1 && (
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => i + 1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 text-white hover:bg-black/80"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                {post.media.map((m, idx) => (
                  <span
                    key={m.id}
                    className={`w-1.5 h-1.5 rounded-full ${
                      idx === slideIdx ? "bg-white" : "bg-white/40"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Author, Caption & Comments */}
        <div className="flex flex-col max-h-[45vh] md:max-h-[92vh] border-t md:border-t-0 md:border-l border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
            <Link href={`/${post.author.username}`} onClick={onClose}>
              <Avatar
                src={post.author.avatarUrl}
                username={post.author.username}
                size="sm"
              />
            </Link>
            <div className="min-w-0">
              <Link
                href={`/${post.author.username}`}
                onClick={onClose}
                className="text-sm font-semibold hover:underline block truncate"
              >
                {post.author.username}
              </Link>
              {post.location && (
                <p className="text-xs text-zinc-500 truncate">{post.location}</p>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3">
            {post.caption && (
              <div className="flex gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-800/70">
                <Link href={`/${post.author.username}`} onClick={onClose}>
                  <Avatar
                    src={post.author.avatarUrl}
                    username={post.author.username}
                    size="xs"
                  />
                </Link>
                <div className="text-sm">
                  <Link
                    href={`/${post.author.username}`}
                    onClick={onClose}
                    className="font-semibold hover:underline mr-1.5"
                  >
                    {post.author.username}
                  </Link>
                  <RichText text={post.caption} />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    {formatRelativeTime(post.createdAt, locale)}
                  </p>
                </div>
              </div>
            )}

            {loading ? (
              <p className="text-center py-8 text-sm text-zinc-500">
                {dict.feed.loading}
              </p>
            ) : topLevel.length === 0 ? (
              <p className="text-center py-8 text-sm text-zinc-500">
                {dict.post.noCommentsYet}
              </p>
            ) : (
              topLevel.map((c) => (
                <div key={c.id}>
                  {renderComment(c, false)}
                  {(repliesByParent.get(c.id) ?? []).map((reply) =>
                    renderComment(reply, true)
                  )}
                </div>
              ))
            )}
          </div>

          <div className="border-t border-zinc-200 dark:border-zinc-800 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleLike()}
                  disabled={!user}
                  aria-label={dict.post.like}
                  className="hover:opacity-70 disabled:opacity-40"
                >
                  <Heart
                    className={`w-6 h-6 ${
                      post.likedByMe
                        ? "fill-rose-500 text-rose-500"
                        : "text-zinc-800 dark:text-zinc-100"
                    }`}
                  />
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
                  className="hover:opacity-70"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!user}
                aria-label={dict.post.save}
                className="hover:opacity-70 disabled:opacity-40"
              >
                <Bookmark
                  className={`w-6 h-6 ${
                    post.savedByMe ? "fill-current" : ""
                  }`}
                />
              </button>
            </div>
            <p className="text-sm font-semibold">
              {post.likeCount} {dict.post.likes}
            </p>
          </div>

          {user && (
            <form
              onSubmit={handleSubmitComment}
              className="border-t border-zinc-200 dark:border-zinc-800 px-4 py-2.5"
            >
              {replyTo && (
                <div className="flex items-center justify-between text-xs text-zinc-500 mb-1.5">
                  <span>
                    {dict.post.replyingTo.replace("{username}", replyTo.username)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="hover:text-zinc-900 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={1000}
                  placeholder={dict.post.addCommentPlaceholder}
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting || !text.trim()}
                  className="text-sm font-semibold text-sky-600 dark:text-sky-400 disabled:opacity-40"
                >
                  {dict.post.publish}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ReportModal
        open={Boolean(reportCommentId)}
        onClose={() => setReportCommentId(null)}
        targetType="COMMENT"
        commentId={reportCommentId ?? undefined}
      />
    </div>
  );
}
