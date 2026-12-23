import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { follows, users } from "@/db/schema";
import { isBlockedEitherWay } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createNotification } from "@/lib/social";

export async function POST(
  request: Request,
  context: { params: Promise<{ username: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`follow:${viewer.id}`, 60, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many follow actions. Please wait." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { username } = await context.params;
  const normalized = username.toLowerCase().replace(/^@/, "");

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.username, normalized))
    .limit(1);

  const target = rows[0];
  if (!target || target.isSuspended) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (target.id === viewer.id) {
    return NextResponse.json(
      { error: "Cannot follow yourself" },
      { status: 400 }
    );
  }

  if (await isBlockedEitherWay(viewer.id, target.id)) {
    return NextResponse.json({ error: "Action not allowed" }, { status: 403 });
  }

  const existing = await db
    .select()
    .from(follows)
    .where(
      and(eq(follows.followerId, viewer.id), eq(follows.followingId, target.id))
    )
    .limit(1);

  if (existing[0]) {
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.followerId, viewer.id),
          eq(follows.followingId, target.id)
        )
      );
    return NextResponse.json({ status: "NONE" });
  }

  const status = target.isPrivate ? "PENDING" : "ACCEPTED";
  await db
    .insert(follows)
    .values({
      followerId: viewer.id,
      followingId: target.id,
      status,
    })
    .onConflictDoNothing();

  await createNotification({
    recipientId: target.id,
    actorId: viewer.id,
    type: status === "PENDING" ? "FOLLOW_REQUEST" : "FOLLOW",
  });

  return NextResponse.json({ status }, { status: 201 });
}
