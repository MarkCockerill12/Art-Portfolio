"use client"

import { useState, useEffect, useRef } from "react"
import { Navbar } from "@/components/navbar"
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Loader2, Plus, LogOut, CheckCircle, Video, Image as ImageIcon, X } from "lucide-react"
import { uploadArtworkMedia } from "@/lib/upload"
import { GENRE_OPTIONS, SOFTWARE_OPTIONS, type Genre, type Software } from "@/lib/types"

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null)
  const [password, setPassword] = useState("")
  const [authError, setAuthError] = useState("")
  const [isAuthLoading, setIsAuthLoading] = useState(false)

  // Form State
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [date, setDate] = useState(() => {
    const today = new Date()
    return today.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
  })
  const [software, setSoftware] = useState<Software>("Krita")
  const [genre, setGenre] = useState<Genre>("Original")
  const [isDigital, setIsDigital] = useState(true)
  const [isFavorite, setIsFavorite] = useState(false)
  const [isCollab, setIsCollab] = useState(false)
  const [isSecret, setIsSecret] = useState(false)
  const [timeTaken, setTimeTaken] = useState("")
  
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaPreview, setMediaPreview] = useState<string | null>(null)
  const [extraImages, setExtraImages] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<"idle" | "processing" | "success" | "error">("idle")
  const [uploadError, setUploadError] = useState("")
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const extraInputRef = useRef<HTMLInputElement>(null)

  // 1. Check active session
  useEffect(() => {
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => setIsAuthenticated(Boolean(data.authenticated)))
      .catch(() => setIsAuthenticated(false))
  }, [])

  // 2. Perform authentication login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError("")
    setIsAuthLoading(true)
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      })
      
      if (res.ok) {
        setIsAuthenticated(true)
      } else {
        const data = await res.json()
        setAuthError(data.error || "Authentication failed")
      }
    } catch {
      setAuthError("Failed to connect to authentication server")
    } finally {
      setIsAuthLoading(false)
    }
  }

  // Logout handler
  const handleLogout = async () => {
    try {
      await fetch("/api/auth", { method: "DELETE" })
      setIsAuthenticated(false)
      setPassword("")
    } catch (err) {
      console.error("Logout failed", err)
    }
  }

  // Preview blob URLs are released when they are replaced and on unmount.
  useEffect(() => {
    if (!mediaPreview) return
    return () => URL.revokeObjectURL(mediaPreview)
  }, [mediaPreview])

  // Handle media selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setMediaFile(file)
    setMediaPreview(URL.createObjectURL(file))
    setUploadStatus("idle")
  }


  // Extra images shown in the modal carousel alongside the main piece.
  const handleExtraImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setExtraImages(Array.from(e.target.files ?? []))
    setUploadStatus("idle")
  }

  const removeExtraImage = (index: number) => {
    setExtraImages((prev) => prev.filter((_, i) => i !== index))
    if (extraInputRef.current) extraInputRef.current.value = ""
  }

  // Handle creation/submission of post
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mediaFile) {
      setUploadError("Please select an image or video file to upload")
      return
    }

    setIsUploading(true)
    setUploadStatus("processing")
    setUploadError("")
    setProgress(null)

    try {
      // Convert on this device, then PUT straight to R2 — nothing but JSON
      // metadata touches the app server.
      const media = await uploadArtworkMedia(title, mediaFile, extraImages, (done, total) =>
        setProgress({ done, total }),
      )

      const res = await fetch("/api/artworks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...media,
          title,
          description,
          date,
          software,
          genre,
          isDigital,
          isFavorite,
          isCollab,
          isSecret,
          timeTaken,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setUploadStatus("error")
        setUploadError(data.error || "Failed to save the post")
        return
      }

      setUploadStatus("success")
      const confetti = (await import("canvas-confetti")).default
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } })

      // Reset form
      setTitle("")
      setDescription("")
      setTimeTaken("")
      setMediaFile(null)
      setMediaPreview(null)
      setExtraImages([])
      if (fileInputRef.current) fileInputRef.current.value = ""
      if (extraInputRef.current) extraInputRef.current.value = ""
    } catch (err) {
      setUploadStatus("error")
      setUploadError(err instanceof Error ? err.message : "Failed to process or upload the media")
    } finally {
      setIsUploading(false)
      setProgress(null)
    }
  }

  // Loading Session State
  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="container mx-auto px-4 py-12 max-w-4xl">
        {/* Unauthenticated Password Screen */}
        {!isAuthenticated ? (
          <div className="max-w-md mx-auto py-12">
            <Card className="border shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-accent" />
              <CardHeader className="space-y-2">
                <CardTitle className="text-2xl font-bold text-center">Admin Access Needed</CardTitle>
                <CardDescription className="text-center">
                  Please enter your password to access the creation portal.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleLogin}>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <input
                      type="password"
                      placeholder="Enter Admin Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary text-center"
                      required
                      autoFocus
                    />
                  </div>
                  {authError && (
                    <p className="text-destructive text-sm text-center font-medium bg-destructive/10 py-2 rounded-lg">
                      ❌ {authError}
                    </p>
                  )}
                </CardContent>
                <CardFooter>
                  <Button type="submit" className="w-full font-bold" disabled={isAuthLoading}>
                    {isAuthLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Authenticating...
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </CardFooter>
              </form>
            </Card>
          </div>
        ) : (
          /* Authenticated Panel Form */
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-center flex-wrap gap-4">
              <div>
                <h1 className="text-4xl font-extrabold tracking-tight">Create Post</h1>
                <p className="text-muted-foreground mt-1">Images are converted to WebP on your device before upload</p>
              </div>
              <Button variant="outline" onClick={handleLogout} className="border-border hover:bg-destructive/15">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-8">
              <div className="space-y-6">
                <Card className="border">
                  <CardContent className="p-6 space-y-4">
                    {/* Post Title */}
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-foreground">Post Title</label>
                      <input
                        type="text"
                        placeholder="e.g. Crucible Knight Starscape"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary"
                        required
                      />
                    </div>

                    {/* Post Description */}
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-foreground">Description</label>
                      <textarea
                        placeholder="Write a description, story, or reference notes about the piece..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={5}
                        className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary resize-none leading-relaxed"
                        required
                      />
                    </div>

                    {/* Metadata grids */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Software Selector */}
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-foreground">Software Used</label>
                        <select
                          value={software}
                          onChange={(e) => setSoftware(e.target.value as Software)}
                          className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                          {SOFTWARE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Genre Selector */}
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-foreground">Genre</label>
                        <select
                          value={genre}
                          onChange={(e) => setGenre(e.target.value as Genre)}
                          className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                          {GENRE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Date */}
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-foreground">Date (Formatted String)</label>
                        <input
                          type="text"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary"
                          required
                        />
                      </div>

                      {/* Time taken */}
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-foreground">Time Taken (Optional)</label>
                        <input
                          type="text"
                          placeholder="e.g. 5h 49m"
                          value={timeTaken}
                          onChange={(e) => setTimeTaken(e.target.value)}
                          className="bg-background border border-border rounded-lg px-4 py-3 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Settings Card */}
                <Card className="border">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-base mb-4">Post Settings</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {/* isDigital */}
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isDigital}
                          onChange={(e) => setIsDigital(e.target.checked)}
                          className="w-5 h-5 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                        <div className="text-sm">
                          <span className="font-semibold block">Digital Artwork</span>
                          <span className="text-muted-foreground text-xs">Uncheck for physical pieces</span>
                        </div>
                      </label>

                      {/* isFavorite */}
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isFavorite}
                          onChange={(e) => setIsFavorite(e.target.checked)}
                          className="w-5 h-5 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                        <div className="text-sm">
                          <span className="font-semibold block">Mark as Favorite</span>
                          <span className="text-muted-foreground text-xs">Highlights with a heart badge</span>
                        </div>
                      </label>

                      {/* isCollab */}
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isCollab}
                          onChange={(e) => setIsCollab(e.target.checked)}
                          className="w-5 h-5 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                        <div className="text-sm">
                          <span className="font-semibold block">Collaboration</span>
                          <span className="text-muted-foreground text-xs">Include on Collab page</span>
                        </div>
                      </label>

                      {/* isSecret */}
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isSecret}
                          onChange={(e) => setIsSecret(e.target.checked)}
                          className="w-5 h-5 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                        <div className="text-sm">
                          <span className="font-semibold block">Secret Artwork</span>
                          <span className="text-muted-foreground text-xs">Unlocked via Easter Egg</span>
                        </div>
                      </label>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Upload Zone & Previews */}
              <div className="space-y-6">
                <Card className="border h-full flex flex-col justify-between overflow-hidden">
                  <CardHeader className="bg-muted/50 p-4 border-b">
                    <CardTitle className="text-sm font-bold">Media Upload</CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 flex-1 flex flex-col justify-center items-center gap-4">
                    {mediaPreview ? (
                      <div className="w-full relative aspect-square rounded-lg border border-border bg-black/5 dark:bg-black/20 overflow-hidden group">
                        {mediaFile?.type.startsWith("video/") ? (
                          <video src={mediaPreview} controls className="w-full h-full object-contain" />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mediaPreview} alt="Preview" className="w-full h-full object-contain" />
                        )}
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setMediaFile(null)
                              setMediaPreview(null)
                              if (fileInputRef.current) fileInputRef.current.value = ""
                            }}
                          >
                            Replace File
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full aspect-square border-2 border-dashed border-border rounded-lg flex flex-col justify-center items-center gap-3 cursor-pointer hover:border-primary/50 transition-colors p-6 text-center"
                      >
                        <div className="bg-primary/5 rounded-full p-4 text-primary">
                          <Plus className="w-8 h-8" />
                        </div>
                        <div>
                          <p className="font-bold text-sm">Select Image or Video</p>
                          <p className="text-muted-foreground text-xs mt-1">PNG, JPG, WEBP, MP4, WEBM</p>
                        </div>
                      </div>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                    {mediaFile && (
                      <div className="flex gap-2 flex-wrap items-center">
                        <Badge variant="outline" className="flex items-center gap-1.5 py-1 px-2.5 bg-background">
                          {mediaFile.type.startsWith("video/") ? (
                            <Video className="w-3.5 h-3.5 text-blue-500" />
                          ) : (
                            <ImageIcon className="w-3.5 h-3.5 text-green-500" />
                          )}
                          <span className="truncate max-w-[150px]">{mediaFile.name}</span>
                        </Badge>
                        <span className="text-xs text-muted-foreground font-semibold">
                          ({(mediaFile.size / (1024 * 1024)).toFixed(2)} MB)
                        </span>
                      </div>
                    )}

                    {/* Additional images for the modal carousel */}
                    <div className="w-full space-y-2 border-t border-border pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold">Additional Images</p>
                          <p className="text-muted-foreground text-[10px]">
                            Shown in the detail carousel (WIPs, close-ups, alt versions)
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-xs shrink-0"
                          onClick={() => extraInputRef.current?.click()}
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" />
                          Add
                        </Button>
                      </div>

                      <input
                        ref={extraInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleExtraImagesChange}
                        className="hidden"
                      />

                      {extraImages.length > 0 && (
                        <ul className="space-y-1">
                          {extraImages.map((file, index) => (
                            <li
                              key={`${file.name}-${index}`}
                              className="flex items-center gap-2 text-xs bg-background border border-border rounded-md px-2 py-1"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-green-500 shrink-0" />
                              <span className="truncate flex-1">{file.name}</span>
                              <span className="text-muted-foreground shrink-0">
                                {(file.size / (1024 * 1024)).toFixed(1)} MB
                              </span>
                              <button
                                type="button"
                                onClick={() => removeExtraImage(index)}
                                className="text-muted-foreground hover:text-destructive shrink-0"
                                aria-label={`Remove ${file.name}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </CardContent>

                  <CardFooter className="bg-muted/50 p-4 border-t flex flex-col gap-3">
                    {uploadStatus === "processing" && (
                      <div className="w-full flex flex-col items-center justify-center p-3 gap-2 text-primary font-bold text-xs bg-primary/10 rounded-lg text-center leading-relaxed">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        {progress
                          ? `Uploading to R2 — file ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`
                          : "Converting to WebP..."}
                        <span className="text-[10px] text-muted-foreground block font-normal mt-0.5">
                          (Converted on your device and sent straight to R2. Please do not close the tab.)
                        </span>
                      </div>
                    )}

                    {uploadStatus === "success" && (
                      <div className="w-full flex items-center justify-center p-2 gap-2 text-green-600 dark:text-green-400 font-bold text-sm bg-green-500/10 rounded-lg border border-green-500/20">
                        <CheckCircle className="w-4 h-4" />
                        Post uploaded successfully!
                      </div>
                    )}

                    {uploadStatus === "error" && (
                      <div className="w-full p-3 text-destructive font-semibold text-xs bg-destructive/10 rounded-lg border border-destructive/20 text-center leading-relaxed">
                        ❌ {uploadError}
                      </div>
                    )}

                    <Button
                      type="submit"
                      className="w-full font-extrabold group"
                      disabled={isUploading || !mediaFile}
                    >
                      <Plus className="w-5 h-5 mr-2 shrink-0 group-hover:scale-110 transition-transform" />
                      Publish Post
                    </Button>
                  </CardFooter>
                </Card>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  )
}
