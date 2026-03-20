'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  console.error('Global error caught:', error)

  return (
    <html lang="vi">
      <body>
        <h2>Đã xảy ra lỗi không mong muốn.</h2>
        <p>Mã lỗi: {error.digest ?? 'N/A'}</p>
        <button onClick={() => reset()}>Thử lại</button>
      </body>
    </html>
  )
}

export const dynamic = 'force-dynamic'
