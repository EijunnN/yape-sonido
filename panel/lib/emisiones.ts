/**
 * Cada teléfono es una emisión con su propia tinta.
 *
 * Las tintas salen de las denominaciones peruanas, que el usuario distingue sin pensar. Se
 * asignan por orden de alta y no por hash del identificador: así la primera emisión es
 * siempre verde y el orden se mantiene estable cuando el negocio suma teléfonos.
 *
 * La tinta nunca lleva sola el significado: donde marca estado, va acompañada de forma o
 * palabra, porque el panel se lee bajo luz de calle y no todos distinguen los tonos.
 */

export const TINTAS = [
  { nombre: "verde", var: "var(--denom-verde)", hex: "#12654a" },
  { nombre: "naranja", var: "var(--denom-naranja)", hex: "#b1521c" },
  { nombre: "azul", var: "var(--denom-azul)", hex: "#1f4e87" },
  { nombre: "rosa", var: "var(--denom-rosa)", hex: "#98325c" },
  { nombre: "violeta", var: "var(--denom-violeta)", hex: "#4b3b86" },
  { nombre: "cian", var: "var(--denom-cian)", hex: "#0d5f68" },
] as const

export type Tinta = (typeof TINTAS)[number]

export function tintaPorIndice(indice: number): Tinta {
  return TINTAS[indice % TINTAS.length]
}

export function mapaDeTintas(ids: string[]): Map<string, Tinta> {
  return new Map(ids.map((id, i) => [id, tintaPorIndice(i)]))
}

/** Nombre visible de un teléfono cuando el dueño no le puso etiqueta. */
export function nombreTelefono(label: string | null, model: string | null): string {
  return label?.trim() || model?.trim() || "Teléfono sin nombre"
}

/**
 * Serie de la emisión del día: A-YYYYMMDD. Es el identificador que encabeza la cédula y da
 * al día su condición de emisión cerrada.
 */
export function serieDelDia(diaISO: string): string {
  return `A-${diaISO.replace(/-/g, "")}`
}
