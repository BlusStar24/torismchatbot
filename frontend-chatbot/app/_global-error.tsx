"use client"

import GlobalErrorFallback from "@/components/global-error-fallback"

type Props = {
  error: Error & { digest?: string }
  reset: () => void
}

export const dynamic = "force-dynamic"
export const revalidate = 0
export const fetchCache = "force-no-store"

export default function GlobalError({ error, reset }: Props) {
  return (
    <html lang="vi">
      <body>
        <GlobalErrorFallback error={error} reset={reset} />
      </body>
    </html>
  )
}
