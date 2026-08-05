import { NextResponse } from "next/server"
import { isAdminSession } from "@/lib/auth"
import { createUploadUrl } from "@/lib/r2"

/**
 * Hands the admin browser presigned PUT URLs so media goes straight to R2.
 * Only metadata ever travels through this app, which keeps uploads clear of
 * the serverless request-body limit and off the hosting bill entirely.
 */

interface UploadRequestItem {
  /** "full-size" | "thumbnails" — which folder the object belongs in. */
  folder?: string
  /** File extension without the dot. */
  extension?: string
  contentType?: string
  /** Optional discriminator so the caller can match responses to files. */
  label?: string
}

const FOLDERS = new Set(["full-size", "thumbnails"])
const ALLOWED_TYPES = /^(image\/(webp|png|jpeg|gif)|video\/(mp4|webm|quicktime))$/
const MAX_FILES = 12

function sanitize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export async function POST(request: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { title, files } = (await request.json()) as { title?: string; files?: UploadRequestItem[] }

    if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES) {
      return NextResponse.json({ error: "Between 1 and 12 files are required" }, { status: 400 })
    }

    const baseName = `${sanitize(title || "") || "untitled"}-${Date.now()}`

    const uploads = []
    for (const [index, file] of files.entries()) {
      const folder = file.folder ?? "full-size"
      const contentType = file.contentType ?? ""
      const extension = sanitize(file.extension ?? "webp") || "webp"

      if (!FOLDERS.has(folder)) {
        return NextResponse.json({ error: `Unknown destination folder: ${folder}` }, { status: 400 })
      }
      if (!ALLOWED_TYPES.test(contentType)) {
        return NextResponse.json({ error: `Unsupported file type: ${contentType}` }, { status: 400 })
      }

      // Keys are built server-side; the client cannot choose where it writes.
      const suffix = file.label ? `-${sanitize(file.label)}` : index > 0 ? `-${index}` : ""
      const key = `art-portfolio/art/${folder}/${baseName}${suffix}.${extension}`

      const signed = await createUploadUrl(key, contentType)
      if (!signed) {
        return NextResponse.json({ error: "Storage is not configured for uploads" }, { status: 500 })
      }

      uploads.push({ label: file.label ?? String(index), contentType, ...signed })
    }

    return NextResponse.json({ uploads })
  } catch (error) {
    console.error("Failed to presign uploads:", error)
    return NextResponse.json({ error: "Failed to prepare upload" }, { status: 500 })
  }
}
