"use client"

import { useEffect } from "react"

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return
    if (process.env.NODE_ENV !== "production") return
    if (!("serviceWorker" in navigator)) return

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((error) => {
          console.error("Service worker registration failed", error)
        })
    }

    if (document.readyState === "complete") {
      register()
    } else {
      window.addEventListener("load", register)
    }

    return () => {
      window.removeEventListener("load", register)
    }
  }, [])

  return null
}
