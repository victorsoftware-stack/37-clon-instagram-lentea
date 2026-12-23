import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { follows, notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, unreadNotifications: 0, pendingRequests: 0 });
  }

  const [unreadRows, pendingRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientId, user.id),
          eq(notifications.isRead, false)
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(follows)
      .where(
        and(eq(follows.followingId, user.id), eq(follows.status, "PENDING"))
      ),
  ]);

  return NextResponse.json({
    user,
    unreadNotifications: unreadRows[0]?.count ?? 0,
    pendingRequests: pendingRows[0]?.count ?? 0,
  });
}
