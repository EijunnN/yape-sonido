import { randomInt } from "node:crypto"
import { revalidatePath } from "next/cache"
import { and, eq } from "drizzle-orm"
import { Nav } from "@/components/Nav"
import { IconoFlechaDer, IconoSinSenal, IconoTelefono } from "@/components/Iconos"
import { db } from "@/lib/db"
import { devices, pairingCodes } from "@/db/schema"
import { mapaDeTintas, nombreTelefono } from "@/lib/emisiones"
import {
  estaEnLinea,
  finDelDia,
  getTelefonos,
  inicioDelDia,
  minutosDesde,
  monto,
  tiempoRelativo,
} from "@/lib/queries"
import { requireSession } from "@/lib/session"

export const dynamic = "force-dynamic"

/** Ventana corta a propósito: un código que vive horas es un código que se filtra. */
const MINUTOS_VIGENCIA = 15

export default async function TelefonosPage() {
  const session = await requireSession()
  const desde = inicioDelDia()

  const [telefonos, codigos] = await Promise.all([
    getTelefonos(session.tenantId, { desde, hasta: finDelDia(desde) }),
    db.select().from(pairingCodes).where(eq(pairingCodes.tenantId, session.tenantId)),
  ])

  const tintas = mapaDeTintas(telefonos.map((t) => t.id))
  const vigentes = codigos
    .filter((c) => !c.usedAt && c.expiresAt > new Date())
    .sort((a, b) => b.expiresAt.getTime() - a.expiresAt.getTime())

  async function generarCodigo(formData: FormData) {
    "use server"
    const session = await requireSession()
    const nombre = String(formData.get("nombre") ?? "").trim()
    if (!nombre) return

    // Seis dígitos con randomInt (generador criptográfico): Math.random sería adivinable.
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0")

    await db.insert(pairingCodes).values({
      code,
      tenantId: session.tenantId,
      label: nombre,
      expiresAt: new Date(Date.now() + MINUTOS_VIGENCIA * 60_000),
    })

    revalidatePath("/dispositivos")
  }

  async function renombrar(formData: FormData) {
    "use server"
    const session = await requireSession()
    const id = String(formData.get("id"))
    const nombre = String(formData.get("nombre") ?? "").trim()
    if (!nombre) return

    await db
      .update(devices)
      .set({ label: nombre })
      .where(and(eq(devices.id, id), eq(devices.tenantId, session.tenantId)))

    revalidatePath("/dispositivos")
    revalidatePath("/")
  }

  async function desconectar(formData: FormData) {
    "use server"
    const session = await requireSession()
    const id = String(formData.get("id"))

    // El filtro por negocio impide desconectar el teléfono de otro pasando un id ajeno: el
    // id viene de un formulario, así que es dato del cliente y no se puede confiar en él.
    await db
      .update(devices)
      .set({ revokedAt: new Date() })
      .where(and(eq(devices.id, id), eq(devices.tenantId, session.tenantId)))

    revalidatePath("/dispositivos")
    revalidatePath("/")
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-5 sm:px-6">
      <Nav actual="telefonos" />

      <h1 className="valor text-3xl leading-none">Teléfonos</h1>
      <p className="mt-2 max-w-prose text-sm text-[var(--tinta-media)]">
        Cada teléfono con la app registra los yapes que le llegan y los manda aquí. El nombre
        que le pongas es el que verás en cada cobro.
      </p>

      <section className="mt-9">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--tinta-media)]">Conectar uno nuevo</h2>

        <form action={generarCodigo} className="flex flex-wrap gap-2">
          <input
            name="nombre"
            required
            maxLength={40}
            placeholder="Cómo se llama — Caja principal, Delivery, Local 2"
            aria-label="Nombre del teléfono"
            className="campo min-w-0 flex-1 rounded-sm px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-sm bg-[var(--tinta)] px-4 py-2.5 text-sm font-semibold text-[var(--papel-alto)]"
          >
            Generar código
          </button>
        </form>

        <p className="mt-2 text-xs text-[var(--tinta-media)]">
          El código sirve una vez y vence en {MINUTOS_VIGENCIA} minutos. Al conectarse el
          teléfono, desaparece de aquí.
        </p>

        {vigentes.length > 0 && (
          <ul className="mt-4 space-y-2">
            {vigentes.map((c) => (
              <li key={c.code} className="cedula rounded-sm px-6 py-5">
                <div className="cedula-borde rounded-sm" />
                <div className="relative flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-[color-mix(in_oklab,var(--papel)_62%,transparent)]">
                      Escríbelo en «{c.label}»
                    </p>
                    <p className="valor mt-1 text-4xl leading-none tracking-[0.2em]">{c.code}</p>
                  </div>
                  <p className="serie text-[10px] text-[color-mix(in_oklab,var(--papel)_55%,transparent)]">
                    vence{" "}
                    {new Intl.DateTimeFormat("es-PE", {
                      timeStyle: "short",
                      timeZone: "America/Lima",
                    }).format(c.expiresAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-11">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--tinta-media)]">Conectados</h2>

        {telefonos.length === 0 ? (
          <p className="border border-dashed border-[var(--linea-fuerte)] px-5 py-10 text-center text-sm text-[var(--tinta-media)]">
            Ninguno todavía. Genera un código arriba y escríbelo en la app del teléfono.
          </p>
        ) : (
          <ul className="space-y-px">
            {telefonos.map((t) => {
              const enLinea = estaEnLinea(t.lastSeenAt)
              const minutos = minutosDesde(t.lastSeenAt)
              const tinta = tintas.get(t.id)

              return (
                <li key={t.id} className="bg-[var(--papel-alto)] px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-9 w-[3px] shrink-0"
                        style={{ background: t.revokedAt ? "var(--tinta-tenue)" : tinta?.var }}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{nombreTelefono(t.label, t.model)}</p>
                        <p className="flex items-center gap-1.5 text-xs text-[var(--tinta-media)]">
                          {t.revokedAt ? (
                            "Desconectado"
                          ) : enLinea ? (
                            <>
                              <IconoTelefono size={12} />
                              Capturando{t.model ? ` · ${t.model}` : ""}
                            </>
                          ) : (
                            <span className="flex items-center gap-1.5 text-[var(--denom-naranja)]">
                              <IconoSinSenal size={12} />
                              {minutos === null
                                ? "Nunca se conectó"
                                : `Sin señal hace ${tiempoRelativo(minutos)}`}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <p className="text-right">
                        <span className="cifra block text-sm font-semibold">
                          {monto(Number(t.totalCents))}
                        </span>
                        <span className="block text-[10px] uppercase tracking-wide text-[var(--tinta-tenue)]">
                          hoy
                        </span>
                      </p>

                      {/*
                        Desconectar pide confirmación con el nombre delante: un clic suelto
                        dejaba un teléfono sin registrar cobros, sin aviso y sin deshacer.
                      */}
                      {!t.revokedAt && (
                        <details className="relative">
                          <summary className="marcador-oculto cursor-pointer border border-[var(--linea-fuerte)] px-3 py-1.5 text-xs font-medium text-[var(--tinta-media)] transition-colors hover:border-[var(--denom-naranja)] hover:text-[var(--denom-naranja)]">
                            Desconectar
                          </summary>
                          <div className="absolute right-0 z-20 mt-2 w-64 border border-[var(--linea-fuerte)] bg-[var(--papel-alto)] p-3 shadow-[var(--relieve)]">
                            <p className="text-xs leading-relaxed">
                              ¿Desconectar «{nombreTelefono(t.label, t.model)}»? Dejará de
                              registrar cobros hasta que lo vuelvas a conectar con un código
                              nuevo.
                            </p>
                            <form action={desconectar} className="mt-3">
                              <input type="hidden" name="id" value={t.id} />
                              <button
                                type="submit"
                                className="w-full rounded-sm bg-[var(--denom-naranja)] px-3 py-2 text-xs font-semibold text-[var(--papel-alto)]"
                              >
                                Sí, desconectar
                              </button>
                            </form>
                          </div>
                        </details>
                      )}
                    </div>
                  </div>

                  {!t.revokedAt && (
                    <details className="mt-3">
                      <summary className="marcador-oculto flex cursor-pointer items-center gap-1.5 text-xs text-[var(--tinta-media)] hover:text-[var(--tinta)]">
                        <IconoFlechaDer size={11} />
                        Cambiar nombre
                      </summary>
                      <form action={renombrar} className="mt-2 flex flex-wrap gap-2">
                        <input type="hidden" name="id" value={t.id} />
                        <input
                          name="nombre"
                          required
                          maxLength={40}
                          defaultValue={t.label ?? ""}
                          aria-label={`Nuevo nombre para ${nombreTelefono(t.label, t.model)}`}
                          className="campo min-w-0 flex-1 rounded-sm px-3 py-2 text-sm"
                        />
                        <button
                          type="submit"
                          className="rounded-sm bg-[var(--tinta)] px-3 py-2 text-xs font-semibold text-[var(--papel-alto)]"
                        >
                          Guardar
                        </button>
                      </form>
                    </details>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
