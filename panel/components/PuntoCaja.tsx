/**
 * El distintivo de una caja: un punto de su color.
 *
 * Se repite en la cinta, en el desglose y en la lista de teléfonos, siempre igual, para que
 * el dueño identifique de dónde viene un cobro sin leer el nombre. Cuando la caja lleva rato
 * sin dar señal el punto se vacía — el color sigue diciendo cuál es, el relleno dice si está
 * viva. Así el estado no depende solo del color, que es invisible para quien no lo distingue.
 */
export function PuntoCaja({
  color,
  apagado = false,
  tamano = 8,
}: {
  color?: string
  apagado?: boolean
  tamano?: number
}) {
  const tono = color ?? "var(--tinta-suave)"

  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{
        width: tamano,
        height: tamano,
        background: apagado ? "transparent" : tono,
        border: apagado ? `2px solid ${tono}` : undefined,
      }}
    />
  )
}
