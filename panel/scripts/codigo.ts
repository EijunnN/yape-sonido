/**
 * Genera un código de emparejamiento desde consola, sin pasar por el navegador.
 *
 *   bun scripts/codigo.ts               # para el único negocio
 *   bun scripts/codigo.ts mi-bodega     # para un negocio concreto (por slug)
 *
 * Útil para probar la vinculación y para dar de alta un teléfono sin acceso al panel.
 */
import { randomInt } from "node:crypto"
import { eq } from "drizzle-orm"
import { db } from "../lib/db"
import { pairingCodes, tenants } from "../db/schema"

const CODE_TTL_MINUTES = 15

const slug = process.argv[2]

const rows = slug
  ? await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1)
  : await db.select().from(tenants).limit(2)

if (rows.length === 0) {
  console.error("No hay ningún negocio. Créalo con: bun scripts/crear-negocio.ts ...")
  process.exit(1)
}

if (!slug && rows.length > 1) {
  console.error("Hay más de un negocio. Indica el slug:")
  for (const t of rows) console.error(`  bun scripts/codigo.ts ${t.slug}`)
  process.exit(1)
}

const tenant = rows[0]
const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60_000)

await db.insert(pairingCodes).values({
  code,
  tenantId: tenant.id,
  label: "Vinculado por consola",
  expiresAt,
})

console.log(`Negocio: ${tenant.name}`)
console.log(`Código : ${code}`)
console.log(`Caduca : ${expiresAt.toLocaleTimeString("es-PE")}`)
