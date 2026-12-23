import fs from "node:fs/promises";
import path from "node:path";
import { put, del } from "@vercel/blob";

export interface StoredMedia {
  url: string;
  storageKey: string;
}

export interface MediaStorageAdapter {
  upload(
    folder: "posts" | "stories" | "avatars",
    filename: string,
    buffer: Buffer,
    contentType: string
  ): Promise<StoredMedia>;
  delete(storageKey: string): Promise<void>;
}

class LocalMediaStorage implements MediaStorageAdapter {
  async upload(
    folder: "posts" | "stories" | "avatars",
    filename: string,
    buffer: Buffer
  ): Promise<StoredMedia> {
    const safeName = path.basename(filename);
    const dir = path.join(process.cwd(), "public", "uploads", folder);
    await fs.mkdir(dir, { recursive: true });
    const fullPath = path.join(dir, safeName);
    await fs.writeFile(fullPath, buffer);
    const storageKey = `local:${folder}/${safeName}`;
    return {
      url: `/uploads/${folder}/${safeName}`,
      storageKey,
    };
  }

  async delete(storageKey: string): Promise<void> {
    if (!storageKey.startsWith("local:")) return;
    const rel = storageKey.slice("local:".length);
    const fullPath = path.join(process.cwd(), "public", "uploads", rel);
    try {
      await fs.unlink(fullPath);
    } catch {
      // Ignore if already removed
    }
  }
}

class VercelBlobStorage implements MediaStorageAdapter {
  async upload(
    folder: "posts" | "stories" | "avatars",
    filename: string,
    buffer: Buffer,
    contentType: string
  ): Promise<StoredMedia> {
    const safeName = path.basename(filename);
    const blob = await put(`lentea/${folder}/${safeName}`, buffer, {
      access: "public",
      contentType,
      addRandomSuffix: false,
    });
    return {
      url: blob.url,
      storageKey: `blob:${blob.url}`,
    };
  }

  async delete(storageKey: string): Promise<void> {
    if (!storageKey.startsWith("blob:")) return;
    const url = storageKey.slice("blob:".length);
    try {
      await del(url);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function getMediaStorage(): MediaStorageAdapter {
  const provider = process.env.STORAGE_PROVIDER;
  if (
    provider === "vercel-blob" &&
    Boolean(process.env.BLOB_READ_WRITE_TOKEN)
  ) {
    return new VercelBlobStorage();
  }
  return new LocalMediaStorage();
}
