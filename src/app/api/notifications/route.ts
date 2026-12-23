import { NextResponse } from "next/server";
import { and, desc, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { notifications, postMedia, users } from "@/db/schema";
import { getBlockedUserIds } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const blockedIds = await getBlockedUserIds(viewer.id);

  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      postId: notifications.postId,
      commentId: notifications.commentId,
      isRead: notifications.isRead,
      createdAt: notifications.createdAt,
      actor: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(notifications)
    .innerJoin(users, eq(notifications.actorId, users.id))
    .where(
      and(
        eq(notifications.recipientId, viewer.id),
        blockedIds.length > 0
          ? notInArray(notifications.actorId, blockedIds)
          : undefined
      )
    )
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  const postIds = Array.from(
    new Set(rows.map((r) => r.postId).filter((id): id is string => Boolean(id)))
  );
  const thumbMap = new Map<string, string>();
  if (postIds.length > 0) {
    const mediaRows = await db
      .select({ postId: postMedia.postId, url: postMedia.url })
      .from(postMedia)
      .where(and(inArray(postMedia.postId, postIds), eq(postMedia.position, 0)));
    for (const m of mediaRows) thumbMap.set(m.postId, m.url);
  }

  return NextResponse.json({
    notifications: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      postThumbnail: r.postId ? thumbMap.get(r.postId) ?? null : null,
    })),
  });
}
