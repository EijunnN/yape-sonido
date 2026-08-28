import type { Metadata } from "next"
import { Archivo, Courier_Prime, Public_Sans } from "next/font/google"
import "./globals.css"

/**
 * Tres caras, elegidas como objetos del mundo del papel moneda:
 *   valor — Archivo, grotesca industrial de gran peso: la denominación impresa.
 *   ui    — Public Sans, cara institucional de documento oficial, legible a 13px.
 *   serie — Courier Prime, la numeración de máquina de un impreso de valor. Se usa solo
 *           donde hay medición o serie real, nunca como disfraz de "técnico".
 */
const valor = Archivo({
  subsets: ["latin"],
  variable: "--f-valor",
  weight: ["600", "700", "800"],
})

const ui = Public_Sans({
  subsets: ["latin"],
  variable: "--f-ui",
})

const serie = Courier_Prime({
  subsets: ["latin"],
  variable: "--f-serie",
  weight: ["400", "700"],
})

export const metadata: Metadata = {
  title: "Cobros del día",
  description: "Cuánto entró, quién pagó y por qué teléfono",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${valor.variable} ${ui.variable} ${serie.variable}`}>
      <body className="min-h-screen antialiased">
        {/*
          THESIS: El registro de cobros con la gramática del papel moneda — cada día una
          emisión, cada cobro su serie. Refusa el dashboard de tarjetas con KPI y gráfico.
          OWN-WORLD: Papel de seguridad gris-verde y tinta petróleo; guilloche fino solo en
          la cédula del día; tintas de denominación peruana por teléfono; Archivo para el
          valor, Public Sans para la interfaz, Courier Prime para series.
          STORY: El encargado ve si el número es confiable, cuánto entró y por qué teléfono,
          y encuentra un cobro concreto en segundos.
          FIRST VIEWPORT: Cédula del día a sangre — valor a escala de denominación sobre
          guilloche, serie al borde, teléfonos como emisiones; debajo, buscador y cinta por horas.
          FORM: Grabado de Valor, candidato 6 de la lista ordenada; seed 902a2239.
          FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
        */}
        {children}
      </body>
    </html>
  )
}
