import { NextResponse } from "next/server";
import { desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { comments, posts, reports, users } from "@/db/schema";
import { isModerator } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isModerator(viewer)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await db
    .select()
    .from(reports)
    .orderBy(desc(reports.createdAt))
    .limit(100);

  const userIds = Array.from(
    new Set(
      rows
        .flatMap((r) => [r.reporterId, r.targetUserId, r.reviewedById])
        .filter((id): id is string => Boolean(id))
    )
  );
  const postIds = Array.from(
    new Set(rows.map((r) => r.postId).filter((id): id is string => Boolean(id)))
  );
  const commentIds = Array.from(
    new Set(
      rows.map((r) => r.commentId).filter((id): id is string => Boolean(id))
    )
  );

  const [userRows, postRows, commentRows] = await Promise.all([
    userIds.length > 0
      ? db
          .select({
            id: users.id,
            username: users.username,
            displayName: users.displayName,
            role: users.role,
            isSuspended: users.isSuspended,
          })
          .from(users)
          .where(inArray(users.id, userIds))
      : Promise.resolve([]),
    postIds.length > 0
      ? db
          .select({
            id: posts.id,
            caption: posts.caption,
            authorId: posts.authorId,
          })
          .from(posts)
          .where(inArray(posts.id, postIds))
      : Promise.resolve([]),
    commentIds.length > 0
      ? db
          .select({
            id: comments.id,
            content: comments.content,
            authorId: comments.authorId,
          })
          .from(comments)
          .where(inArray(comments.id, commentIds))
      : Promise.resolve([]),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const postMap = new Map(postRows.map((p) => [p.id, p]));
  const commentMap = new Map(commentRows.map((c) => [c.id, c]));

  return NextResponse.json({
    reports: rows.map((r) => ({
      id: r.id,
      targetType: r.targetType,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      reporter: userMap.get(r.reporterId) ?? null,
      targetUser: r.targetUserId ? userMap.get(r.targetUserId) ?? null : null,
      post: r.postId ? postMap.get(r.postId) ?? null : null,
      comment: r.commentId ? commentMap.get(r.commentId) ?? null : null,
    })),
  });
}
