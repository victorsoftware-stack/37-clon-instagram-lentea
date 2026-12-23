"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Avatar } from "./Avatar";
import { useApp } from "./AppProviders";

interface ConnectionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export function ConnectionsModal({
  open,
  username,
  type,
  onClose,
}: {
  open: boolean;
  username: string;
  type: "followers" | "following";
  onClose: () => void;
}) {
  const { dict } = useApp();
  const [users, setUsers] = useState<ConnectionUser[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(
      `/api/users/${encodeURIComponent(username)}/connections?type=${type}`,
      { cache: "no-store" }
    )
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((d: { users?: ConnectionUser[] }) => setUsers(d.users ?? []))
      .finally(() => setLoading(false));
  }, [open, username, type]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[75vh] flex flex-col rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <h3 className="font-semibold capitalize">
            {type === "followers" ? dict.profile.followers : dict.profile.following}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-3 space-y-1">
          {loading ? (
            <p className="text-center py-8 text-sm text-zinc-500">
              {dict.feed.loading}
            </p>
          ) : users.length === 0 ? (
            <p className="text-center py-8 text-sm text-zinc-500">
              {dict.explore.noResults}
            </p>
          ) : (
            users.map((u) => (
              <Link
                key={u.id}
                href={`/${u.username}`}
                onClick={onClose}
                className="flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Avatar src={u.avatarUrl} username={u.username} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">@{u.username}</p>
                  <p className="text-xs text-zinc-500 truncate">
                    {u.displayName}
                  </p>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
