import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import fallbackCatalog from "./artworks-fallback.json"
import type { ArtworkCatalog } from "./types"

/** Cache tag for the artwork catalog — invalidated on every admin write. */
export const ARTWORKS_TAG = "artworks"

export const CATALOG_KEY = "art-portfolio/artworks.json"

/** Everything the uploader is allowed to write lives under this prefix. */
const MEDIA_PREFIX = "art-portfolio/art/"

const MEDIA_CACHE_CONTROL = "public, max-age=31536000, immutable"

const hasR2Credentials = Boolean(
  process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_ENDPOINT &&
    process.env.R2_BUCKET_NAME,
)

/** Lazily created so the SDK is never instantiated during a render that doesn't need it. */
let client: S3Client | null = null
function getS3Client(): S3Client | null {
  if (!hasR2Credentials) return null
  client ??= new S3Client({
    region: "auto",
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  })
  return client
}

export const publicUrlFor = (key: string) => {
  const rawBase = process.env.R2_PUBLIC_URL || ""
  const baseUrl = rawBase.replace(/\/+$/, "").replace(/\/art-portfolio\/art\/?$/, "").replace(/\/art-portfolio\/?$/, "")
  const cleanKey = key.replace(/^\/+/, "")
  return `${baseUrl}/${cleanKey}`
}

/** Maps a public URL back to a bucket key, but only inside the media prefix. */
export function mediaKeyFromUrl(url: string | undefined): string | null {
  if (!url) return null
  const cleanUrl = url.replace(/(art-portfolio\/art\/)+/g, "art-portfolio/art/")
  const rawBase = process.env.R2_PUBLIC_URL || ""
  const baseUrl = rawBase.replace(/\/+$/, "").replace(/\/art-portfolio\/art\/?$/, "").replace(/\/art-portfolio\/?$/, "")
  const prefix = `${baseUrl}/`
  
  if (!cleanUrl.startsWith(prefix)) {
    const idx = cleanUrl.indexOf("art-portfolio/art/")
    if (idx !== -1) return cleanUrl.slice(idx)
    return null
  }
  const key = cleanUrl.slice(prefix.length)
  return key.startsWith(MEDIA_PREFIX) ? key : null
}

/**
 * Reads the catalog from R2.
 * Renders use the tagged cache (held indefinitely until an admin write
 * revalidates it, so visitors never trigger a background refetch); mutations
 * pass `fresh` to bypass it so two writes can't clobber each other.
 */
export async function getArtworksList(fresh = false): Promise<ArtworkCatalog> {
  if (!process.env.R2_PUBLIC_URL) return fallbackCatalog as ArtworkCatalog

  try {
    const res = await fetch(publicUrlFor(CATALOG_KEY), {
      cache: fresh ? "no-store" : undefined,
      next: fresh ? undefined : { tags: [ARTWORKS_TAG], revalidate: false },
    })
    if (res.ok) {
      const data = await res.json()
      return {
        myArtwork: data.myArtwork ?? [],
        secretArtwork: data.secretArtwork ?? [],
      }
    }
  } catch (error) {
    console.error("Error fetching artworks.json from R2, using fallback list:", error)
  }

  return fallbackCatalog as ArtworkCatalog
}

export async function saveArtworksList(artworks: ArtworkCatalog): Promise<boolean> {
  const s3 = getS3Client()
  if (!s3) {
    console.error("R2 credentials not configured, cannot save database")
    return false
  }

  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: CATALOG_KEY,
        Body: JSON.stringify(artworks),
        ContentType: "application/json",
        CacheControl: "no-cache, no-store, must-revalidate",
      }),
    )
    return true
  } catch (error) {
    console.error("Failed to upload artworks.json to R2:", error)
    return false
  }
}

/**
 * Presigns a direct browser -> R2 upload. Media bytes never pass through the
 * app server, which keeps large videos clear of the serverless body limit.
 * The key is built here, so a client can't write outside the media prefix.
 */
export async function createUploadUrl(
  key: string,
  contentType: string,
): Promise<{ uploadUrl: string; publicUrl: string; cacheControl: string } | null> {
  const s3 = getS3Client()
  if (!s3 || !process.env.R2_PUBLIC_URL) {
    console.error("R2 credentials not configured, cannot presign upload")
    return null
  }
  if (!key.startsWith(MEDIA_PREFIX)) return null

  try {
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key,
        ContentType: contentType,
        CacheControl: MEDIA_CACHE_CONTROL,
      }),
      { expiresIn: 600 },
    )
    return { uploadUrl, publicUrl: publicUrlFor(key), cacheControl: MEDIA_CACHE_CONTROL }
  } catch (error) {
    console.error(`Failed to presign upload for ${key}:`, error)
    return null
  }
}

/** Best-effort cleanup of an artwork's media when it is deleted. */
export async function deleteMediaFromR2(urls: (string | undefined)[]): Promise<void> {
  const s3 = getS3Client()
  const keys = urls.map(mediaKeyFromUrl).filter((k): k is string => k !== null)
  if (!s3 || keys.length === 0) return

  try {
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    )
  } catch (error) {
    console.error("Failed to delete media from R2:", error)
  }
}
