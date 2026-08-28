/**
 * Da de alta un negocio y su primer usuario.
 *
 *   bun scripts/crear-negocio.ts "Bodega Doña Rosa" rosa@correo.com miClave123
 *
 * Se hace por script y no por una pantalla de registro abierta: mientras el producto sea
 * de clientes captados a mano, un formulario público de alta solo sería superficie de ataque.
 */
import bcrypt from "bcryptjs"
import { eq } from "drizzle-orm"
import { db } from "../lib/db"
import { tenants, users } from "../db/schema"

const [name, email, password] = process.argv.slice(2)

if (!name || !email || !password) {
  console.error('Uso: bun scripts/crear-negocio.ts "Nombre del negocio" correo@ejemplo.com clave')
  process.exit(1)
}

if (password.length < 8) {
  console.error("La clave debe tener al menos 8 caracteres")
  process.exit(1)
}

const slug = name
  .toLowerCase()
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "") // quita tildes
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")

const normalizedEmail = email.trim().toLowerCase()

const [existing] = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1)
if (existing) {
  console.error(`Ya existe un usuario con el correo ${normalizedEmail}`)
  process.exit(1)
}

const [tenant] = await db.insert(tenants).values({ name, slug }).returning()

await db.insert(users).values({
  tenantId: tenant.id,
  email: normalizedEmail,
  passwordHash: await bcrypt.hash(password, 10),
})

console.log(`Negocio creado: ${tenant.name} (${tenant.slug})`)
console.log(`Usuario: ${normalizedEmail}`)
console.log("\nSiguiente paso: entra al panel, ve a /dispositivos y genera un código")
console.log("de 6 dígitos para vincular el teléfono desde la app.")
