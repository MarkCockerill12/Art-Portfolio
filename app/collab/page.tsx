import type { Metadata } from "next"
import { Navbar } from "@/components/navbar"
import { Gallery } from "@/components/gallery"
import { getArtworksList } from "@/lib/r2"

export const revalidate = false

export const metadata: Metadata = {
  title: "Collaborations",
  description: "Artworks created together with other artists.",
}

export default async function CollabPage() {
  const { myArtwork } = await getArtworksList()
  const collabArtwork = myArtwork.filter((art) => art.isCollab)

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="container mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-bold mb-3 text-balance">Collaborations</h1>
          <p className="text-lg text-muted-foreground max-w-2xl text-pretty">
            A collection of artworks created in collaboration with other talented artists.
          </p>
        </div>

        <Gallery artworks={collabArtwork} showControls={false} />
      </main>
    </div>
  )
}
