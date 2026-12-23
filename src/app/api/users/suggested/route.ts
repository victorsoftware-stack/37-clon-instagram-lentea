import { NextResponse } from "next/server";
import { and, desc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { follows, users } from "@/db/schema";
import { getBlockedUserIds } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const viewer = await getCurrentUser();
  const blockedIds = await getBlockedUserIds(viewer?.id);

  let excludeIds = [...blockedIds];
  if (viewer) {
    excludeIds.push(viewer.id);
    const following = await db
      .select({ followingId: follows.followingId })
      .from(follows)
      .where(eq(follows.followerId, viewer.id));
    excludeIds = [...excludeIds, ...following.map((f) => f.followingId)];
  }

  const suggested = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      isPrivate: users.isPrivate,
      role: users.role,
    })
    .from(users)
    .where(
      and(
        eq(users.isSuspended, false),
        excludeIds.length > 0 ? notInArray(users.id, excludeIds) : undefined
      )
    )
    .orderBy(desc(users.createdAt))
    .limit(6);

  return NextResponse.json({ users: suggested });
}
