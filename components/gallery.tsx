"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { VirtuosoGrid, type GridComponents } from "react-virtuoso"
import { ArtworkCard } from "@/components/artwork-card"
import { ArtworkModal } from "@/components/artwork-modal"
import { FilterPanel } from "@/components/filter-panel"
import { SortDropdown } from "@/components/sort-dropdown"
import { ViewModeToggle } from "@/components/view-mode-toggle"
import { Badge } from "@/components/ui/badge"
import { useKonami } from "@/lib/konami-context"
import { cn } from "@/lib/utils"
import type { Artwork, GalleryFilters, SortOption, ViewMode } from "@/lib/types"

interface GalleryProps {
  artworks: Artwork[]
  /** Sort/filter/view controls and virtualisation — off for the collab page. */
  showControls?: boolean
  /** Enables the `?admin` shortcut and Konami secret loading on the home page. */
  adminQueryShortcut?: boolean
}

const CATALOG_URL = `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL}/art-portfolio/artworks.json`

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true })

const monthYear = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" })

// Hoisted out of the component: inline `components` objects make Virtuoso
// remount every cell on each render.
const gridComponents: GridComponents = {
  List: ({ style, children, ...props }) => (
    <div
      {...props}
      style={{ ...style, display: "flex", flexWrap: "wrap", gap: "1.5rem" }}
      className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
    >
      {children}
    </div>
  ),
  Item: ({ children, style, ...props }) => (
    <div
      {...props}
      className="w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] mb-6"
      style={{ ...style, margin: 0 }}
    >
      {children}
    </div>
  ),
}

const EMPTY_FILTERS: GalleryFilters = {
  software: [],
  genre: [],
  isDigital: null,
  favoritesOnly: false,
}

