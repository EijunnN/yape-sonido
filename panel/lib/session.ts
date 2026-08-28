import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { SignJWT, jwtVerify } from "jose"

/**
 * Sesión del panel: un JWT firmado guardado en cookie httpOnly.
 *
 * Se guarda el `tenantId` dentro del token para que cada consulta pueda filtrar por negocio
 * sin volver a la base. El token va firmado, así que el cliente no puede cambiarlo por el
 * de otro negocio.
 */

const COOKIE = "yape_panel_session"
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30 // 30 días

export type Session = {
  userId: string
  tenantId: string
  email: string
}

function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET
  if (!value) throw new Error("Falta SESSION_SECRET")
  return new TextEncoder().encode(value)
}

export async function createSession(session: Session): Promise<void> {
  const token = await new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret())

  const store = await cookies()
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  })
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies()
  const token = store.get(COOKIE)?.value
  if (!token) return null

  try {
    const { payload } = await jwtVerify(token, secret())
    return {
      userId: payload.userId as string,
      tenantId: payload.tenantId as string,
      email: payload.email as string,
    }
  } catch {
    // Firma inválida o expirada: se trata como "sin sesión".
    return null
  }
}

/** Para páginas que exigen sesión. Redirige en vez de devolver null. */
export async function requireSession(): Promise<Session> {
  const session = await getSession()
  if (!session) redirect("/login")
  return session
}

export async function destroySession(): Promise<void> {
  const store = await cookies()
  store.delete(COOKIE)
}
