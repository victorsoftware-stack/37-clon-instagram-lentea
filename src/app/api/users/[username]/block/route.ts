import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { blocks, follows, users } from "@/db/schema";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";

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

  const { username } = await context.params;
  const normalized = username.toLowerCase().replace(/^@/, "");

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.username, normalized))
    .limit(1);

  const target = rows[0];
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (target.id === viewer.id) {
    return NextResponse.json(
      { error: "Cannot block yourself" },
      { status: 400 }
    );
  }

  const existing = await db
    .select()
    .from(blocks)
    .where(
      and(eq(blocks.blockerId, viewer.id), eq(blocks.blockedId, target.id))
    )
    .limit(1);

  if (existing[0]) {
    await db
      .delete(blocks)
      .where(
        and(eq(blocks.blockerId, viewer.id), eq(blocks.blockedId, target.id))
      );
    return NextResponse.json({ blocked: false });
  }

  await db
    .insert(blocks)
    .values({ blockerId: viewer.id, blockedId: target.id })
    .onConflictDoNothing();

  // Remove any follow relationship in either direction
  await db
    .delete(follows)
    .where(
      or(
        and(
          eq(follows.followerId, viewer.id),
          eq(follows.followingId, target.id)
        ),
        and(
          eq(follows.followerId, target.id),
          eq(follows.followingId, viewer.id)
        )
      )
    );

  return NextResponse.json({ blocked: true }, { status: 201 });
}
