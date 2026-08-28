import { Guilloche } from "./Guilloche"
import { IconoAviso } from "./Iconos"
import { serieDelDia } from "@/lib/emisiones"
import { monto } from "@/lib/queries"

/**
 * La cédula del día: el total impreso con la gramática de un valor emitido.
 *
 * No es una tarjeta de métrica. El valor ocupa la posición de la denominación, la serie va
 * al borde como en un impreso de valor, y la línea de pie hace de texto de cédula en vez de
 * abrirse en tarjetas de estadística.
 *
 * Cuando falta una emisión —un teléfono caído— la cédula se imprime con sello: el total
 * sigue siendo cierto para lo que llegó, pero deja de presentarse como cerrado. Es el
 * principio del producto hecho material: un número en el que no se puede confiar no sirve.
 */
export function CedulaDelDia({
  totalCents,
  cobros,
  telefonos,
  mayorCents,
  diaISO,
  etiquetaDia,
  filtrado,
  emisionesFaltantes,
}: {
  totalCents: number
  cobros: number
  telefonos: number
  mayorCents: number
  diaISO: string
  etiquetaDia: string
  filtrado: string | null
  emisionesFaltantes: string[]
}) {
  const serie = serieDelDia(diaISO)
  const incompleta = emisionesFaltantes.length > 0

  // A sangre: la emisión llega al filo del papel. El margen del contenedor se anula con
  // márgenes negativos, porque una hoja de valor no flota dentro de una tarjeta.
  return (
    <section className="cedula imprime -mx-4 px-6 py-7 sm:-mx-6 sm:px-10 sm:py-10">
      <Guilloche
        className="pointer-events-none absolute -bottom-24 -right-20 h-72 w-72 text-[var(--papel)] sm:bottom-auto sm:-right-8 sm:-top-20 sm:h-[30rem] sm:w-[30rem]"
        opacidad={0.28}
      />
      {/*
        Dos velos de tinta, uno por cada dirección en que el texto corre.

        La columna cubre el valor y el título; la franja inferior cubre el sello y el
        microtexto, que van a todo lo ancho. Un solo velo de porcentaje dejaba la filigrana
        cruzando el sello en pantallas estrechas. La filigrana es material del mundo, pero
        ninguna palabra se lee sobre ella.
      */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[62%] bg-gradient-to-r from-[var(--tinta)] via-[var(--tinta)] to-transparent sm:w-[56%]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-[var(--tinta)] via-[var(--tinta)] to-transparent sm:h-[34%]"
      />
      {/* Doble filete de encuadre: el marco impreso de un documento de valor. */}
      <div className="cedula-borde" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[14px] border border-[color-mix(in_oklab,var(--papel)_12%,transparent)]"
      />

      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-sm font-semibold text-[color-mix(in_oklab,var(--papel)_78%,transparent)]">
            {filtrado ? `Cobrado por ${filtrado}` : "Cobrado"} · {etiquetaDia}
          </h1>
          <p className="serie shrink-0 text-[10px] text-[color-mix(in_oklab,var(--papel)_55%,transparent)]">
            {serie}
          </p>
        </div>

        {/* El signo se subordina a la cifra: acompaña la denominación, no compite con ella. */}
        <p className="valor mt-4 flex items-baseline gap-1.5 leading-none">
          <span className="text-lg font-semibold opacity-70 sm:text-xl">S/</span>
          <span className="text-[clamp(2.75rem,13vw,5rem)]">{monto(totalCents)}</span>
        </p>

        <p className="mt-5 max-w-prose text-xs leading-relaxed text-[color-mix(in_oklab,var(--papel)_62%,transparent)]">
          {cobros === 0
            ? "Sin cobros registrados en esta emisión."
            : `${cobros} ${cobros === 1 ? "cobro" : "cobros"} de ${telefonos} ${
                telefonos === 1 ? "teléfono" : "teléfonos"
              } · el mayor, S/ ${monto(mayorCents)}`}
        </p>

        {incompleta && <SelloIncompleta emisiones={emisionesFaltantes} />}

        <p className="microtexto mt-6 truncate" aria-hidden="true">
          {`${serie} · `.repeat(24)}
        </p>
      </div>
    </section>
  )
}

function SelloIncompleta({ emisiones }: { emisiones: string[] }) {
  const lista = emisiones.join(", ")

  return (
    <p
      className="serie mt-5 inline-flex items-center gap-2 border border-[var(--denom-naranja)] px-3 py-1.5 text-[10px] text-[color-mix(in_oklab,var(--denom-naranja)_78%,white)]"
      role="status"
    >
      <IconoAviso size={12} />
      Emisión incompleta · {lista} sin señal
    </p>
  )
}
