import type { Metadata } from "next"
import { Navbar } from "@/components/navbar"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Gamepad2, Palette, Laptop } from "lucide-react"
import { getArtworksList } from "@/lib/r2"
import type { Artwork } from "@/lib/types"

export const revalidate = false

export const metadata: Metadata = {
  title: "My Journey",
  description: "How I went from pencil and paper to a drawing tablet, a touchscreen laptop and finally Procreate.",
}

interface TimelineEvent {
  year: string
  title: string
  description: string
  icon: "art" | "game" | "laptop"
  color: string
}

const timelineEvents: TimelineEvent[] = [
  {
    year: "2026-Present",
    title: "Ipad time",
    description:
      "Thanks to a wonderful friend who gave me her old Ipad Pro 2017, i was able to upgrade my tools once again through the apple 1st gen pencil and procreate. This came at a perfect time as the nib in HPs pens tend to wear out very quickly, becoming unusable and costing a lot to replace consistently. Before even really using procreatem, its evident how superior the Ipad is with drawing with the lack of noticeable parralax and synergy.",
    icon: "art",
    color: "from-orange-500 to-red-500",
  },
  {
    year: "2024-2025",
    title: "From tablet to screen",
    description:
      "As i grew my skills, i also grew my desire to upgrade my laptop, and when i did i opted for one with a touch screen, a HP x360 pavillion. I started off with a random third party pen, but soon transitioned to a Hp MPP 2.0 Tilt pen. It took a bit of getting used to, and despite a few bugs (and it ending up less than ideal) i was able to utilise my new tech to improve my skills. I experimented with different types of media in this time, with animations both 2D and pixel.",
    icon: "art",
    color: "from-green-500 to-emerald-500",
  },
  {
    year: "2023-2024",
    title: "Moving to Digital",
    description:
      "This is when i got my first drawing tablet, a Huion h640p. A simple tablet with no screen that plugged into my laptop. I started off with sketchbook, learning the basics and getting used to it more before i really started to come into my own. And when i did i moved to krita, which allowed for a lot more freedom and features.",
    icon: "game",
    color: "from-violet-500 to-purple-500",
  },
  {
    year: "2019-2022",
    title: "The Beginning",
    description:
      "This was the year i started to draw properly with pencil and paper, I had drawn a bit previously, but not regularly. I experimented with all types of styles and shading and colours. One of my first drawings was of Tails the fox, and my friend encouraged me to keep drawing and maybe one day make an art page. Of course i said no as i would never be at that level but i guess she got the last laugh.",
    icon: "art",
    color: "from-pink-500 to-rose-500",
  },
]

const icons = { art: Palette, game: Gamepad2, laptop: Laptop } as const

/** "5h 49m", "2h", "45m" -> minutes. Anything unparseable contributes nothing. */
function minutesFrom(timeTaken: string | undefined): number {
  if (!timeTaken) return 0
  const hours = Number(timeTaken.match(/(\d+(?:\.\d+)?)\s*h/i)?.[1] ?? 0)
  const minutes = Number(timeTaken.match(/(\d+)\s*m/i)?.[1] ?? 0)
  return hours * 60 + minutes
}

/** Everything on this page is derived from the live catalog — nothing is hardcoded. */
function computeStats(artworks: Artwork[]) {
  const perYear = new Map<number, number>()
  let trackedMinutes = 0

  for (const art of artworks) {
    const year = new Date(art.date).getFullYear()
    if (!Number.isNaN(year)) perYear.set(year, (perYear.get(year) ?? 0) + 1)
    trackedMinutes += minutesFrom(art.timeTaken)
  }

  return {
    total: artworks.length,
    hours: Math.round(trackedMinutes / 60),
    years: [...perYear.entries()].sort((a, b) => a[0] - b[0]),
  }
}

