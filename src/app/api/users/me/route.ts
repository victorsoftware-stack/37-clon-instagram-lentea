import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { assertSameOrigin, getCurrentUser, toSafeUser } from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const patch: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.displayName !== undefined) {
    patch.displayName = parsed.data.displayName;
  }
  if (parsed.data.bio !== undefined) {
    patch.bio = parsed.data.bio;
  }
  if (parsed.data.websiteUrl !== undefined) {
    patch.websiteUrl = parsed.data.websiteUrl || null;
  }
  if (parsed.data.isPrivate !== undefined) {
    patch.isPrivate = parsed.data.isPrivate;
  }
  if (parsed.data.avatarUrl !== undefined) {
    patch.avatarUrl = parsed.data.avatarUrl || null;
  }

  const [updated] = await db
    .update(users)
    .set(patch)
    .where(eq(users.id, user.id))
    .returning();

  return NextResponse.json({ user: toSafeUser(updated) });
}
