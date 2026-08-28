/**
 * Imprime un token de sesión válido para el primer usuario del panel.
 *
 * Lo usa el script de capturas para entrar sin teclear contraseña. Corre en la máquina que
 * ya tiene el SESSION_SECRET, así que no expone nada que no estuviera ya ahí.
 */
import { SignJWT } from "jose"
import { db } from "../lib/db"
import { users } from "../db/schema"

const [usuario] = await db.select().from(users).limit(1)
if (!usuario) {
  console.error("No hay ningún usuario. Créalo con: bun scripts/crear-negocio.ts ...")
  process.exit(1)
}

const secreto = process.env.SESSION_SECRET
if (!secreto) {
  console.error("Falta SESSION_SECRET")
  process.exit(1)
}

const token = await new SignJWT({
  userId: usuario.id,
  tenantId: usuario.tenantId,
  email: usuario.email,
})
  .setProtectedHeader({ alg: "HS256" })
  .setIssuedAt()
  .setExpirationTime("1h")
  .sign(new TextEncoder().encode(secreto))

console.log(token)
process.exit(0)
