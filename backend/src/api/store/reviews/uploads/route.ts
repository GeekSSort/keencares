import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"

const OK = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]

/** POST /store/reviews/uploads (multipart, field "files", max 4 photos x 6MB) */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const files = ((req as any).files || []) as { originalname: string; mimetype: string; buffer: Buffer; size: number }[]
  if (!files.length) return res.status(400).json({ message: "No photo received" })
  const bad = files.find((f) => !OK.includes(f.mimetype))
  if (bad) return res.status(400).json({ message: "Only JPG, PNG, WEBP or HEIC photos" })
  const { result } = await uploadFilesWorkflow(req.scope).run({
    input: {
      files: files.map((f, i) => ({
        filename: `review-${Date.now()}-${i}.${(f.originalname.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")}`,
        mimeType: f.mimetype,
        content: f.buffer.toString("base64"),
        access: "public" as const,
      })),
    },
  })
  res.json({ files: result.map((f: any) => ({ id: f.id, url: f.url })) })
}
