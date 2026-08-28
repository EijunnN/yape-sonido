/**
 * Identidad visual de cada caja (teléfono).
 *
 * El dueño reconoce sus cajas por color antes que por nombre: el punto de color se repite
 * en la cinta de pagos, en las tarjetas y en los filtros, siempre el mismo para la misma
 * caja. El color se asigna por orden de alta, no por hash del id: así la primera caja es
 * siempre morada y el orden se mantiene estable y predecible al añadir teléfonos.
 */

export const COLORES_CAJA = [
  { nombre: "morado", color: "#7C3AED", suave: "#EDE4FF" },
  { nombre: "ámbar", color: "#C2700B", suave: "#FCEBD2" },
  { nombre: "verde", color: "#0B7A52", suave: "#D6F0E4" },
  { nombre: "azul", color: "#1E5FBF", suave: "#DCE8FC" },
  { nombre: "rosa", color: "#BE1D64", suave: "#FBDCE9" },
  { nombre: "cian", color: "#0E6E78", suave: "#D3EDF0" },
] as const

export type ColorCaja = (typeof COLORES_CAJA)[number]

export function colorDeCaja(indice: number): ColorCaja {
  return COLORES_CAJA[indice % COLORES_CAJA.length]
}

/**
 * Construye el índice de colores a partir del orden de alta de las cajas.
 * Se calcula una vez por página y se pasa a los componentes que lo necesiten.
 */
export function mapaDeColores(deviceIds: string[]): Map<string, ColorCaja> {
  return new Map(deviceIds.map((id, i) => [id, colorDeCaja(i)]))
}

/** Nombre a mostrar cuando la caja no tiene etiqueta puesta por el dueño. */
export function nombreDeCaja(label: string | null, model: string | null): string {
  return label?.trim() || model?.trim() || "Caja sin nombre"
}
