import Link from "next/link"
import { logout } from "@/lib/actions"

/** Dos destinos y la salida. Un panel de dos pantallas no necesita más navegación que esto. */
export function Nav({ actual }: { actual: "cobros" | "telefonos" }) {
  return (
    <nav className="mb-5 flex items-center justify-between gap-4 pb-1">
      <div className="flex items-center gap-4">
        <Enlace href="/" texto="Cobros" activo={actual === "cobros"} />
        <Enlace href="/dispositivos" texto="Teléfonos" activo={actual === "telefonos"} />
      </div>

      <form action={logout}>
        <button
          type="submit"
          className="text-sm text-[var(--tinta-tenue)] transition-colors hover:text-[var(--tinta)]"
        >
          Salir
        </button>
      </form>
    </nav>
  )
}

function Enlace({ href, texto, activo }: { href: string; texto: string; activo: boolean }) {
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`border-b-2 pb-1 text-sm font-semibold transition-colors ${
        activo
          ? "border-[var(--tinta)] text-[var(--tinta)]"
          : "border-transparent text-[var(--tinta-tenue)] hover:text-[var(--tinta-media)]"
      }`}
    >
      {texto}
    </Link>
  )
}
