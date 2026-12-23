import { NextResponse } from "next/server";
import { and, asc, eq, gt, inArray, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { follows, stories, storyViews, users } from "@/db/schema";
import { getBlockedUserIds } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createStorySchema } from "@/lib/validation";

export async function GET() {
  const viewer = await getCurrentUser();
  const blockedIds = await getBlockedUserIds(viewer?.id);
  const now = new Date();

  let allowedAuthorIds: string[] | null = null;
  if (viewer) {
    const following = await db
      .select({ followingId: follows.followingId })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, viewer.id),
          eq(follows.status, "ACCEPTED")
        )
      );
    allowedAuthorIds = [
      viewer.id,
      ...following
        .map((f) => f.followingId)
        .filter((id) => !blockedIds.includes(id)),
    ];
  }

  const rows = await db
    .select({
      story: stories,
      author: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(stories)
    .innerJoin(users, eq(stories.authorId, users.id))
    .where(
      and(
        gt(stories.expiresAt, now),
        eq(users.isSuspended, false),
        allowedAuthorIds
          ? inArray(stories.authorId, allowedAuthorIds)
          : eq(users.isPrivate, false),
        blockedIds.length > 0
          ? notInArray(stories.authorId, blockedIds)
          : undefined
      )
    )
    .orderBy(asc(stories.createdAt));

  const storyIds = rows.map((r) => r.story.id);
  const viewedSet = new Set<string>();

  if (viewer && storyIds.length > 0) {
    const viewed = await db
      .select({ storyId: storyViews.storyId })
      .from(storyViews)
      .where(
        and(
          eq(storyViews.viewerId, viewer.id),
          inArray(storyViews.storyId, storyIds)
        )
      );
    for (const v of viewed) viewedSet.add(v.storyId);
  }

  const grouped = new Map<
    string,
    {
      author: {
        id: string;
        username: string;
        displayName: string;
        avatarUrl: string | null;
      };
      hasUnseen: boolean;
      stories: Array<{
        id: string;
        mediaUrl: string;
        caption: string;
        createdAt: string;
        expiresAt: string;
        viewed: boolean;
      }>;
    }
  >();

  for (const r of rows) {
    const viewed = viewedSet.has(r.story.id);
    const existing = grouped.get(r.author.id);
    const item = {
      id: r.story.id,
      mediaUrl: r.story.mediaUrl,
      caption: r.story.caption,
      createdAt: r.story.createdAt.toISOString(),
      expiresAt: r.story.expiresAt.toISOString(),
      viewed,
    };
    if (!existing) {
      grouped.set(r.author.id, {
        author: r.author,
        hasUnseen: !viewed,
        stories: [item],
      });
    } else {
      existing.stories.push(item);
      if (!viewed) existing.hasUnseen = true;
    }
  }

  // Place viewer's own story first if present
  const groups = Array.from(grouped.values()).sort((a, b) => {
    if (viewer && a.author.id === viewer.id) return -1;
    if (viewer && b.author.id === viewer.id) return 1;
    if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
    return 0;
  });

  return NextResponse.json({ groups });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`story:${user.id}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many stories created" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createStorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const [created] = await db
    .insert(stories)
    .values({
      authorId: user.id,
      mediaUrl: parsed.data.mediaUrl,
      storageKey: parsed.data.storageKey,
      caption: parsed.data.caption,
      expiresAt,
    })
    .returning();

  return NextResponse.json(
    {
      story: {
        id: created.id,
        mediaUrl: created.mediaUrl,
        caption: created.caption,
        createdAt: created.createdAt.toISOString(),
        expiresAt: created.expiresAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
