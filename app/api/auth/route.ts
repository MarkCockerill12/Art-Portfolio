import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import {
  ADMIN_HINT_COOKIE,
  SESSION_COOKIE,
  clientKey,
  createSessionToken,
  hintCookieOptions,
  isAdminSession,
  isThrottled,
  recordFail,
  safeEqual,
  sessionCookieOptions,
} from "@/lib/auth"

export async function POST(request: Request) {
  const key = clientKey(request)
  if (isThrottled(key)) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 })
  }

  try {
    const { password } = await request.json()
    const expectedPassword = process.env.ADMIN_PASSWORD

    if (!expectedPassword) {
      return NextResponse.json(
        { error: "Administration password is not configured on the server environment" },
        { status: 500 },
      )
    }

    if (typeof password !== "string" || !safeEqual(password, expectedPassword)) {
      recordFail(key)
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 })
    }

    const cookieStore = await cookies()
    cookieStore.set(SESSION_COOKIE, createSessionToken(), sessionCookieOptions)
    cookieStore.set(ADMIN_HINT_COOKIE, "1", hintCookieOptions)
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function GET() {
  try {
    return NextResponse.json({ authenticated: await isAdminSession() })
  } catch {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies()
    cookieStore.delete(SESSION_COOKIE)
    cookieStore.delete(ADMIN_HINT_COOKIE)
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
