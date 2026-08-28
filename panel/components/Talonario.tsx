import Link from "next/link"
import { monto } from "@/lib/queries"
import { IconoCalendario } from "./Iconos"

/**
 * Los últimos días como talones de un talonario: cada uno con su fecha y lo que se emitió.
 *
 * Sustituye al gráfico de línea. Un comerciante no necesita interpretar una curva; necesita
 * comparar hoy con ayer y poder abrir cualquiera de los dos.
 *
 * La medida se imprime como una columna de tinta que se levanta desde una línea base
 * visible. Sin esa base, un rectángulo gris suelto se lee como un cargador a medio pintar
 * en vez de como una cantidad — que es exactamente lo que pasaba.
 */
export function Talonario({
  dias,
  diaActivo,
}: {
  dias: { dia: string; totalCents: number }[]
  diaActivo: string
}) {
  const techo = Math.max(...dias.map((d) => d.totalCents), 1)

  // Del más reciente al más antiguo: en un celular solo caben cinco talones, y el que
  // siempre tiene que estar a la vista es hoy.
  const orden = [...dias].reverse()

  return (
    <nav aria-label="Días anteriores" className="flex gap-px overflow-x-auto">
      {orden.map((d) => {
        const activo = d.dia === diaActivo
        const proporcion = d.totalCents / techo
        const fecha = new Date(`${d.dia}T12:00:00Z`)
        const dia = new Intl.DateTimeFormat("es-PE", {
          weekday: "short",
          timeZone: "America/Lima",
        }).format(fecha)
        const numero = new Intl.DateTimeFormat("es-PE", {
          day: "2-digit",
          timeZone: "America/Lima",
        }).format(fecha)

        return (
          <Link
            key={d.dia}
            href={`/?dia=${d.dia}`}
            aria-current={activo ? "page" : undefined}
            className={`flex min-w-[4.75rem] flex-1 flex-col gap-2 px-3 py-3 transition-colors ${
              activo
                ? "bg-[var(--tinta)] text-[var(--papel-alto)]"
                : "bg-[var(--papel-alto)] hover:bg-[var(--papel-hundido)]"
            }`}
          >
            <span
              className={`text-[11px] font-semibold uppercase tracking-wide ${
                activo ? "opacity-80" : "text-[var(--tinta-media)]"
              }`}
            >
              {dia} {numero}
            </span>

            {/* La columna mide sobre su base; la cifra dice el dato exacto. */}
            <span
              aria-hidden="true"
              className={`flex h-6 items-end border-b ${
                activo
                  ? "border-[color-mix(in_oklab,var(--papel)_45%,transparent)]"
                  : "border-[var(--linea-fuerte)]"
              }`}
            >
              {d.totalCents > 0 && (
                <span
                  className={`block w-3 ${activo ? "bg-[var(--papel-alto)]" : "bg-[var(--tinta)]"}`}
                  style={{ height: `${Math.max(3, Math.round(proporcion * 24))}px` }}
                />
              )}
            </span>

            <span className="cifra text-xs font-semibold">
              {d.totalCents === 0 ? "—" : monto(d.totalCents)}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

/**
 * Ir a una fecha concreta. El talonario solo llega siete días atrás; sin esto, un cobro de
 * hace dos semanas no se podía alcanzar por ningún camino.
 *
 * Conserva el teléfono y la búsqueda activos: cambiar de día no debe deshacer en silencio
 * el filtro que el usuario acaba de poner.
 */
export function IrAFecha({
  dia,
  maximo,
  telefono,
  busqueda,
}: {
  dia: string
  maximo: string
  telefono?: string
  busqueda?: string
}) {
  return (
    <form method="get" className="flex items-center gap-2">
      {telefono && <input type="hidden" name="telefono" value={telefono} />}
      {busqueda && <input type="hidden" name="q" value={busqueda} />}

      <label htmlFor="dia" className="flex items-center gap-1.5 text-xs text-[var(--tinta-media)]">
        <IconoCalendario size={13} />
        Ver otro día
      </label>
      {/*
        Se oculta el icono nativo del selector: es el glifo del sistema y desentona con el
        resto de la interfaz, que dibuja los suyos.
      */}
      <input
        type="date"
        id="dia"
        name="dia"
        defaultValue={dia}
        max={maximo}
        className="campo cifra rounded-sm px-2 py-1.5 text-xs [&::-webkit-calendar-picker-indicator]:opacity-45 [&::-webkit-calendar-picker-indicator]:hover:opacity-80"
      />
      <button
        type="submit"
        className="rounded-sm border border-[var(--linea-fuerte)] px-3 py-1.5 text-xs font-medium text-[var(--tinta-media)] transition-colors hover:border-[var(--tinta)] hover:text-[var(--tinta)]"
      >
        Ir
      </button>
    </form>
  )
}
