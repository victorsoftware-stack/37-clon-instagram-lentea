import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, posts, reports, users } from "@/db/schema";
import { isModerator } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { resolveReportSchema } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isModerator(viewer)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = resolveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const existing = await db
    .select()
    .from(reports)
    .where(eq(reports.id, id))
    .limit(1);
  const report = existing[0];
  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  const { action } = parsed.data;

  if (action === "REMOVE_CONTENT") {
    if (report.postId) {
      await db.delete(posts).where(eq(posts.id, report.postId));
    }
    if (report.commentId) {
      await db.delete(comments).where(eq(comments.id, report.commentId));
    }
  } else if (action === "SUSPEND_USER" && report.targetUserId) {
    // Prevent suspending ADMIN accounts
    const target = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, report.targetUserId))
      .limit(1);
    if (target[0] && target[0].role !== "ADMIN") {
      await db
        .update(users)
        .set({ isSuspended: true, updatedAt: new Date() })
        .where(eq(users.id, report.targetUserId));
    }
  }

  const newStatus = action === "DISMISS" ? "DISMISSED" : "RESOLVED";
  const [updated] = await db
    .update(reports)
    .set({
      status: newStatus,
      reviewedById: viewer.id,
      resolvedAt: new Date(),
    })
    .where(eq(reports.id, id))
    .returning();

  return NextResponse.json({ report: updated });
}
