// Single source of truth for the artwork taxonomy.
// The literal unions below are derived from these arrays, so the admin form,
// the edit form and the filter panel can never drift out of sync with the type.
export const SOFTWARE_OPTIONS = ["Procreate", "Blender", "Krita", "Sketchbook", "Gale", "Other"] as const

export const GENRE_OPTIONS = [
  "Character Design",
  "Environment",
  "Concept Art",
  "Fan Art",
  "Original",
  "Study",
  "Illustration",
  "Sketch",
  "Pixel Art",
] as const

export type Software = (typeof SOFTWARE_OPTIONS)[number]
export type Genre = (typeof GENRE_OPTIONS)[number]

export interface Artwork {
  id: string
  title: string
  image: string
  thumbnail?: string // New standard for grid/previews
  images?: string[]  // Now represents only ADDITIONAL images, not duplicates
  videoUrl?: string
  description: string
  date: string
  software?: Software
  genre?: Genre
  isDigital: boolean
  isFavorite: boolean
  timeTaken?: string
  isCollab?: boolean
  isSecret?: boolean
}

export interface ArtworkCatalog {
  myArtwork: Artwork[]
  secretArtwork: Artwork[]
}

export interface GalleryFilters {
  software: string[]
  genre: string[]
  isDigital: boolean | null
  favoritesOnly: boolean
}

export const THEMES = [
  { value: "light", label: "Light Mode", emoji: "☀️" },
  { value: "dark", label: "Dark Mode", emoji: "🌙" },
  { value: "windowsxp", label: "Windows XP", emoji: "💻" },
  { value: "frutiger-aero", label: "Frutiger Aero", emoji: "💎" },
  { value: "frutiger-eco", label: "Frutiger Eco", emoji: "🌿" },
  { value: "macos", label: "macOS", emoji: "🍎" },
  { value: "gameboy", label: "Game Boy", emoji: "🎮" },
  { value: "vaporwave", label: "Vaporwave", emoji: "🌴" },
] as const

export type Theme = (typeof THEMES)[number]["value"]

export type ViewMode = "grid" | "timeline"

export type SortOption = "date-desc" | "date-asc" | "title-asc" | "title-desc"
