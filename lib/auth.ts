import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

export const SESSION_COOKIE = "admin_session"

/**
 * Readable-by-JS marker that an admin session *might* exist. It grants nothing —
 * every write still verifies the signed session server-side — it just lets the
 * gallery skip the `/api/auth` round trip for the 99.9% of visitors who are not
 * the admin, so a normal page view costs zero serverless invocations.
 */
export const ADMIN_HINT_COOKIE = "admin_ui"

const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

/**
 * Session tokens are signed with the admin password — one secret to manage.
 * Changing the password therefore invalidates every existing session, which is
 * the behaviour you want from a password change anyway.
 */
function signingKey(): string {
  return process.env.ADMIN_PASSWORD || ""
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url")
}

/** Constant-time string compare that never throws on length mismatch. */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) {
    // Still burn the comparison so the timing profile stays flat.
    timingSafeEqual(bufA, bufA)
    return false
  }
  return timingSafeEqual(bufA, bufB)
}

/** Issues `<expiry>.<nonce>.<hmac>` — unforgeable without the signing key. */
export function createSessionToken(): string {
  const payload = `${Date.now() + SESSION_MAX_AGE * 1000}.${randomBytes(9).toString("base64url")}`
  return `${payload}.${sign(payload)}`
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !signingKey()) return false

  const lastDot = token.lastIndexOf(".")
  if (lastDot < 1) return false

  const payload = token.slice(0, lastDot)
  const signature = token.slice(lastDot + 1)
  if (!safeEqual(signature, sign(payload))) return false

  const expiry = Number(payload.slice(0, payload.indexOf(".")))
  return Number.isFinite(expiry) && expiry > Date.now()
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  maxAge: SESSION_MAX_AGE,
  path: "/",
  sameSite: "strict",
} as const

export const hintCookieOptions = { ...sessionCookieOptions, httpOnly: false } as const

/** Reads and verifies the admin session on the server. */
export async function isAdminSession(): Promise<boolean> {
  const store = await cookies()
  return verifySessionToken(store.get(SESSION_COOKIE)?.value)
}
