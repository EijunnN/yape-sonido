/**
 * Resumen rápido de lo que hay en la base, sin abrir el navegador.
 *
 *   bun scripts/estado.ts
 *
 * Pensado para diagnosticar la captura: si el teléfono dice que subió y aquí no aparece
 * nada, el problema está en la ingesta, no en el teléfono.
 */
import { desc } from "drizzle-orm"
import { db } from "../lib/db"
import { devices, payments, rawEvents, tenants } from "../db/schema"

const allTenants = await db.select().from(tenants)
console.log(`Negocios: ${allTenants.map((t) => t.name).join(", ") || "ninguno"}`)

const allDevices = await db.select().from(devices)
console.log(`\nTeléfonos (${allDevices.length}):`)
for (const d of allDevices) {
  const seen = d.lastSeenAt ? d.lastSeenAt.toLocaleString("es-PE") : "nunca"
  console.log(`  · ${d.label ?? "sin nombre"} — última señal: ${seen}${d.revokedAt ? " (revocado)" : ""}`)
}

const events = await db
  .select()
  .from(rawEvents)
  .orderBy(desc(rawEvents.postTime))
  .limit(10)

console.log(`\nEventos crudos (${events.length} más recientes):`)
for (const e of events) {
  console.log(`  [${e.kind}] ${e.title} — ${e.body}`)
  console.log(`     fuente=${e.source} parser=v${e.parserVersion} ${e.postTime.toLocaleString("es-PE")}`)
}

const pagos = await db
  .select()
  .from(payments)
  .orderBy(desc(payments.occurredAt))
  .limit(10)

console.log(`\nPagos (${pagos.length} más recientes):`)
for (const p of pagos) {
  const soles = (p.amountCents / 100).toFixed(2)
  console.log(`  · S/ ${soles} de ${p.payerName ?? "?"} (cód. ${p.securityCode ?? "-"}) — ${p.occurredAt.toLocaleString("es-PE")}`)
}
