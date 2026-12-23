import { NextResponse } from "next/server";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createReportSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`report:${viewer.id}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reports submitted" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const { targetType, postId, commentId, targetUserId, reason } = parsed.data;
  if (
    (targetType === "POST" && !postId) ||
    (targetType === "COMMENT" && !commentId) ||
    (targetType === "USER" && !targetUserId)
  ) {
    return NextResponse.json(
      { error: "Missing target reference for report" },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(reports)
    .values({
      reporterId: viewer.id,
      targetType,
      postId: postId ?? null,
      commentId: commentId ?? null,
      targetUserId: targetUserId ?? null,
      reason,
      status: "OPEN",
    })
    .returning();

  return NextResponse.json({ report: created }, { status: 201 });
}
