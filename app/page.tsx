import { Navbar } from "@/components/navbar"
import { Gallery } from "@/components/gallery"
import { getArtworksList } from "@/lib/r2"

// Statically rendered and served from the CDN; admin writes revalidate the
// `artworks` cache tag, so new pieces appear without a rebuild.
export const revalidate = false

export default async function GalleryPage() {
  // Only the public list is rendered; secret pieces stay out of the payload
  // and are fetched client-side if the Konami code is entered.
  const { myArtwork } = await getArtworksList()

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="container mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-bold mb-3 text-balance">Look, some art stuff</h1>
        </div>

        <Gallery artworks={myArtwork} adminQueryShortcut />
      </main>
    </div>
  )
}
