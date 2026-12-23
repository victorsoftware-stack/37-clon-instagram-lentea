"use client";

import React, { useState } from "react";
import { X, Flag } from "lucide-react";
import { useApp } from "./AppProviders";

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: "POST" | "COMMENT" | "USER";
  postId?: string;
  commentId?: string;
  targetUserId?: string;
}

export function ReportModal({
  open,
  onClose,
  targetType,
  postId,
  commentId,
  targetUserId,
}: ReportModalProps) {
  const { dict, showToast } = useApp();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          postId,
          commentId,
          targetUserId,
          reason: reason.trim(),
        }),
      });
      if (res.ok) {
        showToast(dict.moderation.reportSent);
        setReason("");
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-semibold">
            <Flag className="w-4 h-4 text-rose-500" />
            <span>{dict.moderation.reportTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label={dict.post.cancel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            required
            minLength={3}
            maxLength={500}
            placeholder={dict.moderation.reportPlaceholder}
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/50"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {dict.post.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || reason.trim().length < 3}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
            >
              {dict.moderation.submitReport}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
