import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import * as schema from "@/db/schema"

if (!process.env.DATABASE_URL) {
  throw new Error("Falta DATABASE_URL (cadena de conexión de Neon)")
}

/**
 * Cliente Drizzle sobre el driver HTTP de Neon.
 *
 * `neon-http` hace una petición HTTP por consulta: encaja con funciones serverless, donde
 * mantener un pool abierto no sirve de nada. La contrapartida es que no hay transacciones
 * interactivas — por eso la ingesta agrupa sus escrituras en sentencias únicas.
 */
export const db = drizzle(neon(process.env.DATABASE_URL), { schema })

export { schema }
