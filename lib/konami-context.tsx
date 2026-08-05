"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

interface KonamiContextType {
  konamiUnlocked: boolean
}

const KonamiContext = createContext<KonamiContextType | undefined>(undefined)

const KONAMI_CODE = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
]

export function KonamiProvider({ children }: { children: ReactNode }) {
  const [konamiUnlocked, setKonamiUnlocked] = useState(false)
  // A ref, not state: the sequence must not re-render the whole tree (and
  // re-bind the listener) on every keystroke anywhere on the site.
  const sequenceRef = useRef<string[]>([])

  const celebrate = useCallback(async () => {
    // Loaded on demand so the confetti bundle never ships with the first paint.
    const confetti = (await import("canvas-confetti")).default
    const animationEnd = Date.now() + 5000
    const defaults = { startVelocity: 50, spread: 360, ticks: 120, zIndex: 9999 }

    const interval = setInterval(() => {
      if (Date.now() >= animationEnd) {
        clearInterval(interval)
        return
      }
      confetti({
        ...defaults,
        particleCount: 100,
        origin: { x: Math.random(), y: Math.random() - 0.2 },
        colors: ["#FFD700", "#FF69B4", "#00CED1", "#FF4500", "#9370DB", "#00FF00"],
      })
    }, 100)
  }, [])

  useEffect(() => {
    if (konamiUnlocked) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const sequence = [...sequenceRef.current, e.key].slice(-KONAMI_CODE.length)
      sequenceRef.current = sequence

      if (sequence.length !== KONAMI_CODE.length || !KONAMI_CODE.every((key, i) => key === sequence[i])) return

      setKonamiUnlocked(true)
      celebrate()
      toast("🎮 Secret Unlocked!", {
        description: "You've discovered the Konami code! Secret artworks and features are now visible.",
        duration: 5000,
      })
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [konamiUnlocked, celebrate])

  return <KonamiContext.Provider value={{ konamiUnlocked }}>{children}</KonamiContext.Provider>
}

export function useKonami() {
  const context = useContext(KonamiContext)
  if (context === undefined) {
    throw new Error("useKonami must be used within a KonamiProvider")
  }
  return context
}
