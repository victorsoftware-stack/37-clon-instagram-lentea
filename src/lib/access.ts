import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { blocks, follows, type User } from "@/db/schema";
import type { SafeUser } from "./auth";

export async function isBlockedEitherWay(
  userA: string | null | undefined,
  userB: string | null | undefined
): Promise<boolean> {
  if (!userA || !userB || userA === userB) return false;
  const rows = await db
    .select({ blockerId: blocks.blockerId })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, userA), eq(blocks.blockedId, userB)),
        and(eq(blocks.blockerId, userB), eq(blocks.blockedId, userA))
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function getBlockedUserIds(
  viewerId: string | null | undefined
): Promise<string[]> {
  if (!viewerId) return [];
  const rows = await db
    .select({
      blockerId: blocks.blockerId,
      blockedId: blocks.blockedId,
    })
    .from(blocks)
    .where(
      or(eq(blocks.blockerId, viewerId), eq(blocks.blockedId, viewerId))
    );

  const ids = new Set<string>();
  for (const r of rows) {
    if (r.blockerId !== viewerId) ids.add(r.blockerId);
    if (r.blockedId !== viewerId) ids.add(r.blockedId);
  }
  return Array.from(ids);
}

export async function getFollowStatus(
  followerId: string | null | undefined,
  followingId: string
): Promise<"NONE" | "PENDING" | "ACCEPTED"> {
  if (!followerId || followerId === followingId) return "NONE";
  const rows = await db
    .select({ status: follows.status })
    .from(follows)
    .where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followingId, followingId)
      )
    )
    .limit(1);
  return rows[0]?.status ?? "NONE";
}

export async function canViewUserContent(
  viewer: SafeUser | null,
  targetUser: Pick<User, "id" | "isPrivate" | "isSuspended">
): Promise<boolean> {
  if (targetUser.isSuspended) {
    return viewer?.role === "ADMIN" || viewer?.role === "MODERATOR";
  }
  if (viewer && viewer.id === targetUser.id) return true;
  if (viewer && (await isBlockedEitherWay(viewer.id, targetUser.id))) {
    return false;
  }
  if (!targetUser.isPrivate) return true;
  if (!viewer) return false;
  const status = await getFollowStatus(viewer.id, targetUser.id);
  return status === "ACCEPTED";
}

export function isModerator(user: SafeUser | null): boolean {
  return Boolean(user && (user.role === "ADMIN" || user.role === "MODERATOR"));
}

export function canMutateContent(
  viewer: SafeUser | null,
  authorId: string,
  allowModerator = true
): boolean {
  if (!viewer) return false;
  if (viewer.id === authorId) return true;
  if (allowModerator && isModerator(viewer)) return true;
  return false;
}