export default async function JourneyPage() {
  const { myArtwork } = await getArtworksList()
  const stats = computeStats(myArtwork)
  const maxYear = Math.max(1, ...stats.years.map(([, count]) => count))

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="container mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="mb-12 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-balance">A lil bit about me:</h1>
        </div>

        {/* Stats — one compact row, derived live from the gallery catalog */}
        {stats.total > 0 && (
          <Card className="mb-12 mx-auto w-fit max-w-full px-5 py-4 overflow-x-auto">
            {/* items-stretch + justify-between puts every label on one line and
                every value on the baseline, whatever each block's natural height. */}
            <div className="flex items-stretch gap-5 sm:gap-7">
              <div className="flex flex-col justify-between">
                <p className="text-[11px] text-muted-foreground font-medium whitespace-nowrap">Pieces made</p>
                <p className="text-3xl font-semibold leading-none tabular-nums">{stats.total}</p>
              </div>

              <div className="w-px bg-border shrink-0" />

              <div className="flex flex-col justify-between">
                <p className="text-[11px] text-muted-foreground font-medium whitespace-nowrap">Hours logged</p>
                <p className="text-3xl font-semibold leading-none tabular-nums">{stats.hours}</p>
              </div>

              <div className="w-px bg-border shrink-0" />

              {/* Pieces per year — one series, so the counts on the caps stand in for an axis */}
              <div className="flex flex-col justify-between gap-2">
                <p className="text-[11px] text-muted-foreground font-medium whitespace-nowrap">Pieces per year</p>
                <div className="flex items-end gap-2 h-14">
                  {stats.years.map(([year, count]) => (
                    <div key={year} className="w-9 flex flex-col items-center gap-1 h-full justify-end">
                      <span className="text-[10px] font-semibold tabular-nums leading-none">{count}</span>
                      <div
                        className="w-full bg-primary rounded-t-sm hover:opacity-80 transition-opacity"
                        // Floor keeps a lean year from collapsing into an invisible sliver.
                        style={{ height: `${Math.max(12, (count / maxYear) * 100)}%` }}
                        title={`${year}: ${count} pieces`}
                      />
                      <span className="text-[10px] text-muted-foreground tabular-nums leading-none">{year}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Timeline */}
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold mb-8 text-center">The Timeline</h2>

          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-8 md:left-1/2 top-0 bottom-0 w-0.5 bg-border" />

            <div className="space-y-12">
              {timelineEvents.map((event, index) => {
                const Icon = icons[event.icon]
                const isEven = index % 2 === 0

                return (
                  <div
                    key={event.year}
                    // Staggered entrance runs purely in CSS, so this page ships no JS of its own.
                    style={{ animationDelay: `${index * 150}ms` }}
                    className={`timeline-item relative flex items-center ${
                      isEven ? "md:flex-row" : "md:flex-row-reverse"
                    } flex-col md:gap-8`}
                  >
                    {/* Year badge - centered on timeline */}
                    <div className="absolute left-8 md:left-1/2 -translate-x-1/2 z-10">
                      <div className={`bg-gradient-to-br ${event.color} p-3 rounded-full shadow-lg`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                    </div>

                    {/* Content card */}
                    <div
                      className={`w-full md:w-[calc(50%-2rem)] ml-20 md:ml-0 ${
                        isEven                       }`}
                    >
                      <Card className="p-6 transition-all duration-300 hover:shadow-lg hover:scale-[1.02]">
                        <div className="flex items-center gap-3 mb-3">
                          <Badge className={`bg-gradient-to-r ${event.color} text-white border-0`}>
                            {event.year}
                          </Badge>
                          <h3 className="text-xl font-bold text-balance">{event.title}</h3>
                        </div>
                        <p className="text-muted-foreground text-sm leading-relaxed text-pretty">{event.description}</p>
                      </Card>
                    </div>

                    {/* Spacer for the other side */}
                    <div className="hidden md:block w-[calc(50%-2rem)]" />
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        
      </main>
    </div>
  )
}
