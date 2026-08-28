import { redirect } from "next/navigation"
import { eq } from "drizzle-orm"
import bcrypt from "bcryptjs"
import { Guilloche } from "@/components/Guilloche"
import { db } from "@/lib/db"
import { users } from "@/db/schema"
import { createSession, getSession } from "@/lib/session"

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  if (await getSession()) redirect("/")
  const { error } = await searchParams

  async function entrar(formData: FormData) {
    "use server"

    const email = String(formData.get("email") ?? "").trim().toLowerCase()
    const password = String(formData.get("password") ?? "")
    if (!email || !password) redirect("/login?error=1")

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1)

    // Se compara igual aunque el usuario no exista, para que el tiempo de respuesta no
    // revele qué correos están registrados.
    const hashInservible = "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin"
    const valida = await bcrypt.compare(password, user?.passwordHash ?? hashInservible)

    if (!user || !valida) redirect("/login?error=1")

    await createSession({ userId: user.id, tenantId: user.tenantId, email: user.email })
    redirect("/")
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="cedula relative rounded-sm px-7 py-8">
          <Guilloche
            className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 text-[var(--papel)]"
            opacidad={0.2}
          />
          <div className="cedula-borde rounded-sm" />
          <div className="relative">
            <h1 className="valor text-3xl leading-none">Cobros</h1>
            <p className="mt-2 text-sm text-[color-mix(in_oklab,var(--papel)_62%,transparent)]">
              Todo lo que te yapean, en un solo registro.
            </p>
          </div>
        </div>

        <form action={entrar} className="mt-px space-y-4 bg-[var(--papel-alto)] px-7 py-7">
          {error && (
            <p className="border border-[var(--denom-naranja)] px-3 py-2 text-sm">
              Ese correo y esa contraseña no coinciden. Vuelve a intentarlo.
            </p>
          )}

          <label className="block">
            <span className="text-sm font-medium">Correo</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              className="campo mt-1.5 w-full rounded-sm px-3 py-2.5 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Contraseña</span>
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className="campo mt-1.5 w-full rounded-sm px-3 py-2.5 text-sm"
            />
          </label>

          <button
            type="submit"
            className="w-full rounded-sm bg-[var(--tinta)] px-4 py-2.5 text-sm font-semibold text-[var(--papel-alto)]"
          >
            Entrar
          </button>
        </form>
      </div>
    </main>
  )
}
