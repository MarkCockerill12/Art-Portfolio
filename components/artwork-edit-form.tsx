"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { GENRE_OPTIONS, SOFTWARE_OPTIONS, type Artwork, type Genre, type Software } from "@/lib/types"

interface ArtworkEditFormProps {
  artwork: Artwork
  onCancel: () => void
  onSaved: () => void
  onDeleted: () => void
}

const fieldClass =
  "bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground w-full focus:outline-none focus:ring-1 focus:ring-primary"

/**
 * Admin-only inline editor. Mounted with `key={artwork.id}` so every field is
 * seeded from props by its own state initialiser — no syncing effects.
 */
export function ArtworkEditForm({ artwork, onCancel, onSaved, onDeleted }: ArtworkEditFormProps) {
  const [title, setTitle] = useState(artwork.title)
  const [description, setDescription] = useState(artwork.description)
  const [date, setDate] = useState(artwork.date)
  const [software, setSoftware] = useState<Software>(artwork.software || "Krita")
  const [genre, setGenre] = useState<Genre>(artwork.genre || "Original")
  const [isDigital, setIsDigital] = useState(artwork.isDigital)
  const [isFavorite, setIsFavorite] = useState(artwork.isFavorite)
  const [isCollab, setIsCollab] = useState(artwork.isCollab || false)
  const [isSecret, setIsSecret] = useState(artwork.isSecret || false)
  const [timeTaken, setTimeTaken] = useState(artwork.timeTaken || "")
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")
  // Two-step delete: the button arms itself before it will actually fire.
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setError("")

    try {
      const updatedArtwork: Artwork = {
        ...artwork,
        title,
        description,
        date,
        software,
        genre,
        isDigital,
        isFavorite,
        isCollab,
        isSecret,
        timeTaken: timeTaken || undefined,
      }

      const res = await fetch("/api/artworks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updatedArtwork }),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || "Failed to update artwork")
        return
      }

      onSaved()
      const confetti = (await import("canvas-confetti")).default
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } })
    } catch {
      setError("Failed to communicate with API server")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true)
      return
    }

    setIsDeleting(true)
    setError("")

    try {
      const res = await fetch("/api/artworks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: artwork.id }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error || "Failed to delete artwork")
        setConfirmingDelete(false)
        return
      }

      onDeleted()
    } catch {
      setError("Failed to communicate with API server")
      setConfirmingDelete(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const busy = isSaving || isDeleting

  return (
    <div className="flex flex-col p-4 sm:p-6 lg:p-8 overflow-visible lg:overflow-y-auto flex-none lg:flex-1 lg:h-full bg-card">
      <form onSubmit={handleSubmit} className="flex-1 space-y-4 flex flex-col justify-between">
        <div className="space-y-4">
          <h3 className="text-lg font-bold">Edit Artwork Details</h3>

          {/* Title */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={fieldClass}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className={`${fieldClass} resize-none leading-relaxed`}
              required
            />
          </div>

          {/* Software & Genre */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">Software</label>
              <select
                value={software}
                onChange={(e) => setSoftware(e.target.value as Software)}
                className={fieldClass}
              >
                {SOFTWARE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">Genre</label>
              <select value={genre} onChange={(e) => setGenre(e.target.value as Genre)} className={fieldClass}>
                {GENRE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Time taken */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">Date</label>
              <input
                type="text"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={fieldClass}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">Time Taken</label>
              <input
                type="text"
                value={timeTaken}
                onChange={(e) => setTimeTaken(e.target.value)}
                className={fieldClass}
                placeholder="e.g. 5h 49m"
              />
            </div>
          </div>

          {/* Checkbox settings flags */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isDigital}
                onChange={(e) => setIsDigital(e.target.checked)}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-xs font-medium">Digital</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFavorite}
                onChange={(e) => setIsFavorite(e.target.checked)}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-xs font-medium">Favorite</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isCollab}
                onChange={(e) => setIsCollab(e.target.checked)}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-xs font-medium">Collab</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isSecret}
                onChange={(e) => setIsSecret(e.target.checked)}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-xs font-medium">Secret (Easter Egg)</span>
            </label>
          </div>
        </div>

        {error && (
          <p className="text-destructive text-xs font-semibold bg-destructive/10 p-2 rounded-lg text-center">
            ❌ {error}
          </p>
        )}

        <div className="space-y-2 pt-4">
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onCancel} className="flex-1 text-xs" disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1 text-xs font-semibold" disabled={busy}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleDelete}
              disabled={busy}
              className={`flex-1 text-xs ${
                confirmingDelete
                  ? "bg-destructive/15 text-destructive hover:bg-destructive/25"
                  : "text-muted-foreground hover:text-destructive"
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 mr-1.5" />
              {isDeleting
                ? "Deleting..."
                : confirmingDelete
                  ? "Tap again to delete permanently"
                  : "Delete artwork"}
            </Button>
            {confirmingDelete && !isDeleting && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setConfirmingDelete(false)}
                className="text-xs"
              >
                Keep
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
