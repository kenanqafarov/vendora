import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { badRequest, notFound } from "../../lib/errors.js";
import { requireRole } from "../../middleware/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, "../../../uploads");

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
  "image/svg+xml": ".svg",
};

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

const uploadSchema = z.object({
  files: z
    .array(
      z.object({
        filename: z.string().min(1).max(200),
        dataUrl: z.string().min(10),
      })
    )
    .min(1)
    .max(12),
});

export async function uploadRoutes(app: FastifyInstance) {
  ensureUploadsDir();

  // Upload one or more images to local apps/api/uploads folder
  app.post(
    "/uploads",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager", "sales_operator"])] },
    async (req, reply) => {
      const parsed = uploadSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());

      ensureUploadsDir();
      const tenantId = req.auth!.tenantId!.slice(0, 8);
      const uploaded: Array<{ filename: string; url: string }> = [];

      for (const item of parsed.data.files) {
        const match = item.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) throw badRequest(`Invalid image dataUrl for ${item.filename}`);
        const mime = match[1]!.toLowerCase();
        const ext = MIME_TO_EXT[mime];
        if (!ext) throw badRequest(`Unsupported image type: ${mime}`);

        const buffer = Buffer.from(match[2]!, "base64");
        if (buffer.length > 8 * 1024 * 1024) {
          throw badRequest(`File ${item.filename} exceeds 8MB limit`);
        }

        const safeName = `${tenantId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, safeName), buffer);

        const protocol = req.protocol || "http";
        const host = req.headers.host || "localhost:4000";
        uploaded.push({
          filename: safeName,
          url: `${protocol}://${host}/api/v1/uploads/${safeName}`,
        });
      }

      return reply.code(201).send({ data: uploaded });
    }
  );

  // Publicly serve uploaded images from local folder
  app.get("/uploads/:filename", async (req, reply) => {
    const { filename } = req.params as { filename: string };
    const clean = path.basename(filename);
    const fullPath = path.join(UPLOADS_DIR, clean);
    if (!fs.existsSync(fullPath)) throw notFound("Image not found");

    const ext = path.extname(clean).toLowerCase();
    const mime = EXT_TO_MIME[ext] ?? "application/octet-stream";
    reply.header("Content-Type", mime);
    reply.header("Cache-Control", "public, max-age=31536000, immutable");
    return reply.send(fs.createReadStream(fullPath));
  });

  // Delete an uploaded image from local folder
  app.delete(
    "/uploads/:filename",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req) => {
      const { filename } = req.params as { filename: string };
      const clean = path.basename(filename);
      const fullPath = path.join(UPLOADS_DIR, clean);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
      return { data: { deleted: clean } };
    }
  );
}
