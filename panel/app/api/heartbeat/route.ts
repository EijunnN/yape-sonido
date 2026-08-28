import { NextResponse } from "next/server"
import { z } from "zod"
import { authenticateDevice, touchDevice } from "@/lib/deviceAuth"

export const runtime = "nodejs"

const schema = z.object({
  deviceId: z.string().max(100),
  at: z.number().int().nullish(),
  /** Si el permiso de acceso a notificaciones sigue activo. */
  listenerConnected: z.boolean().nullish(),
  /** Cuántos eventos esperan subida: si crece, hay problema de red. */
  pendingEvents: z.number().int().nonnegative().nullish(),
  appVersion: z.string().max(40).nullish(),
})

/**
 * Latido del teléfono.
 *
 * Sin esto, un teléfono apagado se ve en el dashboard igual que un día sin ventas. El
 * cliente necesita poder distinguir "no vendí nada" de "dejé de estar escuchando".
 */
export async function POST(request: Request) {
  const device = await authenticateDevice(request)
  if (!device) {
    return NextResponse.json({ error: "token inválido o revocado" }, { status: 401 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: "payload inválido" }, { status: 400 })
  }

  await touchDevice(device.id, {
    ...parsed.data,
    receivedAt: Date.now(),
  })

  return NextResponse.json({ ok: true })
}
