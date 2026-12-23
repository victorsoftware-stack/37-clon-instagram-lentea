"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Ban,
  Bookmark,
  ExternalLink,
  Flag,
  Grid3X3,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  MoreHorizontal,
  ShieldCheck,
} from "lucide-react";
import type { EnrichedPost } from "@/lib/social";
import { Avatar } from "@/components/Avatar";
import { ConnectionsModal } from "@/components/ConnectionsModal";
import { PostDetailModal } from "@/components/PostDetailModal";
import { ReportModal } from "@/components/ReportModal";
import { RichText } from "@/components/RichText";
import { useApp } from "@/components/AppProviders";

interface ProfileData {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  websiteUrl: string | null;
  isPrivate: boolean;
  role: "USER" | "MODERATOR" | "ADMIN";
  postCount: number;
  followersCount: number;
  followingCount: number;
  followStatus: "NONE" | "PENDING" | "ACCEPTED";
  isBlockedByMe: boolean;
  canViewContent: boolean;
  isOwner: boolean;
}

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username || "").toLowerCase();
  const { user, dict, feedVersion, showToast } = useApp();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [savedPosts, setSavedPosts] = useState<EnrichedPost[]>([]);
  const [activeTab, setActiveTab] = useState<"posts" | "saved">("posts");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedPost, setSelectedPost] = useState<EnrichedPost | null>(null);
  const [connectionsModal, setConnectionsModal] = useState<
    "followers" | "following" | null
  >(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}`, {
        cache: "no-store",
      });
      if (res.status === 404) {
        setNotFound(true);
        setProfile(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          profile: ProfileData;
          posts: EnrichedPost[];
        };
        setProfile(data.profile);
        setPosts(data.posts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile, feedVersion, user?.id]);

  useEffect(() => {
    if (activeTab === "saved" && profile?.isOwner) {
      fetch("/api/posts?mode=saved&limit=36", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((d: { items?: EnrichedPost[] }) => setSavedPosts(d.items ?? []));
    }
  }, [activeTab, profile?.isOwner]);

  async function handleFollowToggle() {
    if (!user || !profile) return;
    const res = await fetch(
      `/api/users/${encodeURIComponent(profile.username)}/follow`,
      { method: "POST" }
    );
    if (res.ok) {
      void loadProfile();
    }
  }

  async function handleBlockToggle() {
    if (!user || !profile) return;
    setMenuOpen(false);
    const res = await fetch(
      `/api/users/${encodeURIComponent(profile.username)}/block`,
      { method: "POST" }
    );
    if (res.ok) {
      showToast(
        profile.isBlockedByMe
          ? `@${profile.username} unblocked`
          : dict.profile.blockedNotice
      );
      void loadProfile();
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        {dict.feed.loading}
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-14 text-center text-sm text-zinc-500">
        {dict.profile.userNotFound}
      </div>
    );
  }

  const displayedPosts = activeTab === "saved" ? savedPosts : posts;

  return (
    <div className="space-y-8">
      {/* Profile Header */}
      <section className="rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xs border border-zinc-200/80 dark:border-zinc-800 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-10">
          <Avatar
            src={profile.avatarUrl}
            username={profile.username}
            size="xl"
            ring={profile.canViewContent ? "unseen" : "seen"}
          />

          <div className="flex-1 min-w-0 text-center sm:text-left space-y-4">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <h1 className="text-xl font-bold flex items-center gap-1.5">
                {profile.username}
                {profile.isPrivate && (
                  <Lock className="w-4 h-4 text-zinc-500" />
                )}
                {(profile.role === "ADMIN" || profile.role === "MODERATOR") && (
                  <ShieldCheck className="w-4 h-4 text-sky-500" />
                )}
              </h1>

              {profile.isOwner ? (
                <Link
                  href="/settings"
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                >
                  {dict.profile.editProfile}
                </Link>
              ) : (
                user && (
                  <div className="flex items-center gap-2 relative">
                    {profile.isBlockedByMe ? (
                      <button
                        type="button"
                        onClick={() => void handleBlockToggle()}
                        className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-200 dark:bg-zinc-800"
                      >
                        {dict.profile.unblock}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleFollowToggle()}
                        data-testid="profile-follow-button"
                        className={`px-5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          profile.followStatus === "NONE"
                            ? "bg-sky-600 hover:bg-sky-700 text-white"
                            : "bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        }`}
                      >
                        {profile.followStatus === "ACCEPTED"
                          ? dict.profile.followingBtn
                          : profile.followStatus === "PENDING"
                            ? dict.profile.requested
                            : dict.profile.follow}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setMenuOpen((o) => !o)}
                      className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      aria-label="More options"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 top-9 w-44 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl py-1 z-20 text-sm">
                        <button
                          type="button"
                          onClick={() => {
                            setReportOpen(true);
                            setMenuOpen(false);
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-amber-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Flag className="w-4 h-4" />
                          {dict.moderation.reportTitle}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleBlockToggle()}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Ban className="w-4 h-4" />
                          {profile.isBlockedByMe
                            ? dict.profile.unblock
                            : dict.post.blockUser}
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            {/* Stats */}
            <div className="flex items-center justify-center sm:justify-start gap-6 text-sm">
              <div>
                <span className="font-bold">{profile.postCount}</span>{" "}
                <span className="text-zinc-500">{dict.profile.posts}</span>
              </div>
              <button
                type="button"
                disabled={!profile.canViewContent}
                onClick={() => setConnectionsModal("followers")}
                className="hover:underline disabled:no-underline"
              >
                <span className="font-bold">{profile.followersCount}</span>{" "}
                <span className="text-zinc-500">{dict.profile.followers}</span>
              </button>
              <button
                type="button"
                disabled={!profile.canViewContent}
                onClick={() => setConnectionsModal("following")}
                className="hover:underline disabled:no-underline"
              >
                <span className="font-bold">{profile.followingCount}</span>{" "}
                <span className="text-zinc-500">{dict.profile.following}</span>
              </button>
            </div>

            {/* Bio & Safe HTTPS Website */}
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{profile.displayName}</p>
              {profile.bio && (
                <p className="text-zinc-700 dark:text-zinc-300 whitespace-pre-line">
                  <RichText text={profile.bio} />
                </p>
              )}
              {profile.websiteUrl &&
                profile.websiteUrl.startsWith("https://") && (
                  <a
                    href={profile.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {profile.websiteUrl.replace(/^https:\/\//, "")}
                  </a>
                )}
            </div>
          </div>
        </div>
      </section>

      {/* Blocked / Private Gate vs Grid */}
      {profile.isBlockedByMe ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
          <Ban className="w-10 h-10 mx-auto text-zinc-400" />
          <p className="text-sm text-zinc-500">{dict.profile.blockedNotice}</p>
        </div>
      ) : !profile.canViewContent ? (
        <div
          data-testid="private-account-notice"
          className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-2"
        >
          <div className="w-14 h-14 mx-auto rounded-full border-2 border-zinc-300 dark:border-zinc-700 flex items-center justify-center">
            <Lock className="w-6 h-6 text-zinc-500" />
          </div>
          <h2 className="font-bold text-base">{dict.profile.privateTitle}</h2>
          <p className="text-sm text-zinc-500 max-w-sm mx-auto">
            {dict.profile.privateDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Tabs */}
          <div className="flex items-center justify-center gap-8 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab("posts")}
              className={`flex items-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider border-t-2 -mt-px transition-colors ${
                activeTab === "posts"
                  ? "border-zinc-900 dark:border-white text-zinc-900 dark:text-white"
                  : "border-transparent text-zinc-500"
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
              {dict.profile.tabPosts}
            </button>
            {profile.isOwner && (
              <button
                type="button"
                onClick={() => setActiveTab("saved")}
                className={`flex items-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider border-t-2 -mt-px transition-colors ${
                  activeTab === "saved"
                    ? "border-zinc-900 dark:border-white text-zinc-900 dark:text-white"
                    : "border-transparent text-zinc-500"
                }`}
              >
                <Bookmark className="w-4 h-4" />
                {dict.profile.tabSaved}
              </button>
            )}
          </div>

          {displayedPosts.length === 0 ? (
            <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 p-12 text-center text-sm text-zinc-500">
              {activeTab === "saved"
                ? dict.profile.noSaved
                : profile.isOwner
                  ? dict.profile.noPostsOwn
                  : dict.profile.noPostsOther}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:gap-3">
              {displayedPosts.map((post) => (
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
        </div>
      )}

      <PostDetailModal
        post={selectedPost}
        onClose={() => setSelectedPost(null)}
        onUpdatePost={(updated) => {
          setPosts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          setSavedPosts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          setSelectedPost(updated);
        }}
      />

      <ConnectionsModal
        open={Boolean(connectionsModal)}
        username={profile.username}
        type={connectionsModal ?? "followers"}
        onClose={() => setConnectionsModal(null)}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="USER"
        targetUserId={profile.id}
      />
    </div>
  );
}
