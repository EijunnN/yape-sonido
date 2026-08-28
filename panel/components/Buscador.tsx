import { IconoBuscar } from "./Iconos"

/**
 * Buscar un cobro concreto entre los del día: por nombre, por monto o por el código que el
 * cliente dicta. Es un formulario GET — la búsqueda vive en la URL, así que se comparte, se
 * recarga y se navega hacia atrás sin perderla, y funciona antes de que cargue el JavaScript.
 */
export function Buscador({
  valor,
  dia,
  telefono,
  resultados,
}: {
  valor: string
  dia?: string
  telefono?: string
  resultados: number | null
}) {
  return (
    <form method="get" role="search" className="flex flex-wrap items-center gap-2">
      {dia && <input type="hidden" name="dia" value={dia} />}
      {telefono && <input type="hidden" name="telefono" value={telefono} />}

      <div className="relative min-w-0 flex-1">
        <IconoBuscar
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tinta-tenue)]"
        />
        <input
          type="search"
          name="q"
          defaultValue={valor}
          placeholder="Nombre, monto o código"
          aria-label="Buscar un cobro por nombre, monto o código"
          className="campo w-full rounded-sm py-2.5 pl-9 pr-3 text-sm"
        />
      </div>

      <button
        type="submit"
        className="rounded-sm bg-[var(--tinta)] px-4 py-2.5 text-sm font-semibold text-[var(--papel-alto)]"
      >
        Buscar
      </button>

      {valor && (
        <p className="w-full text-xs text-[var(--tinta-media)]">
          {resultados === 0
            ? `Ningún cobro coincide con «${valor}» en este día.`
            : `${resultados} ${resultados === 1 ? "cobro" : "cobros"} para «${valor}».`}{" "}
          <a
            href={`/${dia ? `?dia=${dia}` : ""}`}
            className="underline underline-offset-2 hover:text-[var(--tinta)]"
          >
            Ver todos
          </a>
        </p>
      )}
    </form>
  )
}
