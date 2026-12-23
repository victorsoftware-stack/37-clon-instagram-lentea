import { NextResponse } from "next/server";
import { and, desc, eq, inArray, lt, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  follows,
  hashtags,
  postHashtags,
  postMedia,
  posts,
  savedPosts,
  users,
} from "@/db/schema";
import { getBlockedUserIds } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createMentionNotifications,
  enrichPosts,
  syncPostHashtags,
} from "@/lib/social";
import {
  createPostSchema,
  decodeCursor,
  encodeCursor,
} from "@/lib/validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "feed";
  const tag = searchParams.get("tag")?.toLowerCase().replace(/^#/, "");
  const limitParam = Number(searchParams.get("limit") || "10");
  const limit = Math.min(Math.max(Number.isFinite(limitParam) ? limitParam : 10, 1), 30);
  const cursor = decodeCursor(searchParams.get("cursor"));

  const viewer = await getCurrentUser();
  const blockedIds = await getBlockedUserIds(viewer?.id);

  const cursorCondition = cursor
    ? or(
        lt(posts.createdAt, cursor.createdAt),
        and(eq(posts.createdAt, cursor.createdAt), lt(posts.id, cursor.id))
      )
    : undefined;

  let rawPosts: Array<typeof posts.$inferSelect> = [];
  let isFallbackExplore = false;

  if (mode === "saved") {
    if (!viewer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rows = await db
      .select({ post: posts })
      .from(savedPosts)
      .innerJoin(posts, eq(savedPosts.postId, posts.id))
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(
        and(
          eq(savedPosts.userId, viewer.id),
          eq(users.isSuspended, false),
          blockedIds.length > 0
            ? notInArray(posts.authorId, blockedIds)
            : undefined,
          cursorCondition
        )
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(limit + 1);
    rawPosts = rows.map((r) => r.post);
  } else if (mode === "hashtag" && tag) {
    const tagRow = await db
      .select()
      .from(hashtags)
      .where(eq(hashtags.name, tag))
      .limit(1);

    if (!tagRow[0]) {
      return NextResponse.json({
        items: [],
        nextCursor: null,
        tag,
        totalCount: 0,
      });
    }

    const followingIds = viewer
      ? (
          await db
            .select({ followingId: follows.followingId })
            .from(follows)
            .where(
              and(
                eq(follows.followerId, viewer.id),
                eq(follows.status, "ACCEPTED")
              )
            )
        ).map((r) => r.followingId)
      : [];

    const visibilityCond = viewer
      ? or(
          eq(users.isPrivate, false),
          eq(users.id, viewer.id),
          followingIds.length > 0 ? inArray(users.id, followingIds) : sql`false`
        )
      : eq(users.isPrivate, false);

    const rows = await db
      .select({ post: posts })
      .from(postHashtags)
      .innerJoin(posts, eq(postHashtags.postId, posts.id))
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(
        and(
          eq(postHashtags.hashtagId, tagRow[0].id),
          eq(users.isSuspended, false),
          visibilityCond,
          blockedIds.length > 0
            ? notInArray(posts.authorId, blockedIds)
            : undefined,
          cursorCondition
        )
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(limit + 1);

    rawPosts = rows.map((r) => r.post);
  } else if (mode === "feed" && viewer) {
    const followingRows = await db
      .select({ followingId: follows.followingId })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, viewer.id),
          eq(follows.status, "ACCEPTED")
        )
      );

    const feedAuthorIds = [
      viewer.id,
      ...followingRows
        .map((r) => r.followingId)
        .filter((id) => !blockedIds.includes(id)),
    ];

    const rows = await db
      .select({ post: posts })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(
        and(
          inArray(posts.authorId, feedAuthorIds),
          eq(users.isSuspended, false),
          cursorCondition
        )
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(limit + 1);

    rawPosts = rows.map((r) => r.post);

    // If user follows nobody and has no posts on page 1, fallback to public explore
    if (rawPosts.length === 0 && !cursor && followingRows.length === 0) {
      isFallbackExplore = true;
      const fallbackRows = await db
        .select({ post: posts })
        .from(posts)
        .innerJoin(users, eq(posts.authorId, users.id))
        .where(
          and(
            eq(users.isPrivate, false),
            eq(users.isSuspended, false),
            blockedIds.length > 0
              ? notInArray(posts.authorId, blockedIds)
              : undefined
          )
        )
        .orderBy(desc(posts.createdAt), desc(posts.id))
        .limit(limit + 1);
      rawPosts = fallbackRows.map((r) => r.post);
    }
  } else {
    // Public explore feed (also default for unauthenticated visitors)
    const rows = await db
      .select({ post: posts })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(
        and(
          eq(users.isPrivate, false),
          eq(users.isSuspended, false),
          blockedIds.length > 0
            ? notInArray(posts.authorId, blockedIds)
            : undefined,
          cursorCondition
        )
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(limit + 1);
    rawPosts = rows.map((r) => r.post);
  }

  const hasMore = rawPosts.length > limit;
  const pagePosts = hasMore ? rawPosts.slice(0, limit) : rawPosts;
  const lastPost = pagePosts[pagePosts.length - 1];
  const nextCursor =
    hasMore && lastPost ? encodeCursor(lastPost.createdAt, lastPost.id) : null;

  const items = await enrichPosts(pagePosts, viewer?.id ?? null);

  return NextResponse.json({
    items,
    nextCursor,
    isFallbackExplore,
  });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`post:create:${user.id}`, 20, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many posts created. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { caption, location, media } = parsed.data;

  const [created] = await db
    .insert(posts)
    .values({
      authorId: user.id,
      caption,
      location: location || null,
    })
    .returning();

  await db.insert(postMedia).values(
    media.map((m, idx) => ({
      postId: created.id,
      url: m.url,
      storageKey: m.storageKey,
      altText: m.altText,
      position: idx,
      aspectRatio: m.aspectRatio,
      width: m.width,
      height: m.height,
    }))
  );

  await syncPostHashtags(created.id, caption);
  await createMentionNotifications(user.id, caption, created.id);

  const [enriched] = await enrichPosts([created], user.id);

  return NextResponse.json({ post: enriched }, { status: 201 });
}
