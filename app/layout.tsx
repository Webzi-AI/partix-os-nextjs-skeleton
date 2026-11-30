import type { Metadata } from "next"
import { Geist_Mono, Inter, Noto_Sans_Hebrew } from "next/font/google"

import "./globals.css"
import { SiteHeader } from "@/components/site-header"
import { ThemeProvider } from "@/components/theme-provider"
import { DirectionProvider } from "@/components/ui/direction"
import { cn } from "@/lib/utils"

// Hebrew first: the page is right to left. Inter (the preset's font) has no Hebrew letters,
// so Noto Sans Hebrew follows it in the font stack (`--font-sans` in globals.css).
const inter = Inter({ subsets: ["latin"], variable: "--font-latin" })
const hebrew = Noto_Sans_Hebrew({
  subsets: ["hebrew"],
  variable: "--font-hebrew",
})
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  title: "Partix",
  robots: { index: false, follow: false },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="he"
      dir="rtl"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        inter.variable,
        hebrew.variable,
        fontMono.variable,
        "font-sans"
      )}
    >
      <body className="min-h-svh bg-background text-foreground">
        <ThemeProvider>
          <DirectionProvider direction="rtl">
            <SiteHeader />
            <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
              {children}
            </main>
          </DirectionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
