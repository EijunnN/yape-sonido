import { NextResponse } from "next/server"
import { and, eq, gt, isNull } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { generateToken, hashToken } from "@/lib/deviceAuth"
import { devices, pairingCodes, tenants } from "@/db/schema"

export const runtime = "nodejs"

const schema = z.object({
  /** Código de 6 dígitos que el dueño ve en el panel. */
  code: z.string().regex(/^\d{6}$/, "el código son 6 dígitos"),
  /** UUID que la app generó para este teléfono. */
  deviceId: z.string().min(8).max(100),
  label: z.string().max(80).nullish(),
})

/**
 * Vincula un teléfono con un negocio.
 *
 * El código es de un solo uso y caduca: sin eso, cualquiera que lo viera de reojo podría
 * enganchar su propio teléfono al negocio y ensuciar (o espiar) sus ventas.
 *
 * Devuelve el token UNA sola vez; en la base queda únicamente su hash.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "payload inválido" },
      { status: 400 }
    )
  }

  const { code, deviceId, label } = parsed.data

  const [pairing] = await db
    .select({ code: pairingCodes.code, tenantId: pairingCodes.tenantId, label: pairingCodes.label })
    .from(pairingCodes)
    .where(
      and(
        eq(pairingCodes.code, code),
        isNull(pairingCodes.usedAt),
        gt(pairingCodes.expiresAt, new Date())
      )
    )
    .limit(1)

  if (!pairing) {
    // Mismo mensaje para código inexistente, usado o caducado: no se le dice a un atacante
    // si acertó el código pero llegó tarde.
    return NextResponse.json({ error: "código inválido o caducado" }, { status: 400 })
  }

  const token = generateToken()

  // Si el teléfono ya estaba vinculado a este negocio, se le renueva el token en vez de
  // crear un duplicado: reinstalar la app no debe llenar la tabla de dispositivos muertos.
  // El nombre que el dueño escribió al generar el código manda sobre el modelo que reporta
  // el teléfono: "Caja principal" le dice algo, "SM-A165M" no.
  const deviceLabel = pairing.label?.trim() || label?.trim() || null

  const [device] = await db
    .insert(devices)
    .values({
      tenantId: pairing.tenantId,
      deviceId,
      label: deviceLabel,
      model: label?.trim() || null,
      tokenHash: hashToken(token),
    })
    .onConflictDoUpdate({
      target: [devices.tenantId, devices.deviceId],
      set: {
        tokenHash: hashToken(token),
        revokedAt: null,
        label: deviceLabel,
        model: label?.trim() || null,
      },
    })
    .returning({ id: devices.id })

  await db
    .update(pairingCodes)
    .set({ usedAt: new Date(), deviceId: device.id })
    .where(eq(pairingCodes.code, code))

  const [tenant] = await db
    .select({ name: tenants.name })
    .from(tenants)
    .where(eq(tenants.id, pairing.tenantId))
    .limit(1)

  return NextResponse.json({
    token,
    businessName: tenant?.name ?? null,
  })
}
