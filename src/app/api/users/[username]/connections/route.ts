import { NextResponse } from "next/server";
import { and, desc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { follows, users } from "@/db/schema";
import { canViewUserContent, getBlockedUserIds } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") === "following" ? "following" : "followers";
  const normalized = username.toLowerCase().replace(/^@/, "");

  const viewer = await getCurrentUser();
  const targetRows = await db
    .select()
    .from(users)
    .where(eq(users.username, normalized))
    .limit(1);

  const target = targetRows[0];
  if (!target || !(await canViewUserContent(viewer, target))) {
    return NextResponse.json({ error: "Forbidden or not found" }, { status: 404 });
  }

  const blockedIds = await getBlockedUserIds(viewer?.id);

  if (type === "followers") {
    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
      })
      .from(follows)
      .innerJoin(users, eq(follows.followerId, users.id))
      .where(
        and(
          eq(follows.followingId, target.id),
          eq(follows.status, "ACCEPTED"),
          eq(users.isSuspended, false),
          blockedIds.length > 0 ? notInArray(users.id, blockedIds) : undefined
        )
      )
      .orderBy(desc(follows.createdAt))
      .limit(100);
    return NextResponse.json({ users: rows });
  }

  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      isPrivate: users.isPrivate,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followingId, users.id))
    .where(
      and(
        eq(follows.followerId, target.id),
        eq(follows.status, "ACCEPTED"),
        eq(users.isSuspended, false),
        blockedIds.length > 0 ? notInArray(users.id, blockedIds) : undefined
      )
    )
    .orderBy(desc(follows.createdAt))
    .limit(100);
  return NextResponse.json({ users: rows });
}
