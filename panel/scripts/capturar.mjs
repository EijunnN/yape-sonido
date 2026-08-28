/**
 * Captura el panel en escritorio y en celular para revisar el diseño con datos reales.
 *
 *   SESSION_TOKEN=$(bun scripts/sesion-token.ts) node scripts/capturar.mjs [base] [salida]
 *
 * Corre en Node y no en Bun a propósito: el canal de depuración que usa Playwright para
 * hablar con Chrome no funciona bajo Bun en Windows.
 *
 * Usa el Chrome ya instalado (channel "chrome"), sin descargar navegadores.
 */
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright-core"

const base = process.argv[2] ?? "http://127.0.0.1:3000"
const salida = process.argv[3] ?? ".capturas"
const token = process.env.SESSION_TOKEN

if (!token) {
  console.error("Falta SESSION_TOKEN (genéralo con: bun scripts/sesion-token.ts)")
  process.exit(1)
}

await mkdir(salida, { recursive: true })

const navegador = await chromium.launch({ channel: "chrome" })

const vistas = [
  { nombre: "escritorio", width: 1440, height: 960, escala: 1 },
  { nombre: "celular", width: 390, height: 844, escala: 2 },
]

const rutas = [
  { nombre: "cobros", url: "/" },
  { nombre: "telefonos", url: "/dispositivos" },
  { nombre: "acceso", url: "/login", sinSesion: true },
]

for (const vista of vistas) {
  for (const ruta of rutas) {
    const contexto = await navegador.newContext({
      viewport: { width: vista.width, height: vista.height },
      deviceScaleFactor: vista.escala,
      locale: "es-PE",
      timezoneId: "America/Lima",
    })

    if (!ruta.sinSesion) {
      await contexto.addCookies([
        {
          name: "yape_panel_session",
          value: token,
          domain: "127.0.0.1",
          path: "/",
          httpOnly: true,
          sameSite: "Lax",
        },
      ])
    }

    const pagina = await contexto.newPage()
    await pagina.goto(`${base}${ruta.url}`, { waitUntil: "networkidle", timeout: 60000 })
    // Las fuentes cargan después del primer pintado; sin esperarlas la captura sale en
    // blanco. `document.fonts.ready` devuelve un objeto no serializable, así que se espera
    // dentro de la página y se devuelve un booleano.
    await pagina.evaluate(async () => {
      await document.fonts.ready
      return true
    })
    await pagina.waitForTimeout(600)

    const archivo = `${salida}/${vista.nombre}-${ruta.nombre}.png`
    await pagina.screenshot({ path: archivo, fullPage: true })
    console.log(archivo)

    await contexto.close()
  }
}

await navegador.close()
