import { NextResponse } from "next/server";
import { and, desc, eq, ilike, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { hashtags, postHashtags, posts, users } from "@/db/schema";
import { getBlockedUserIds } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { getTrendingHashtags } from "@/lib/social";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const viewer = await getCurrentUser();
  const blockedIds = await getBlockedUserIds(viewer?.id);

  if (!q) {
    const trending = await getTrendingHashtags(10);
    return NextResponse.json({ users: [], hashtags: [], trending });
  }

  const cleanTag = q.replace(/^#/, "");
  const cleanUser = q.replace(/^@/, "");
  const pattern = `%${cleanUser}%`;
  const tagPattern = `%${cleanTag}%`;

  const [matchedUsers, matchedHashtags] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
        role: users.role,
      })
      .from(users)
      .where(
        and(
          eq(users.isSuspended, false),
          or(ilike(users.username, pattern), ilike(users.displayName, pattern)),
          blockedIds.length > 0 ? notInArray(users.id, blockedIds) : undefined
        )
      )
      .limit(12),
    db
      .select({
        name: hashtags.name,
        count: sql<number>`count(${postHashtags.postId})::int`,
      })
      .from(hashtags)
      .leftJoin(postHashtags, eq(hashtags.id, postHashtags.hashtagId))
      .leftJoin(posts, eq(postHashtags.postId, posts.id))
      .where(ilike(hashtags.name, tagPattern))
      .groupBy(hashtags.id, hashtags.name)
      .orderBy(desc(sql`count(${postHashtags.postId})`))
      .limit(12),
  ]);

  return NextResponse.json({
    users: matchedUsers,
    hashtags: matchedHashtags,
  });
}
