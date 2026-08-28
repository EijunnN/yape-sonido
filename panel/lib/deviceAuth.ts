import { createHash, randomBytes } from "node:crypto"
import { and, eq, isNull } from "drizzle-orm"
import { db } from "./db"
import { devices, type Device } from "@/db/schema"

/**
 * Autenticación de los teléfonos capturadores.
 *
 * El token viaja en `Authorization: Bearer <token>` y en la base solo vive su SHA-256:
 * si alguien se lleva un volcado de la base, no obtiene tokens usables.
 */

/** Token opaco de 32 bytes. Se muestra una sola vez, al emparejar. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url")
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

/**
 * Resuelve el dispositivo a partir de la cabecera Authorization.
 *
 * La búsqueda es por hash con índice único, así que no hay comparación de secretos en
 * memoria: o el hash existe o no. No hace falta comparación en tiempo constante.
 *
 * @returns el dispositivo, o null si el token falta, no existe o fue revocado.
 */
export async function authenticateDevice(request: Request): Promise<Device | null> {
  const header = request.headers.get("authorization")
  if (!header?.startsWith("Bearer ")) return null

  const token = header.slice("Bearer ".length).trim()
  if (!token) return null

  const [device] = await db
    .select()
    .from(devices)
    .where(and(eq(devices.tokenHash, hashToken(token)), isNull(devices.revokedAt)))
    .limit(1)

  return device ?? null
}

/** Marca actividad del teléfono; alimenta el indicador "en línea" del dashboard. */
export async function touchDevice(id: string, heartbeat?: unknown): Promise<void> {
  await db
    .update(devices)
    .set({
      lastSeenAt: new Date(),
      ...(heartbeat === undefined ? {} : { lastHeartbeat: heartbeat }),
    })
    .where(eq(devices.id, id))
}
