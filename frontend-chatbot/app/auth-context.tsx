"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import { SessionProvider, useSession, signIn, signOut } from "next-auth/react"
import { API_BASE_URL, withBasePath } from "@/lib/environment"

// Không dùng AUTH_BASE_PATH / AUTH_BASE_URL nữa

interface User {
  id: string
  email?: string
  name?: string
  provider?: string
  avatar?: string
}

interface AuthContextType {
  user: User | null
  isLoggedIn: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (params: { email: string; password: string; name?: string }) => Promise<void>
  loginWithGoogle: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function AuthStateProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession()

  const user: User | null = useMemo(() => {
    if (!session?.user) return null

    const id = session.user.id || session.user.email || ""

    return {
      id,
      email: session.user.email ?? undefined,
      name: session.user.name ?? session.user.email ?? undefined,
      provider: session.user.provider ?? "google",
      avatar: session.user.image ?? undefined,
    }
  }, [session])

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      isLoggedIn: status === "authenticated" && !!user,
      isLoading: status === "loading",

      // LOGIN CREDENTIALS
      login: async (email: string, password: string) => {
        const result = await signIn("credentials", {
          redirect: false,
          email,
          password,
          callbackUrl: withBasePath("/"),
        })
        if (result?.error) throw new Error(result.error)
      },

      // REGISTER
      register: async ({ email, password, name }) => {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        })

        if (!response.ok) {
          const errorBody = await response.json().catch(() => ({}))
          const msg =
            typeof errorBody?.detail === "string"
              ? errorBody.detail
              : "Không thể tạo tài khoản. Vui lòng thử lại."
          throw new Error(msg)
        }
      },

      // LOGIN GOOGLE
      loginWithGoogle: async () => {
        await signIn("google", { callbackUrl: withBasePath("/") })
      },

      // LOGOUT
      logout: async () => {
        await signOut({ callbackUrl: withBasePath("/") })
      },
    }),
    [status, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <AuthStateProvider>
        {children}
      </AuthStateProvider>
    </SessionProvider>
  )
}


export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth phải được sử dụng bên trong AuthProvider")
  return context
}