export function Gallery({ artworks, showControls = true, adminQueryShortcut = false }: GalleryProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("grid")
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null)
  const [sortBy, setSortBy] = useState<SortOption>("date-desc")
  const [filters, setFilters] = useState<GalleryFilters>(EMPTY_FILTERS)
  const [isAdmin, setIsAdmin] = useState(false)
  const [secretArtwork, setSecretArtwork] = useState<Artwork[]>([])
  const { konamiUnlocked } = useKonami()
  const router = useRouter()

  // `?admin` on the home page jumps straight to the dashboard.
  useEffect(() => {
    if (adminQueryShortcut && new URLSearchParams(window.location.search).has("admin")) {
      router.replace("/admin")
    }
  }, [adminQueryShortcut, router])

  // Only ask the server about the session when the login left its (unprivileged)
  // marker cookie behind — a normal visit makes no request at all.
  useEffect(() => {
    if (!document.cookie.includes("admin_ui=1")) return

    let active = true
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => active && setIsAdmin(Boolean(data.authenticated)))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Secret pieces are never part of the page payload: they are pulled straight
  // from the R2 catalog on unlock, and the unlock itself is not persisted.
  useEffect(() => {
    if (!konamiUnlocked || !adminQueryShortcut || secretArtwork.length) return

    let active = true
    fetch(CATALOG_URL)
      .then((res) => res.json())
      .then((data) => active && setSecretArtwork(data.secretArtwork ?? []))
      .catch((err) =>
        // Reading the catalog from the browser needs a CORS rule on the bucket.
        console.error("Could not load secret artworks from R2 (check the bucket CORS policy)", err),
      )
    return () => {
      active = false
    }
  }, [konamiUnlocked, adminQueryShortcut, secretArtwork.length])

  // Server-rendered data is already fresh; a write just re-runs the server render.
  const refresh = useCallback(() => router.refresh(), [router])

  const allArtwork = useMemo(
    () => (konamiUnlocked && secretArtwork.length ? [...artworks, ...secretArtwork] : artworks),
    [konamiUnlocked, artworks, secretArtwork],
  )

  const filteredAndSortedArtwork = useMemo(() => {
    const result = allArtwork.filter(
      (art) =>
        (filters.software.length === 0 || (art.software && filters.software.includes(art.software))) &&
        (filters.genre.length === 0 || (art.genre && filters.genre.includes(art.genre))) &&
        (filters.isDigital === null || art.isDigital === filters.isDigital) &&
        (!filters.favoritesOnly || art.isFavorite),
    )

    // Parse each date once instead of on every comparison.
    const time = new Map(result.map((art) => [art.id, new Date(art.date).getTime()]))

    return result.sort((a, b) => {
      switch (sortBy) {
        case "date-desc":
          return time.get(b.id)! - time.get(a.id)!
        case "date-asc":
          return time.get(a.id)! - time.get(b.id)!
        case "title-asc":
          return collator.compare(a.title, b.title)
        case "title-desc":
          return collator.compare(b.title, a.title)
        default:
          return 0
      }
    })
  }, [filters, sortBy, allArtwork])

  const favoriteCount = useMemo(() => allArtwork.filter((a) => a.isFavorite).length, [allArtwork])

  const modal = (
    <ArtworkModal
      artwork={selectedArtwork}
      open={!!selectedArtwork}
      onOpenChange={(open) => {
        if (!open) setSelectedArtwork(null)
      }}
      isAdmin={isAdmin}
      onArtworkUpdated={refresh}
    />
  )

  if (!showControls) {
    return (
      <>
        {filteredAndSortedArtwork.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-2xl font-semibold mb-2">No collaborations found yet</p>
            <p className="text-muted-foreground">Check back later for collaborative projects!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredAndSortedArtwork.map((item, index) => (
              <ArtworkCard
                key={item.id}
                artwork={item}
                viewMode="grid"
                onSelect={setSelectedArtwork}
                priority={index < 4}
              />
            ))}
          </div>
        )}
        {modal}
      </>
    )
  }

  return (
    <>
      {/* Controls */}
      <div className="flex flex-col gap-4 mb-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="bg-background/60 backdrop-blur-md px-4 py-2 rounded-full border border-border/50 shadow-sm">
            <p className="text-sm text-muted-foreground font-medium">
              {filteredAndSortedArtwork.length} of {allArtwork.length} artworks • {favoriteCount} favorites
              {konamiUnlocked && <span className="ml-2 text-yellow-500 font-bold">🎮 Secrets Unlocked!</span>}
            </p>
          </div>

          <div className="flex gap-2 flex-wrap items-center">
            <SortDropdown sortBy={sortBy} onSortChange={setSortBy} />
            <ViewModeToggle viewMode={viewMode} onViewModeChange={setViewMode} />
          </div>
        </div>

        <FilterPanel filters={filters} onFilterChange={setFilters} />
      </div>

      {/* Gallery */}
      {filteredAndSortedArtwork.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-2xl font-semibold mb-2">No artwork found</p>
          <p className="text-muted-foreground">Try adjusting your filters to see more results</p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="w-full min-h-[500px]">
          <VirtuosoGrid
            useWindowScroll
            totalCount={filteredAndSortedArtwork.length}
            overscan={200}
            components={gridComponents}
            itemContent={(index) => {
              const item = filteredAndSortedArtwork[index]
              return (
                <ArtworkCard
                  artwork={item}
                  viewMode="grid"
                  onSelect={setSelectedArtwork}
                  priority={index < 4}
                />
              )
            }}
          />
        </div>
      ) : (
        <div className="relative max-w-6xl mx-auto p-4">
          {/* Central Line */}
          <div className="absolute left-4 md:left-1/2 top-0 bottom-0 w-0.5 bg-border -translate-x-1/2 md:translate-x-0" />

          <div className="space-y-12">
            {filteredAndSortedArtwork.map((artwork, index) => (
              <div
                key={artwork.id}
                className={cn(
                  "relative flex items-center justify-between md:justify-center gap-8",
                  index % 2 === 0 ? "md:flex-row" : "md:flex-row-reverse",
                )}
              >
                {/* Date Badge (Center) */}
                <div className="absolute left-4 md:left-1/2 -translate-x-1/2 z-10 flex flex-col items-center">
                  <Badge variant="outline" className="bg-background shadow-sm border-primary/50 whitespace-nowrap">
                    {monthYear.format(new Date(artwork.date))}
                  </Badge>
                  {/* Dot */}
                  <div className="w-3 h-3 rounded-full bg-primary mt-1 ring-4 ring-background" />
                </div>

                {/* Card Side */}
                <div className="w-full md:w-[calc(50%-3rem)] pl-12 md:pl-0">
                  <ArtworkCard
                    artwork={artwork}
                    viewMode="grid"
                    onSelect={setSelectedArtwork}
                    priority={index < 4}
                  />
                </div>

                {/* Spacer Side (Desktop only) */}
                <div className="hidden md:block w-[calc(50%-3rem)]" />
              </div>
            ))}
          </div>
        </div>
      )}

      {modal}
    </>
  )
}
