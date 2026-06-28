import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.join(__dirname, "../../images/uploads");

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function ensureUploadsDir() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function extForMime(mime) {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "jpg";
  }
}

export function saveImageDataUrl(dataUrl, userId) {
  const match = String(dataUrl).match(/^data:(image\/[\w+.-]+);base64,(.+)$/i);
  if (!match) throw new Error("Geçersiz görsel formatı");

  const mime = match[1].toLowerCase();
  if (!ALLOWED.has(mime)) throw new Error("Sadece JPG, PNG, WEBP veya GIF yüklenebilir");

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > MAX_BYTES) throw new Error("Görsel en fazla 5 MB olabilir");

  ensureUploadsDir();
  const filename = `${userId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${extForMime(mime)}`;
  const filepath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(filepath, buffer);

  return `images/uploads/${filename}`;
}

export function deleteUserUploads(userId) {
  ensureUploadsDir();
  const prefix = `${userId}-`;
  for (const name of fs.readdirSync(UPLOADS_DIR)) {
    if (name.startsWith(prefix)) {
      try {
        fs.unlinkSync(path.join(UPLOADS_DIR, name));
      } catch {
        /* ignore missing files */
      }
    }
  }
}
