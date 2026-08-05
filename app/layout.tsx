import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { Geist } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { Toaster } from "sonner"
import { ThemeProvider, themeBootstrapScript } from "@/lib/theme-context"
import { KonamiProvider } from "@/lib/konami-context"
import { CookieBanner } from "@/components/cookie-banner"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://artmcportfolio.vercel.app"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Art Portfolio",
    template: "%s · Art Portfolio",
  },
  description: "Yeah its my art portfolio lol.",
  openGraph: {
    type: "website",
    siteName: "Art Portfolio",
    title: "Art Portfolio",
    description: "Yeah its my art portfolio lol.",
    url: siteUrl,
  },
  twitter: { card: "summary_large_image" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geist.variable} font-sans antialiased`} suppressHydrationWarning>
        {/* Applies the saved theme before first paint (no flash of the default theme). */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
        <ThemeProvider>
          <KonamiProvider>
            {children}
            <Toaster
              toastOptions={{
                classNames: {
                  toast: "bg-card text-card-foreground border border-border shadow-lg rounded-lg",
                  description: "text-muted-foreground",
                  actionButton: "bg-primary text-primary-foreground",
                },
              }}
            />
            <CookieBanner />
          </KonamiProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
