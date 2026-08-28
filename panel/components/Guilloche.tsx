/**
 * Guilloche: la roseta de líneas finas entrelazadas que protege un billete.
 *
 * Se dibuja como epitrocoides deterministas — sin azar, para que la misma cédula se imprima
 * igual en cada carga. Vive únicamente dentro de la cédula del día; sobre una lista de
 * cobros sería ruido, y en este producto el número siempre gana a la filigrana.
 */
export function Guilloche({
  className = "",
  trazos = 5,
  opacidad = 0.5,
}: {
  className?: string
  trazos?: number
  opacidad?: number
}) {
  const curvas = Array.from({ length: trazos }, (_, i) => trazo(i))

  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid slice"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="0.5"
        strokeLinecap="round"
        opacity={opacidad}
      >
        {curvas.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  )
}

/**
 * Una vuelta completa de epitrocoide, muestreada a paso fino.
 *
 * Los radios se eligen para que la roseta quede anular: con un radio base pequeño las
 * curvas se amontonan en el centro y el resultado es un disco sucio, no una filigrana.
 */
function trazo(indice: number): string {
  const R = 116 + indice * 7
  const r = 13 + indice
  const d = 26 - indice * 2
  const cx = 200
  const cy = 200
  const pasos = 720

  let camino = ""
  for (let i = 0; i <= pasos; i++) {
    const t = (i / pasos) * Math.PI * 2 * r
    const x = cx + (R + r) * Math.cos(t) - d * Math.cos(((R + r) / r) * t)
    const y = cy + (R + r) * Math.sin(t) - d * Math.sin(((R + r) / r) * t)
    camino += `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`
  }
  return camino + "Z"
}
