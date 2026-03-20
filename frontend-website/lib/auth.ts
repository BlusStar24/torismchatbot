import type { NextAuthOptions } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import { API_BASE_URL, withBasePath } from "@/lib/environment"

const requiredEnv = (key: string) => {
  const value = process.env[key]
  if (!value) {
    throw new Error(`Missing environment variable: ${key}`)
  }
  return value
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim()
        const password = credentials?.password
        if (!email || !password) {
          throw new Error("Vui lòng nhập email và mật khẩu.")
        }

        const response = await fetch(`${API_BASE_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        })

        const payload = await response.json().catch(() => null)
        if (!response.ok) {
          const detail =
            typeof payload?.detail === "string" ? payload.detail : "Thông tin đăng nhập không đúng."
          throw new Error(detail)
        }

        const user = payload?.user
        if (!user?.id) {
          throw new Error("Phản hồi đăng nhập không hợp lệ.")
        }

        return {
          id: user.id,
          email: user.email ?? email,
          name: user.name || user.email || email,
          provider: "credentials",
        }
      },
    }),
    GoogleProvider({
      clientId: requiredEnv("GOOGLE_CLIENT_ID"),
      clientSecret: requiredEnv("GOOGLE_CLIENT_SECRET"),
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        token.provider = account.provider
        token.accessToken = account.access_token
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        const userId =
          session.user.email ||
          (typeof token.email === "string" ? token.email : undefined) ||
          (typeof token.sub === "string" ? token.sub : undefined) ||
          session.user.id ||
          ""

        session.user.id = userId
        session.user.provider = (token.provider as string) || session.user.provider
      }
      return session
    },
  },
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: withBasePath("/login"),
    error: withBasePath("/login"),
  },
}
