import "dotenv/config";
import { describe, it, expect, afterAll } from "vitest";
import sharp from "sharp";
import { and, desc, eq, lt, or, sql } from "drizzle-orm";
import {
  detectImageTypeByMagicBytes,
  MAX_IMAGE_BYTES,
  validateAndSanitizeImage,
} from "@/lib/media-security";
import {
  decodeCursor,
  encodeCursor,
  extractHashtags,
  extractMentions,
  isValidSafeHttpsUrl,
} from "@/lib/validation";
import {
  createSession,
  deleteSessionByToken,
  getUserFromToken,
  hashPassword,
  toSafeUser,
  verifyPassword,
} from "@/lib/auth";
import {
  canMutateContent,
  canViewUserContent,
  getFollowStatus,
  isBlockedEitherWay,
} from "@/lib/access";
import { syncPostHashtags } from "@/lib/social";
import { db, closeDb } from "@/db";
import {
  blocks,
  follows,
  hashtags,
  likes,
  postHashtags,
  posts,
  savedPosts,
  users,
} from "@/db/schema";

describe("OWASP File Upload Hardening & Validation", () => {
  it("accepts valid JPEG, PNG, and WebP buffers and strips EXIF metadata", async () => {
    const pngBuf = await sharp({
      create: {
        width: 120,
        height: 120,
        channels: 3,
        background: { r: 240, g: 120, b: 80 },
      },
    })
      .png()
      .toBuffer();

    const jpegWithExif = await sharp(pngBuf)
      .jpeg()
      .withMetadata({
        exif: {
          IFD0: { Make: "SecretCamera", Copyright: "GPS-Test-Data" },
        },
      })
      .toBuffer();

    expect(detectImageTypeByMagicBytes(pngBuf)).toBe("png");
    expect(detectImageTypeByMagicBytes(jpegWithExif)).toBe("jpeg");

    const sanitized = await validateAndSanitizeImage(jpegWithExif);
    expect(sanitized.contentType).toBe("image/webp");
    expect(sanitized.filename).toMatch(/^[0-9a-f-]{36}\.webp$/i);
    expect(detectImageTypeByMagicBytes(sanitized.buffer)).toBe("webp");

    const metaAfter = await sharp(sanitized.buffer).metadata();
    expect(metaAfter.exif).toBeUndefined();
  });

  it("strictly rejects SVG, HTML XSS payloads, executables, and oversized files", async () => {
    const svgXss = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>'
    );
    const htmlPayload = Buffer.from("<!DOCTYPE html><script>alert(1)</script>");
    const randomBin = Buffer.from("MZ\x90\x00\x03\x00\x00\x00fake-exe-binary");
    const oversized = Buffer.alloc(MAX_IMAGE_BYTES + 10);

    expect(detectImageTypeByMagicBytes(svgXss)).toBeNull();
    expect(detectImageTypeByMagicBytes(htmlPayload)).toBeNull();
    expect(detectImageTypeByMagicBytes(randomBin)).toBeNull();

    await expect(validateAndSanitizeImage(svgXss)).rejects.toThrow(
      "INVALID_IMAGE_TYPE"
    );
    await expect(validateAndSanitizeImage(htmlPayload)).rejects.toThrow(
      "INVALID_IMAGE_TYPE"
    );
    await expect(validateAndSanitizeImage(oversized)).rejects.toThrow(
      "FILE_TOO_LARGE"
    );
  });

  it("enforces https:// only for profile website URLs (blocks javascript: and data:)", () => {
    expect(isValidSafeHttpsUrl("https://lentea.app")).toBe(true);
    expect(isValidSafeHttpsUrl("")).toBe(true);
    expect(isValidSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isValidSafeHttpsUrl("data:text/html,<script>alert(1)</script>")).toBe(
      false
    );
    expect(isValidSafeHttpsUrl("http://insecure.example.com")).toBe(false);
  });

  it("extracts normalized hashtags and mentions and encodes/decodes cursors", () => {
    const text = "Luz en #Fotografía #Atardecer con @Camila.Lens y @diego.nomada";
    expect(extractHashtags(text)).toEqual(["fotografia", "atardecer"]);
    expect(extractMentions(text)).toEqual(["camila.lens", "diego.nomada"]);

    const now = new Date("2026-12-20T12:00:00.000Z");
    const id = "11111111-1111-4111-8111-111111111111";
    const encoded = encodeCursor(now, id);
    const decoded = decodeCursor(encoded);
    expect(decoded?.id).toBe(id);
    expect(decoded?.createdAt.toISOString()).toBe(now.toISOString());
    expect(decodeCursor("not-valid-base64-json")).toBeNull();
  });
});

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("PostgreSQL Integration: Auth, Social Graph, Privacy, Idempotency & Cursor Feed", () => {
  const createdUserIds: string[] = [];

  afterAll(async () => {
    for (const id of createdUserIds) {
      await db.delete(users).where(eq(users.id, id));
    }
    await closeDb();
  });

  async function createTestUser(prefix: string, opts?: { isPrivate?: boolean; role?: "USER" | "MODERATOR" | "ADMIN" }) {
    const uniq = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const hash = await hashPassword("TestPass123!");
    const [u] = await db
      .insert(users)
      .values({
        username: uniq.slice(0, 28),
        email: `${uniq}@test.lentea.app`,
        passwordHash: hash,
        displayName: `Test ${prefix}`,
        isPrivate: opts?.isPrivate ?? false,
        role: opts?.role ?? "USER",
      })
      .returning();
    createdUserIds.push(u.id);
    return u;
  }

  it("creates, verifies, and revokes database sessions with bcrypt password hashing", async () => {
    const u = await createTestUser("auth");
    expect(await verifyPassword("TestPass123!", u.passwordHash)).toBe(true);
    expect(await verifyPassword("WrongPass!", u.passwordHash)).toBe(false);

    const session = await createSession(u.id);
    const loaded = await getUserFromToken(session.token);
    expect(loaded?.id).toBe(u.id);

    await deleteSessionByToken(session.token);
    const afterLogout = await getUserFromToken(session.token);
    expect(afterLogout).toBeNull();
  });

  it("enforces private account visibility, follow request approval, and bidirectional blocking", async () => {
    const viewer = await createTestUser("viewer");
    const privateUser = await createTestUser("priv", { isPrivate: true });
    const safeViewer = toSafeUser(viewer);
    const safePrivate = toSafeUser(privateUser);

    // Initially cannot view private account
    expect(await canViewUserContent(safeViewer, privateUser)).toBe(false);
    expect(await canViewUserContent(null, privateUser)).toBe(false);

    // Pending request still cannot view
    await db.insert(follows).values({
      followerId: viewer.id,
      followingId: privateUser.id,
      status: "PENDING",
    });
    expect(await getFollowStatus(viewer.id, privateUser.id)).toBe("PENDING");
    expect(await canViewUserContent(safeViewer, privateUser)).toBe(false);

    // Accepting request grants access
    await db
      .update(follows)
      .set({ status: "ACCEPTED" })
      .where(
        and(
          eq(follows.followerId, viewer.id),
          eq(follows.followingId, privateUser.id)
        )
      );
    expect(await canViewUserContent(safeViewer, privateUser)).toBe(true);

    // Bidirectional block revokes visibility in both directions
    await db.insert(blocks).values({
      blockerId: privateUser.id,
      blockedId: viewer.id,
    });
    expect(await isBlockedEitherWay(viewer.id, privateUser.id)).toBe(true);
    expect(await canViewUserContent(safeViewer, privateUser)).toBe(false);
    expect(await canViewUserContent(safePrivate, viewer)).toBe(false);
  });

  it("keeps likes & bookmarks idempotent, links hashtags, paginates by cursor without duplicates, and enforces RBAC", async () => {
    const author = await createTestUser("author");
    const otherUser = await createTestUser("other");
    const modUser = await createTestUser("mod", { role: "MODERATOR" });

    // Create 5 posts with distinct timestamps
    const createdPosts: Array<{ id: string; createdAt: Date }> = [];
    for (let i = 0; i < 5; i++) {
      const ts = new Date(Date.now() - (5 - i) * 5000);
      const [p] = await db
        .insert(posts)
        .values({
          authorId: author.id,
          caption: `Post #${i} #TestCursor #Integration`,
          createdAt: ts,
          updatedAt: ts,
        })
        .returning();
      createdPosts.push(p);
      await syncPostHashtags(p.id, p.caption);
    }

    // Verify hashtag extraction & pivot table linkage
    const linkedTags = await db
      .select({ name: hashtags.name })
      .from(postHashtags)
      .innerJoin(hashtags, eq(postHashtags.hashtagId, hashtags.id))
      .where(eq(postHashtags.postId, createdPosts[0].id));
    expect(linkedTags.map((t) => t.name).sort()).toEqual([
      "integration",
      "testcursor",
    ]);

    // Idempotent likes & bookmarks (duplicate inserts do not duplicate count)
    const targetPostId = createdPosts[0].id;
    await db
      .insert(likes)
      .values({ userId: otherUser.id, postId: targetPostId })
      .onConflictDoNothing();
    await db
      .insert(likes)
      .values({ userId: otherUser.id, postId: targetPostId })
      .onConflictDoNothing();
    const [likeCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(likes)
      .where(eq(likes.postId, targetPostId));
    expect(likeCount.count).toBe(1);

    await db
      .insert(savedPosts)
      .values({ userId: otherUser.id, postId: targetPostId })
      .onConflictDoNothing();
    await db
      .insert(savedPosts)
      .values({ userId: otherUser.id, postId: targetPostId })
      .onConflictDoNothing();
    const [saveCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(savedPosts)
      .where(eq(savedPosts.postId, targetPostId));
    expect(saveCount.count).toBe(1);

    // Cursor pagination over author's 5 posts (limit 2 + limit 2 + limit 2 -> 5 unique)
    const page1 = await db
      .select()
      .from(posts)
      .where(eq(posts.authorId, author.id))
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(2);
    expect(page1).toHaveLength(2);

    const c1 = decodeCursor(encodeCursor(page1[1].createdAt, page1[1].id))!;
    const page2 = await db
      .select()
      .from(posts)
      .where(
        and(
          eq(posts.authorId, author.id),
          or(
            lt(posts.createdAt, c1.createdAt),
            and(eq(posts.createdAt, c1.createdAt), lt(posts.id, c1.id))
          )
        )
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(2);
    expect(page2).toHaveLength(2);

    const c2 = decodeCursor(encodeCursor(page2[1].createdAt, page2[1].id))!;
    const page3 = await db
      .select()
      .from(posts)
      .where(
        and(
          eq(posts.authorId, author.id),
          or(
            lt(posts.createdAt, c2.createdAt),
            and(eq(posts.createdAt, c2.createdAt), lt(posts.id, c2.id))
          )
        )
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(2);
    expect(page3).toHaveLength(1);

    const allIds = [...page1, ...page2, ...page3].map((p) => p.id);
    expect(new Set(allIds).size).toBe(5);

    // Anti-IDOR & RBAC
    expect(canMutateContent(toSafeUser(otherUser), author.id, true)).toBe(false);
    expect(canMutateContent(toSafeUser(modUser), author.id, true)).toBe(true);
    expect(canMutateContent(toSafeUser(modUser), author.id, false)).toBe(false);
    expect(canMutateContent(toSafeUser(author), author.id, false)).toBe(true);
  });
});
