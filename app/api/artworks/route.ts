import { NextResponse } from "next/server"
import { revalidateTag } from "next/cache"
import { isAdminSession } from "@/lib/auth"
import {
  ARTWORKS_TAG,
  deleteMediaFromR2,
  getArtworksList,
  mediaKeyFromUrl,
  saveArtworksList,
} from "@/lib/r2"
import { GENRE_OPTIONS, SOFTWARE_OPTIONS, type Artwork, type Genre, type Software } from "@/lib/types"

/**
 * Metadata only — media bytes go browser -> R2 through presigned URLs from
 * /api/uploads, so nothing here scales with file size.
 */

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 })

function pickOption<T extends string>(value: unknown, options: readonly T[]): T | undefined {
  return options.includes(value as T) ? (value as T) : undefined
}

/** Every media URL must point inside our own bucket. */
function isOwnMedia(url: unknown): url is string {
  return typeof url === "string" && mediaKeyFromUrl(url) !== null
}

/** Collects every media URL an artwork references, for cleanup on delete. */
const mediaUrlsOf = (art: Artwork) => [art.image, art.thumbnail, art.videoUrl, ...(art.images ?? [])]

export async function POST(request: Request) {
  if (!(await isAdminSession())) return unauthorized()

  try {
    const body = (await request.json()) as Partial<Artwork> & { isSecret?: boolean }

    const title = String(body.title ?? "").trim()
    const description = String(body.description ?? "").trim()
    const date = String(body.date ?? "").trim()

    if (!title || !description || !date) {
      return NextResponse.json({ error: "Title, description and date are required" }, { status: 400 })
    }

    if (!isOwnMedia(body.image) && !isOwnMedia(body.videoUrl)) {
      return NextResponse.json({ error: "An uploaded image or video is required" }, { status: 400 })
    }

    const extraImages = (body.images ?? []).filter(isOwnMedia)

    const newArtwork: Artwork = {
      id: String(Date.now()),
      title,
      image: isOwnMedia(body.image) ? body.image : "",
      thumbnail: isOwnMedia(body.thumbnail) ? body.thumbnail : undefined,
      videoUrl: isOwnMedia(body.videoUrl) ? body.videoUrl : undefined,
      images: extraImages.length ? extraImages : undefined,
      description,
      date,
      software: pickOption<Software>(body.software, SOFTWARE_OPTIONS),
      genre: pickOption<Genre>(body.genre, GENRE_OPTIONS),
      isDigital: body.isDigital === true,
      isFavorite: body.isFavorite === true,
      isCollab: body.isCollab === true,
      isSecret: body.isSecret === true || undefined,
      timeTaken: String(body.timeTaken ?? "").trim() || undefined,
    }

    const db = await getArtworksList(true)
    ;(newArtwork.isSecret ? db.secretArtwork : db.myArtwork).push(newArtwork)

    if (!(await saveArtworksList(db))) {
      return NextResponse.json({ error: "Failed to save updated database to R2" }, { status: 500 })
    }

    revalidateTag(ARTWORKS_TAG, "max")
    return NextResponse.json({ success: true, artwork: newArtwork })
  } catch (error) {
    console.error("Error creating post:", error)
    const message = error instanceof Error ? error.message : "Failed to create post"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!(await isAdminSession())) return unauthorized()

  try {
    const { updatedArtwork } = (await request.json()) as { updatedArtwork?: Artwork }
    if (!updatedArtwork?.id) {
      return NextResponse.json({ error: "Invalid artwork data" }, { status: 400 })
    }

    const db = await getArtworksList(true)
    const existing = [...db.myArtwork, ...db.secretArtwork].find((art) => art.id === updatedArtwork.id)
    if (!existing) {
      return NextResponse.json({ error: "Artwork no longer exists" }, { status: 404 })
    }

    // Media URLs are never taken from the request; only editable fields are merged.
    const merged: Artwork = {
      ...existing,
      title: updatedArtwork.title,
      description: updatedArtwork.description,
      date: updatedArtwork.date,
      software: pickOption<Software>(updatedArtwork.software, SOFTWARE_OPTIONS),
      genre: pickOption<Genre>(updatedArtwork.genre, GENRE_OPTIONS),
      isDigital: updatedArtwork.isDigital === true,
      isFavorite: updatedArtwork.isFavorite === true,
      isCollab: updatedArtwork.isCollab === true,
      isSecret: updatedArtwork.isSecret === true || undefined,
      timeTaken: updatedArtwork.timeTaken || undefined,
    }

    // Drop it from both lists first so a secret/public flip can't duplicate the entry.
    db.myArtwork = db.myArtwork.filter((art) => art.id !== merged.id)
    db.secretArtwork = db.secretArtwork.filter((art) => art.id !== merged.id)
    ;(merged.isSecret ? db.secretArtwork : db.myArtwork).push(merged)

    if (!(await saveArtworksList(db))) {
      return NextResponse.json({ error: "Failed to save updated database to R2" }, { status: 500 })
    }

    revalidateTag(ARTWORKS_TAG, "max")
    return NextResponse.json({ success: true, artwork: merged })
  } catch (error) {
    console.error("Error updating artwork:", error)
    const message = error instanceof Error ? error.message : "Failed to update artwork"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdminSession())) return unauthorized()

  try {
    const { id } = (await request.json()) as { id?: string }
    if (!id) return NextResponse.json({ error: "Artwork id is required" }, { status: 400 })

    const db = await getArtworksList(true)
    const target = [...db.myArtwork, ...db.secretArtwork].find((art) => art.id === id)
    if (!target) return NextResponse.json({ error: "Artwork not found" }, { status: 404 })

    db.myArtwork = db.myArtwork.filter((art) => art.id !== id)
    db.secretArtwork = db.secretArtwork.filter((art) => art.id !== id)

    if (!(await saveArtworksList(db))) {
      return NextResponse.json({ error: "Failed to save updated database to R2" }, { status: 500 })
    }

    // Catalog first, then the files: a stray object is harmless, a catalog
    // entry pointing at deleted media is not.
    await deleteMediaFromR2(mediaUrlsOf(target))

    revalidateTag(ARTWORKS_TAG, "max")
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting artwork:", error)
    const message = error instanceof Error ? error.message : "Failed to delete artwork"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
