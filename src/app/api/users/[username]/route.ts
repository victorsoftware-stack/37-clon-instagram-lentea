import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { blocks, follows, posts, users } from "@/db/schema";
import {
  canViewUserContent,
  getFollowStatus,
  isBlockedEitherWay,
} from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { enrichPosts } from "@/lib/social";

export async function GET(
  _request: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const normalized = username.toLowerCase().replace(/^@/, "");
  const viewer = await getCurrentUser();

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.username, normalized))
    .limit(1);

  const target = rows[0];
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (
    target.isSuspended &&
    viewer?.role !== "ADMIN" &&
    viewer?.role !== "MODERATOR"
  ) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Bidirectional block check: if blocked by target, return 404; if viewer blocked target, return minimal blocked state
  if (viewer && viewer.id !== target.id) {
    const blockedByTarget = await db
      .select({ blockerId: blocks.blockerId })
      .from(blocks)
      .where(
        and(eq(blocks.blockerId, target.id), eq(blocks.blockedId, viewer.id))
      )
      .limit(1);
    if (blockedByTarget.length > 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
  }

  const blockedEither = await isBlockedEitherWay(viewer?.id, target.id);
  const canView = !blockedEither && (await canViewUserContent(viewer, target));
  const followStatus = await getFollowStatus(viewer?.id, target.id);

  const [postCountRow, followersCountRow, followingCountRow] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(posts)
      .where(eq(posts.authorId, target.id)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(follows)
      .where(
        and(eq(follows.followingId, target.id), eq(follows.status, "ACCEPTED"))
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(follows)
      .where(
        and(eq(follows.followerId, target.id), eq(follows.status, "ACCEPTED"))
      ),
  ]);

  let userPosts: Awaited<ReturnType<typeof enrichPosts>> = [];
  if (canView) {
    const rawPosts = await db
      .select()
      .from(posts)
      .where(eq(posts.authorId, target.id))
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(36);
    userPosts = await enrichPosts(rawPosts, viewer?.id ?? null);
  }

  return NextResponse.json({
    profile: {
      id: target.id,
      username: target.username,
      displayName: target.displayName,
      bio: target.bio,
      avatarUrl: target.avatarUrl,
      websiteUrl: target.websiteUrl,
      isPrivate: target.isPrivate,
      role: target.role,
      isSuspended: target.isSuspended,
      createdAt: target.createdAt.toISOString(),
      postCount: postCountRow[0]?.count ?? 0,
      followersCount: followersCountRow[0]?.count ?? 0,
      followingCount: followingCountRow[0]?.count ?? 0,
      followStatus,
      isBlockedByMe: blockedEither,
      canViewContent: canView,
      isOwner: viewer?.id === target.id,
    },
    posts: userPosts,
  });
}
