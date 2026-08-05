import { extractVideoFrame, imageToWebp } from "@/lib/media"

/**
 * Client-side upload pipeline: convert on the device, ask the server only for
 * presigned URLs, then PUT the bytes straight to R2. No media ever passes
 * through the app server.
 */

interface PreparedFile {
  label: string
  blob: Blob
  folder: "full-size" | "thumbnails"
  extension: string
  contentType: string
}

export interface UploadedMedia {
  image: string
  thumbnail?: string
  videoUrl?: string
  images: string[]
}

interface SignedUpload {
  label: string
  uploadUrl: string
  publicUrl: string
  cacheControl: string
  contentType: string
}

async function putToR2(file: PreparedFile, signed: SignedUpload): Promise<void> {
  let res: Response
  try {
    res = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": signed.contentType, "Cache-Control": signed.cacheControl },
      body: file.blob,
    })
  } catch {
    // A blocked preflight is by far the most likely cause here.
    throw new Error(
      "Upload to storage was blocked. Add a CORS rule to the R2 bucket allowing PUT from this site.",
    )
  }
  if (!res.ok) throw new Error(`Storage rejected ${file.label} (HTTP ${res.status})`)
}

/**
 * Converts everything to WebP on the device, uploads it, and returns the
 * public URLs to store in the catalog.
 *
 * `onProgress` reports completed files so the UI can show real progress.
 */
export async function uploadArtworkMedia(
  title: string,
  mainFile: File,
  extraImages: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<UploadedMedia> {
  const prepared: PreparedFile[] = []
  const isVideo = mainFile.type.startsWith("video/")

  if (isVideo) {
    const previewBlob = await extractVideoFrame(mainFile)
    prepared.push(
      {
        label: "main",
        blob: mainFile,
        folder: "full-size",
        extension: mainFile.name.split(".").pop() || "mp4",
        contentType: mainFile.type,
      },
      { label: "preview", blob: previewBlob, folder: "full-size", extension: "webp", contentType: "image/webp" },
      {
        label: "thumb",
        blob: await imageToWebp(previewBlob, 0.8, 1000),
        folder: "thumbnails",
        extension: "webp",
        contentType: "image/webp",
      },
    )
  } else {
    prepared.push(
      {
        label: "main",
        blob: await imageToWebp(mainFile, 0.9),
        folder: "full-size",
        extension: "webp",
        contentType: "image/webp",
      },
      {
        label: "thumb",
        blob: await imageToWebp(mainFile, 0.8, 1000),
        folder: "thumbnails",
        extension: "webp",
        contentType: "image/webp",
      },
    )
  }

  for (const [index, extra] of extraImages.entries()) {
    prepared.push({
      label: `extra-${index + 1}`,
      blob: await imageToWebp(extra, 0.9),
      folder: "full-size",
      extension: "webp",
      contentType: "image/webp",
    })
  }

  const signRes = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      files: prepared.map(({ label, folder, extension, contentType }) => ({
        label,
        folder,
        extension,
        contentType,
      })),
    }),
  })

  if (!signRes.ok) {
    const data = await signRes.json().catch(() => ({}))
    throw new Error(data.error || "Could not prepare the upload")
  }

  const { uploads } = (await signRes.json()) as { uploads: SignedUpload[] }
  const byLabel = new Map(uploads.map((u) => [u.label, u]))

  let done = 0
  onProgress?.(0, prepared.length)

  for (const file of prepared) {
    const signed = byLabel.get(file.label)
    if (!signed) throw new Error(`Missing upload URL for ${file.label}`)
    await putToR2(file, signed)
    onProgress?.(++done, prepared.length)
  }

  const urlOf = (label: string) => byLabel.get(label)?.publicUrl

  return {
    // For a video the poster frame is the still image shown in the grid.
    image: (isVideo ? urlOf("preview") : urlOf("main")) ?? "",
    thumbnail: urlOf("thumb"),
    videoUrl: isVideo ? urlOf("main") : undefined,
    images: extraImages.map((_, i) => urlOf(`extra-${i + 1}`)).filter((u): u is string => !!u),
  }
}
