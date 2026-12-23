import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { follows } from "@/db/schema";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { createNotification } from "@/lib/social";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: { params: Promise<{ followerId: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { followerId } = await context.params;
  if (!UUID_REGEX.test(followerId)) {
    return NextResponse.json({ error: "Invalid followerId" }, { status: 400 });
  }

  let action: "ACCEPT" | "DECLINE" = "ACCEPT";
  try {
    const body = (await request.json()) as { action?: string };
    if (body?.action === "DECLINE") action = "DECLINE";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const existing = await db
    .select()
    .from(follows)
    .where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followingId, viewer.id),
        eq(follows.status, "PENDING")
      )
    )
    .limit(1);

  if (!existing[0]) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  if (action === "ACCEPT") {
    await db
      .update(follows)
      .set({ status: "ACCEPTED" })
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followingId, viewer.id)
        )
      );

    await createNotification({
      recipientId: followerId,
      actorId: viewer.id,
      type: "FOLLOW_ACCEPTED",
    });

    return NextResponse.json({ status: "ACCEPTED" });
  }

  await db
    .delete(follows)
    .where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followingId, viewer.id)
      )
    );

  return NextResponse.json({ status: "DECLINED" });
}
