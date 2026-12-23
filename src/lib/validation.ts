import { z } from "zod";

export const USERNAME_REGEX = /^[a-z0-9._]{3,30}$/;

export function sanitizeText(input: string): string {
  // Remove null bytes and ASCII control chars (keep newlines & tabs)
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export function isValidSafeHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export const safeHttpsUrlSchema = z
  .string()
  .max(255)
  .transform((v) => v.trim())
  .refine((v) => v === "" || isValidSafeHttpsUrl(v), {
    message: "Website URL must use https://",
  });

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      USERNAME_REGEX,
      "Username must be 3-30 chars (lowercase letters, numbers, . or _)"
    ),
  email: z.string().trim().toLowerCase().email().max(255),
  displayName: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(1).max(60)),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
});

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(1).max(60))
    .optional(),
  bio: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(300))
    .optional(),
  websiteUrl: safeHttpsUrlSchema.optional(),
  isPrivate: z.boolean().optional(),
  avatarUrl: z
    .string()
    .max(500)
    .refine(
      (v) =>
        v === "" ||
        v.startsWith("/uploads/") ||
        v.startsWith("/seed/") ||
        isValidSafeHttpsUrl(v),
      { message: "Invalid avatar URL" }
    )
    .optional(),
});

export const createPostSchema = z.object({
  caption: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(2200))
    .default(""),
  location: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(100))
    .optional()
    .nullable(),
  media: z
    .array(
      z.object({
        url: z
          .string()
          .min(1)
          .max(600)
          .refine(
            (v) =>
              v.startsWith("/uploads/") ||
              v.startsWith("/seed/") ||
              isValidSafeHttpsUrl(v),
            { message: "Invalid media URL" }
          ),
        storageKey: z.string().min(1).max(400),
        altText: z
          .string()
          .transform(sanitizeText)
          .pipe(z.string().max(300))
          .default(""),
        aspectRatio: z.enum(["1:1", "4:5", "1.91:1"]).default("1:1"),
        width: z.number().int().min(1).max(4096).default(1080),
        height: z.number().int().min(1).max(4096).default(1080),
      })
    )
    .min(1, "At least one image is required")
    .max(5, "Maximum 5 images per post"),
});

export const updatePostSchema = z.object({
  caption: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(2200)),
  location: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(100))
    .optional()
    .nullable(),
});

export const createCommentSchema = z.object({
  content: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(1).max(1000)),
  parentId: z.string().uuid().optional().nullable(),
});

export const createStorySchema = z.object({
  mediaUrl: z
    .string()
    .min(1)
    .max(600)
    .refine(
      (v) =>
        v.startsWith("/uploads/") ||
        v.startsWith("/seed/") ||
        isValidSafeHttpsUrl(v),
      { message: "Invalid media URL" }
    ),
  storageKey: z.string().min(1).max(400),
  caption: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(240))
    .default(""),
});

export const createReportSchema = z.object({
  targetType: z.enum(["POST", "COMMENT", "USER"]),
  postId: z.string().uuid().optional(),
  commentId: z.string().uuid().optional(),
  targetUserId: z.string().uuid().optional(),
  reason: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(3).max(500)),
});

export const resolveReportSchema = z.object({
  action: z.enum(["DISMISS", "REMOVE_CONTENT", "SUSPEND_USER"]),
});

export function extractHashtags(text: string): string[] {
  const matches = text.matchAll(/#([a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]{1,50})/g);
  const unique = new Set<string>();
  for (const m of matches) {
    const normalized = m[1]
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (normalized.length >= 1 && normalized.length <= 50) {
      unique.add(normalized);
    }
  }
  return Array.from(unique).slice(0, 20);
}

export function extractMentions(text: string): string[] {
  const matches = text.matchAll(/@([a-zA-Z0-9._]{3,30})/g);
  const unique = new Set<string>();
  for (const m of matches) {
    unique.add(m[1].toLowerCase());
  }
  return Array.from(unique).slice(0, 15);
}

export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(
    JSON.stringify({ t: createdAt.toISOString(), id }),
    "utf8"
  ).toString("base64url");
}

export function decodeCursor(
  cursor: string | null | undefined
): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  try {
    const raw = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8")
    ) as { t?: string; id?: string };
    if (!raw.t || !raw.id) return null;
    const d = new Date(raw.t);
    if (Number.isNaN(d.getTime())) return null;
    if (!/^[0-9a-f-]{36}$/i.test(raw.id)) return null;
    return { createdAt: d, id: raw.id };
  } catch {
    return null;
  }
}
