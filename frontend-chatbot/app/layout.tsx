import type React from "react"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { Providers } from "./providers"

export const metadata: Metadata = {
  title: "TravelMate VietNam",
  description: "Trợ lý du lịch thông minh của bạn",
  generator: "v0.app",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/pwa-icon-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/pwa-icon-512x512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/pwa-icon-192x192.png",
    shortcut: "/pwa-icon-192x192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TravelMate VietNam",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
  themeColor: "#0d9488",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="vi">
      <head>
      <meta name="theme-color" content="#0d9488" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/pwa-icon-192x192.png" type="image/png" />
        <link rel="apple-touch-icon" href="/pwa-icon-192x192.png" />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
