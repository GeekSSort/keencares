import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"

// the extension is taken from the checked type, never from the client's filename: the files are served from
// /static on the admin's own origin, so a ".html" name would be served as text/html and run as stored XSS there
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" }

/** POST /store/reviews/uploads (multipart, field "files", max 4 photos x 6MB) */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const files = ((req as any).files || []) as { originalname: string; mimetype: string; buffer: Buffer; size: number }[]
  if (!files.length) return res.status(400).json({ message: "No photo received" })
  const bad = files.find((f) => !EXT[f.mimetype])
  if (bad) return res.status(400).json({ message: "Only JPG, PNG, WEBP or HEIC photos" })
  const { result } = await uploadFilesWorkflow(req.scope).run({
    input: {
      files: files.map((f, i) => ({
        filename: `review-${Date.now()}-${i}.${EXT[f.mimetype]}`,
        mimeType: f.mimetype,
        content: f.buffer.toString("base64"),
        access: "public" as const,
      })),
    },
  })
  res.json({ files: result.map((f: any) => ({ id: f.id, url: f.url })) })
}
