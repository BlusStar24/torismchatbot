import type React from "react"
import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { ChatbotWidget } from "@/components/chatbot-widget" // Ensure this import is added
import { AuthProvider } from "@/app/auth-context"
import { getServerLanguage } from "@/lib/server-language"

const _geist = Geist({ subsets: ["latin"] })
const _geistMono = Geist_Mono({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "TravelMate VietNam - Discover VietNamese Destinations",
  description:
    "Explore VietNam's most beautiful destinations with detailed travel guides, local insights, and personalized recommendations powered by AI",
  generator: "v0.app",
  manifest: "/manifest.json",
  icons: {
    icon: [
      {
        url: "/logo_travlemate.jpg",
        type: "image/jpeg",
      },
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/icons/apple-icon.png",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a1a" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const language = await getServerLanguage()

  return (
    <html lang={language}>
      <head>
        <meta name="theme-color" content="#0f172a" />
        <link rel="icon" href="/logo_travlemate.jpg" type="image/jpeg" />
        <link rel="shortcut icon" href="/logo_travlemate.jpg" type="image/jpeg" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/apple-icon.png" />
      </head>
      <body className={`font-sans antialiased`}>
        <AuthProvider>
          {children}
          <ChatbotWidget />
          <Analytics />
        </AuthProvider>
      </body>
    </html>
  )
}
