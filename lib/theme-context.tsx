"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { THEMES, type Theme } from "@/lib/types"

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => void
}

export const THEME_STORAGE_KEY = "art-portfolio-theme"
const DEFAULT_THEME: Theme = "dark"

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

/**
 * Runs before first paint (injected in <body>) so the saved theme is applied
 * without the default-dark flash that a mount effect would cause.
 */
export const themeBootstrapScript = `try{document.body.classList.add("theme-"+(localStorage.getItem("${THEME_STORAGE_KEY}")||"${DEFAULT_THEME}"))}catch(e){document.body.classList.add("theme-${DEFAULT_THEME}")}`

const themeClasses = THEMES.map((t) => `theme-${t.value}`)

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Initialised from storage during hydration, so the class the bootstrap
  // script applied is never briefly replaced by the default.
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return DEFAULT_THEME
    return (localStorage.getItem(THEME_STORAGE_KEY) as Theme) || DEFAULT_THEME
  })

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    document.body.classList.remove(...themeClasses)
    document.body.classList.add(`theme-${theme}`)
  }, [theme])

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider")
  }
  return context
}
