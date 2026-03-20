'use client'

type Props = {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalErrorFallback({ error, reset }: Props) {
  console.error('Global error caught:', error)

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4 text-center text-white">
      <div className="max-w-md space-y-4 rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur">
        <p className="text-sm font-semibold uppercase tracking-widest text-red-300">Lỗi hệ thống</p>
        <h1 className="text-3xl font-bold">Đã xảy ra lỗi</h1>
        <p className="text-base text-slate-200">
          Ứng dụng gặp sự cố không mong muốn. Vui lòng thử lại.
        </p>
        <div className="text-sm text-slate-300">
          Mã lỗi: <span className="font-mono text-emerald-300">{error.digest ?? 'N/A'}</span>
        </div>
        <button
          onClick={() => reset()}
          className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-white transition hover:bg-emerald-400"
        >
          Thử lại
        </button>
      </div>
    </main>
  )
}
