import { NextResponse } from "next/server"
import { and, eq, inArray, sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { authenticateDevice, touchDevice } from "@/lib/deviceAuth"
import { payments, rawEvents, type NewPayment, type NewRawEvent } from "@/db/schema"

export const runtime = "nodejs"

/** Epoch en milisegundos → Date. El teléfono siempre manda números. */
const epochMs = z.number().int().positive().transform((ms) => new Date(ms))

const eventSchema = z.object({
  hash: z.string().min(16).max(128),
  source: z.enum(["yape", "bcp", "other"]),
  packageName: z.string().max(200).nullish(),
  channelId: z.string().max(200).nullish(),
  title: z.string().max(500).nullish(),
  text: z.string().max(2000).nullish(),
  bigText: z.string().max(4000).nullish(),
  postTime: epochMs,
  capturedAt: epochMs.nullish(),
  parserVersion: z.number().int().nullish(),
  kind: z.enum(["PAYMENT_RECEIVED", "PAYMENT_UNPARSED", "NOISE", "UNKNOWN"]),
  amountCents: z.number().int().positive().nullish(),
  currency: z.string().length(3).nullish(),
  payerName: z.string().max(120).nullish(),
  securityCode: z.string().max(12).nullish(),
  operationCode: z.string().max(60).nullish(),
  /** Llega como texto JSON desde la app; se guarda como jsonb. */
  extras: z.string().max(20000).nullish(),
})

const payloadSchema = z.object({
  deviceId: z.string().max(100),
  sentAt: z.number().int().nullish(),
  parserVersion: z.number().int().nullish(),
  events: z.array(eventSchema).min(1).max(500),
})

/**
 * Recibe lotes de eventos capturados por un teléfono.
 *
 * Idempotente: la clave única (tenant_id, hash) hace que reenviar un lote no duplique nada.
 * La respuesta separa `accepted` de `duplicates` para que la app pueda marcar ambos como
 * subidos — un duplicado ya está a salvo del otro lado, insistir solo gastaría batería.
 */
export async function POST(request: Request) {
  const device = await authenticateDevice(request)
  if (!device) {
    return NextResponse.json({ error: "token inválido o revocado" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 })
  }

  const parsed = payloadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "payload inválido", detail: parsed.error.issues.slice(0, 5) },
      { status: 400 }
    )
  }

  const { events } = parsed.data
  const sentHashes = events.map((e) => e.hash)

  const rows: NewRawEvent[] = events.map((e) => ({
    tenantId: device.tenantId,
    deviceId: device.id,
    hash: e.hash,
    source: e.source,
    packageName: e.packageName ?? null,
    channelId: e.channelId ?? null,
    title: e.title ?? null,
    body: e.text ?? null,
    bigText: e.bigText ?? null,
    parserVersion: e.parserVersion ?? null,
    kind: e.kind,
    extras: safeJson(e.extras),
    postTime: e.postTime,
    capturedAt: e.capturedAt ?? null,
  }))

  // Un reintento de la app es normal, no un error. Pero un reenvío con una versión de
  // parser MÁS NUEVA sí trae información mejor: es como se corrigen los pagos que se
  // leyeron mal antes (p. ej. un monto mal calculado por una regla defectuosa).
  const inserted = await db
    .insert(rawEvents)
    .values(rows)
    .onConflictDoUpdate({
      target: [rawEvents.tenantId, rawEvents.hash],
      set: {
        kind: sql`excluded.kind`,
        parserVersion: sql`excluded.parser_version`,
      },
      setWhere: sql`${rawEvents.parserVersion} is null or excluded.parser_version > ${rawEvents.parserVersion}`,
    })
    .returning({ id: rawEvents.id, hash: rawEvents.hash })

  // Los pagos se derivan de los eventos recién insertados. Si esta segunda escritura
  // fallara, no se pierde nada: `payments` es regenerable desde `raw_events`.
  const byHash = new Map(inserted.map((r) => [r.hash, r.id]))
  const newPayments: NewPayment[] = events
    .filter((e) => e.kind === "PAYMENT_RECEIVED" && e.amountCents && byHash.has(e.hash))
    .map((e) => ({
      tenantId: device.tenantId,
      rawEventId: byHash.get(e.hash)!,
      deviceId: device.id,
      source: e.source,
      amountCents: e.amountCents!,
      currency: e.currency ?? "PEN",
      payerName: e.payerName ?? null,
      securityCode: e.securityCode ?? null,
      operationCode: e.operationCode ?? null,
      occurredAt: e.postTime,
    }))

  if (newPayments.length > 0) {
    await db
      .insert(payments)
      .values(newPayments)
      // Si el evento se reprocesó, el pago se corrige en lugar de quedarse con el valor viejo.
      .onConflictDoUpdate({
        target: payments.rawEventId,
        set: {
          amountCents: sql`excluded.amount_cents`,
          payerName: sql`excluded.payer_name`,
          securityCode: sql`excluded.security_code`,
          operationCode: sql`excluded.operation_code`,
          occurredAt: sql`excluded.occurred_at`,
        },
      })
  }

  // Un reproceso puede degradar un "pago" a ruido (p. ej. era una promoción mal leída).
  // En ese caso hay que retirar el pago: dejarlo inflaría los totales del negocio.
  const demoted = events
    .filter((e) => e.kind !== "PAYMENT_RECEIVED" && byHash.has(e.hash))
    .map((e) => byHash.get(e.hash)!)

  if (demoted.length > 0) {
    await db
      .delete(payments)
      .where(and(eq(payments.tenantId, device.tenantId), inArray(payments.rawEventId, demoted)))
  }

  await touchDevice(device.id)

  const acceptedHashes = new Set(inserted.map((r) => r.hash))
  return NextResponse.json({
    accepted: [...acceptedHashes],
    duplicates: sentHashes.filter((h) => !acceptedHashes.has(h)),
    payments: newPayments.length,
  })
}

/** Los extras son diagnóstico: si vienen corruptos se descartan, nunca tumban la ingesta. */
function safeJson(raw: string | null | undefined): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}
