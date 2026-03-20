"use client"

import Link from "next/link"

export const dynamic = "force-dynamic"

export default function NotFound() {
  const handleBack = () => {
    if (typeof window !== "undefined") {
      window.history.back()
    }
  }

  return (
    <section className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-900">
      <div className="max-w-md space-y-6">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-500">404</p>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Không tìm thấy trang bạn yêu cầu
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          Có thể đường link đã bị thay đổi hoặc nội dung không còn tồn tại. Vui lòng quay lại trang chủ để tiếp tục
          khám phá TravelMate VietNam.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-teal-600 px-6 py-2 text-sm font-semibold text-white transition hover:bg-teal-500"
          >
            Về trang chủ
          </Link>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center justify-center rounded-full border border-slate-200 px-6 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Quay lại
          </button>
        </div>
      </div>
    </section>
  )
}
