"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react";
import { Avatar } from "./Avatar";
import { useApp } from "./AppProviders";
import { formatRelativeTime } from "@/lib/i18n";

interface StoryItem {
  id: string;
  mediaUrl: string;
  caption: string;
  createdAt: string;
  expiresAt: string;
  viewed: boolean;
}

interface StoryGroup {
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  hasUnseen: boolean;
  stories: StoryItem[];
}

export function StoriesBar() {
  const { user, dict, locale, openCreateModal, feedVersion } = useApp();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [activeGroupIdx, setActiveGroupIdx] = useState<number | null>(null);
  const [activeStoryIdx, setActiveStoryIdx] = useState(0);

  const loadStories = useCallback(async () => {
    try {
      const res = await fetch("/api/stories", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { groups: StoryGroup[] };
        setGroups(data.groups ?? []);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void loadStories();
  }, [loadStories, feedVersion]);

  const activeGroup =
    activeGroupIdx !== null ? groups[activeGroupIdx] ?? null : null;
  const activeStory = activeGroup?.stories[activeStoryIdx] ?? null;

  useEffect(() => {
    if (!activeStory || !user) return;
    if (!activeStory.viewed) {
      fetch(`/api/stories/${activeStory.id}/view`, { method: "POST" }).catch(
        () => {}
      );
      setGroups((prev) =>
        prev.map((g, gi) =>
          gi !== activeGroupIdx
            ? g
            : {
                ...g,
                stories: g.stories.map((s, si) =>
                  si === activeStoryIdx ? { ...s, viewed: true } : s
                ),
                hasUnseen: g.stories.some(
                  (s, si) => si !== activeStoryIdx && !s.viewed
                ),
              }
        )
      );
    }
  }, [activeStory, activeGroupIdx, activeStoryIdx, user]);

  function openGroup(idx: number) {
    setActiveGroupIdx(idx);
    setActiveStoryIdx(0);
  }

  function nextStory() {
    if (activeGroupIdx === null || !activeGroup) return;
    if (activeStoryIdx < activeGroup.stories.length - 1) {
      setActiveStoryIdx((i) => i + 1);
    } else if (activeGroupIdx < groups.length - 1) {
      setActiveGroupIdx((g) => (g !== null ? g + 1 : null));
      setActiveStoryIdx(0);
    } else {
      setActiveGroupIdx(null);
    }
  }

  function prevStory() {
    if (activeGroupIdx === null) return;
    if (activeStoryIdx > 0) {
      setActiveStoryIdx((i) => i - 1);
    } else if (activeGroupIdx > 0) {
      const prevGroup = groups[activeGroupIdx - 1];
      setActiveGroupIdx(activeGroupIdx - 1);
      setActiveStoryIdx(Math.max(0, prevGroup.stories.length - 1));
    }
  }

  async function deleteStory(storyId: string) {
    const res = await fetch(`/api/stories/${storyId}`, { method: "DELETE" });
    if (res.ok) {
      setActiveGroupIdx(null);
      void loadStories();
    }
  }

  if (groups.length === 0 && !user) return null;

  return (
    <>
      <section
        aria-label={dict.feed.stories}
        className="rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xs border border-zinc-200/80 dark:border-zinc-800 px-3 py-3.5"
      >
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
          {user && (
            <button
              type="button"
              onClick={() => openCreateModal("story")}
              className="flex flex-col items-center gap-1.5 shrink-0 group"
            >
              <div className="relative">
                <Avatar
                  src={user.avatarUrl}
                  username={user.username}
                  size="lg"
                  ring="seen"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-sky-500 text-white flex items-center justify-center ring-2 ring-white dark:ring-zinc-900 group-hover:scale-105 transition-transform">
                  <Plus className="w-3.5 h-3.5 stroke-[2.75]" />
                </span>
              </div>
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300 max-w-[72px] truncate">
                {dict.feed.yourStory}
              </span>
            </button>
          )}

          {groups.map((group, idx) => (
            <button
              key={group.author.id}
              type="button"
              onClick={() => openGroup(idx)}
              className="flex flex-col items-center gap-1.5 shrink-0 group"
            >
              <Avatar
                src={group.author.avatarUrl}
                username={group.author.username}
                size="lg"
                ring={group.hasUnseen ? "unseen" : "seen"}
                className="group-hover:scale-[1.03] transition-transform"
              />
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 max-w-[72px] truncate">
                {group.author.username}
              </span>
            </button>
          ))}
        </div>
      </section>

      {activeGroup && activeStory && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-2 sm:p-6"
          onClick={() => setActiveGroupIdx(null)}
        >
          <div
            className="relative w-full max-w-[420px] aspect-[9/16] max-h-[90vh] rounded-2xl overflow-hidden bg-zinc-950 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Progress bars */}
            <div className="absolute top-3 inset-x-3 z-20 flex gap-1">
              {activeGroup.stories.map((s, idx) => (
                <div
                  key={s.id}
                  className="h-0.5 flex-1 rounded-full bg-white/30 overflow-hidden"
                >
                  <div
                    className={`h-full bg-white transition-all ${
                      idx <= activeStoryIdx ? "w-full" : "w-0"
                    }`}
                  />
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="absolute top-6 inset-x-3 z-20 flex items-center justify-between text-white">
              <Link
                href={`/${activeGroup.author.username}`}
                onClick={() => setActiveGroupIdx(null)}
                className="flex items-center gap-2.5"
              >
                <Avatar
                  src={activeGroup.author.avatarUrl}
                  username={activeGroup.author.username}
                  size="sm"
                />
                <div className="leading-tight drop-shadow">
                  <p className="text-sm font-semibold">
                    {activeGroup.author.username}
                  </p>
                  <p className="text-[11px] text-white/80">
                    {formatRelativeTime(activeStory.createdAt, locale)}
                  </p>
                </div>
              </Link>
              <div className="flex items-center gap-1">
                {user &&
                  (user.id === activeGroup.author.id ||
                    user.role === "ADMIN" ||
                    user.role === "MODERATOR") && (
                    <button
                      type="button"
                      onClick={() => void deleteStory(activeStory.id)}
                      className="p-2 rounded-full bg-black/40 hover:bg-rose-600/80 transition-colors"
                      aria-label={dict.post.deletePost}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setActiveGroupIdx(null)}
                  className="p-2 rounded-full bg-black/40 hover:bg-black/60"
                  aria-label={dict.post.cancel}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeStory.mediaUrl}
              alt={activeStory.caption || activeGroup.author.username}
              className="w-full h-full object-cover"
            />

            {/* Tap navigation zones */}
            <button
              type="button"
              onClick={prevStory}
              aria-label="Previous story"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/40 text-white hover:bg-black/60"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={nextStory}
              aria-label="Next story"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/40 text-white hover:bg-black/60"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Caption */}
            {activeStory.caption && (
              <div className="absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 pt-12 text-white text-sm text-center">
                {activeStory.caption}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
