import type { BloqueHora } from "@/lib/queries"
import { hora, monto } from "@/lib/queries"
import { nombreTelefono, type Tinta } from "@/lib/emisiones"

/**
 * Los cobros del día, cortados por hora.
 *
 * A más de 150 cobros diarios una lista plana es impracticable, así que cada hora es un
 * asiento con su subtotal y sus líneas. El correlativo de la izquierda es el número de
 * cobro del día: da la posición exacta de un pago dentro de la emisión, que es lo que se
 * cita cuando alguien reclama.
 */
export function CintaHoras({
  bloques,
  tintas,
  total,
}: {
  bloques: BloqueHora[]
  tintas: Map<string, Tinta>
  total: number
}) {
  // El correlativo cuenta desde el primer cobro del día, así que se numera desde el final.
  let correlativo = total

  return (
    <div>
      {bloques.map((bloque) => {
        const desde = correlativo
        correlativo -= bloque.pagos.length

        return (
          <section key={bloque.hora} className="filete-doble">
            <header className="sticky top-0 z-10 flex items-baseline justify-between gap-3 bg-[var(--papel)] py-2">
              <h3 className="serie text-[11px] text-[var(--tinta-media)]">
                {String(bloque.hora).padStart(2, "0")}:00
              </h3>
              <p className="cifra text-xs font-semibold text-[var(--tinta-media)]">
                {monto(bloque.totalCents)}
              </p>
            </header>

            <ol>
              {bloque.pagos.map((pago, i) => {
                const tinta = tintas.get(pago.deviceId)
                return (
                  <li
                    key={pago.id}
                    className={`flex items-baseline gap-3 py-2.5 ${i > 0 ? "filete" : ""}`}
                  >
                    <span
                      className="serie w-9 shrink-0 text-[10px] text-[var(--tinta-tenue)]"
                      aria-label={`Cobro número ${desde - i} del día`}
                    >
                      {String(desde - i).padStart(3, "0")}
                    </span>

                    <span
                      aria-hidden="true"
                      className="mt-1 h-3 w-[3px] shrink-0"
                      style={{ background: tinta?.var ?? "var(--tinta-tenue)" }}
                    />

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {pago.payerName ?? "Sin nombre"}
                      </span>
                      <span className="block text-xs text-[var(--tinta-media)]">
                        {hora(pago.occurredAt)} · {nombreTelefono(pago.deviceLabel, null)}
                        {pago.securityCode && (
                          <span className="serie ml-1 text-[10px]">{pago.securityCode}</span>
                        )}
                      </span>
                    </span>

                    <span className="cifra shrink-0 text-sm font-semibold">
                      {monto(pago.amountCents)}
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
