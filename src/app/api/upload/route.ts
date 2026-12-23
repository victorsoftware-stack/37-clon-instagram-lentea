import { NextResponse } from "next/server";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import {
  MAX_IMAGE_BYTES,
  validateAndSanitizeImage,
} from "@/lib/media-security";
import { checkRateLimit } from "@/lib/rate-limit";
import { getMediaStorage } from "@/lib/storage";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`upload:${user.id}`, 30, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit exceeded" },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const folderRaw = String(formData.get("folder") || "posts");
  const folder: "posts" | "stories" | "avatars" =
    folderRaw === "stories" || folderRaw === "avatars" ? folderRaw : "posts";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "File is empty" }, { status: 400 });
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds maximum size of 5 MB" },
      { status: 413 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const sanitized = await validateAndSanitizeImage(buffer);
    const storage = getMediaStorage();
    const stored = await storage.upload(
      folder,
      sanitized.filename,
      sanitized.buffer,
      sanitized.contentType
    );

    return NextResponse.json(
      {
        url: stored.url,
        storageKey: stored.storageKey,
        width: sanitized.width,
        height: sanitized.height,
        contentType: sanitized.contentType,
      },
      { status: 201 }
    );
  } catch (err) {
    const code = err instanceof Error ? err.message : "INVALID_IMAGE_TYPE";
    if (code === "FILE_TOO_LARGE") {
      return NextResponse.json(
        { error: "File exceeds maximum size of 5 MB" },
        { status: 413 }
      );
    }
    return NextResponse.json(
      {
        error:
          "Unsupported or unsafe file. Only valid JPEG, PNG, and WebP images are allowed.",
      },
      { status: 400 }
    );
  }
}
