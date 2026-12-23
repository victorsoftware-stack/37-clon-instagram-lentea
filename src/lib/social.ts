import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  comments,
  hashtags,
  likes,
  notifications,
  postHashtags,
  postMedia,
  posts,
  savedPosts,
  users,
  type Post,
} from "@/db/schema";
import { isBlockedEitherWay } from "./access";
import { extractHashtags, extractMentions } from "./validation";

export interface EnrichedPost {
  id: string;
  caption: string;
  location: string | null;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isPrivate: boolean;
    role: "USER" | "MODERATOR" | "ADMIN";
  };
  media: Array<{
    id: string;
    url: string;
    altText: string;
    position: number;
    aspectRatio: string;
    width: number;
    height: number;
  }>;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
}

export async function syncPostHashtags(
  postId: string,
  caption: string
): Promise<string[]> {
  const tags = extractHashtags(caption);

  await db.delete(postHashtags).where(eq(postHashtags.postId, postId));
  if (tags.length === 0) return [];

  for (const tag of tags) {
    await db
      .insert(hashtags)
      .values({ name: tag })
      .onConflictDoNothing({ target: hashtags.name });
  }

  const tagRows = await db
    .select()
    .from(hashtags)
    .where(inArray(hashtags.name, tags));

  if (tagRows.length > 0) {
    await db
      .insert(postHashtags)
      .values(tagRows.map((t) => ({ postId, hashtagId: t.id })))
      .onConflictDoNothing();
  }

  return tags;
}

export async function createNotification(params: {
  recipientId: string;
  actorId: string;
  type:
    | "FOLLOW"
    | "FOLLOW_REQUEST"
    | "FOLLOW_ACCEPTED"
    | "LIKE"
    | "COMMENT"
    | "REPLY"
    | "MENTION";
  postId?: string | null;
  commentId?: string | null;
}): Promise<void> {
  if (params.recipientId === params.actorId) return;
  if (await isBlockedEitherWay(params.recipientId, params.actorId)) return;

  await db.insert(notifications).values({
    recipientId: params.recipientId,
    actorId: params.actorId,
    type: params.type,
    postId: params.postId ?? null,
    commentId: params.commentId ?? null,
  });
}

export async function createMentionNotifications(
  actorId: string,
  text: string,
  postId: string,
  commentId?: string
): Promise<void> {
  const mentionedUsernames = extractMentions(text);
  if (mentionedUsernames.length === 0) return;

  const mentionedUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.username, mentionedUsernames));

  for (const u of mentionedUsers) {
    await createNotification({
      recipientId: u.id,
      actorId,
      type: "MENTION",
      postId,
      commentId,
    });
  }
}

export async function enrichPosts(
  rawPosts: Post[],
  viewerId: string | null
): Promise<EnrichedPost[]> {
  if (rawPosts.length === 0) return [];

  const postIds = rawPosts.map((p) => p.id);
  const authorIds = Array.from(new Set(rawPosts.map((p) => p.authorId)));

  const [
    authorRows,
    mediaRows,
    likeCountRows,
    commentCountRows,
    viewerLikes,
    viewerSaves,
  ] = await Promise.all([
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
      .where(inArray(users.id, authorIds)),
    db
      .select()
      .from(postMedia)
      .where(inArray(postMedia.postId, postIds))
      .orderBy(asc(postMedia.position)),
    db
      .select({
        postId: likes.postId,
        count: sql<number>`count(*)::int`,
      })
      .from(likes)
      .where(inArray(likes.postId, postIds))
      .groupBy(likes.postId),
    db
      .select({
        postId: comments.postId,
        count: sql<number>`count(*)::int`,
      })
      .from(comments)
      .where(inArray(comments.postId, postIds))
      .groupBy(comments.postId),
    viewerId
      ? db
          .select({ postId: likes.postId })
          .from(likes)
          .where(and(eq(likes.userId, viewerId), inArray(likes.postId, postIds)))
      : Promise.resolve([]),
    viewerId
      ? db
          .select({ postId: savedPosts.postId })
          .from(savedPosts)
          .where(
            and(
              eq(savedPosts.userId, viewerId),
              inArray(savedPosts.postId, postIds)
            )
          )
      : Promise.resolve([]),
  ]);

  const authorMap = new Map(authorRows.map((a) => [a.id, a]));
  const mediaMap = new Map<string, EnrichedPost["media"]>();
  for (const m of mediaRows) {
    const arr = mediaMap.get(m.postId) ?? [];
    arr.push({
      id: m.id,
      url: m.url,
      altText: m.altText,
      position: m.position,
      aspectRatio: m.aspectRatio,
      width: m.width,
      height: m.height,
    });
    mediaMap.set(m.postId, arr);
  }
  const likeCountMap = new Map(likeCountRows.map((r) => [r.postId, r.count]));
  const commentCountMap = new Map(
    commentCountRows.map((r) => [r.postId, r.count])
  );
  const likedSet = new Set(viewerLikes.map((r) => r.postId));
  const savedSet = new Set(viewerSaves.map((r) => r.postId));

  return rawPosts
    .map((p) => {
      const author = authorMap.get(p.authorId);
      if (!author) return null;
      return {
        id: p.id,
        caption: p.caption,
        location: p.location,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        author,
        media: mediaMap.get(p.id) ?? [],
        likeCount: likeCountMap.get(p.id) ?? 0,
        commentCount: commentCountMap.get(p.id) ?? 0,
        likedByMe: likedSet.has(p.id),
        savedByMe: savedSet.has(p.id),
      };
    })
    .filter((p): p is EnrichedPost => p !== null);
}

export async function getTrendingHashtags(limit = 10) {
  const rows = await db
    .select({
      name: hashtags.name,
      count: sql<number>`count(${postHashtags.postId})::int`,
    })
    .from(hashtags)
    .innerJoin(postHashtags, eq(hashtags.id, postHashtags.hashtagId))
    .innerJoin(posts, eq(postHashtags.postId, posts.id))
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(and(eq(users.isPrivate, false), eq(users.isSuspended, false)))
    .groupBy(hashtags.id, hashtags.name)
    .orderBy(desc(sql`count(${postHashtags.postId})`))
    .limit(limit);

  return rows;
}
