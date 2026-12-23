import crypto from "node:crypto";
import sharp from "sharp";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type DetectedImageType = "jpeg" | "png" | "webp";

export interface SanitizedImageResult {
  buffer: Buffer;
  contentType: "image/webp";
  extension: "webp";
  filename: string;
  width: number;
  height: number;
}

/**
 * Validates raw file bytes by inspecting magic numbers.
 * Explicitly rejects SVG, HTML, XML, executables, and unsupported formats
 * to prevent Stored XSS and polyglot attacks (OWASP File Upload Hardening).
 */
export function detectImageTypeByMagicBytes(
  buffer: Buffer
): DetectedImageType | null {
  if (buffer.length < 12) return null;

  // Reject text-based XML / SVG / HTML payloads upfront
  const headText = buffer.subarray(0, 256).toString("utf8").trimStart().toLowerCase();
  if (
    headText.startsWith("<svg") ||
    headText.startsWith("<?xml") ||
    headText.startsWith("<!doctype") ||
    headText.startsWith("<html") ||
    headText.includes("<script")
  ) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

/**
 * Validates size, magic bytes, decodes image with sharp, strips ALL EXIF/GPS metadata,
 * clamps max dimensions, and outputs a clean WebP image with a random UUID filename.
 */
export async function validateAndSanitizeImage(
  inputBuffer: Buffer
): Promise<SanitizedImageResult> {
  if (!inputBuffer || inputBuffer.length === 0) {
    throw new Error("EMPTY_FILE");
  }
  if (inputBuffer.length > MAX_IMAGE_BYTES) {
    throw new Error("FILE_TOO_LARGE");
  }

  const detected = detectImageTypeByMagicBytes(inputBuffer);
  if (!detected) {
    throw new Error("INVALID_IMAGE_TYPE");
  }

  // sharp.rotate() auto-orients based on EXIF then drops all EXIF/ICC/GPS metadata by default
  const pipeline = sharp(inputBuffer, { failOn: "error" }).rotate();
  const meta = await pipeline.metadata();

  if (
    !meta.format ||
    !["jpeg", "png", "webp"].includes(meta.format) ||
    !meta.width ||
    !meta.height
  ) {
    throw new Error("INVALID_IMAGE_DECODE");
  }

  const processed = await pipeline
    .resize({
      width: 1440,
      height: 1440,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: processed.data,
    contentType: "image/webp",
    extension: "webp",
    filename: `${crypto.randomUUID()}.webp`,
    width: processed.info.width,
    height: processed.info.height,
  };
}
