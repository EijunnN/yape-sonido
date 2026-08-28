import Link from "next/link"
import { Buscador } from "@/components/Buscador"
import { CedulaDelDia } from "@/components/CedulaDelDia"
import { CintaHoras } from "@/components/CintaHoras"
import { IconoSinSenal } from "@/components/Iconos"
import { Nav } from "@/components/Nav"
import { IrAFecha, Talonario } from "@/components/Talonario"
import { mapaDeTintas, nombreTelefono } from "@/lib/emisiones"
import {
  agruparPorHora,
  diaISO,
  esHoy,
  estaEnLinea,
  finDelDia,
  getDiasAnteriores,
  getPagos,
  getSinLeer,
  getTelefonos,
  getTopPagadores,
  getTotales,
  inicioDelDia,
  minutosDesde,
  monto,
  tiempoRelativo,
  type Filtros,
} from "@/lib/queries"
import { requireSession } from "@/lib/session"

// Los cobros entran continuamente: esta página nunca se cachea.
export const dynamic = "force-dynamic"

export default async function CobrosPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string; telefono?: string; q?: string }>
}) {
  const session = await requireSession()
  const params = await searchParams

  // Un día inválido en la URL cae a hoy en vez de mostrar una emisión vacía sin explicación.
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(params.dia ?? "") ? params.dia! : diaISO(new Date())
  const desde = inicioDelDia(dia)
  const busqueda = params.q?.trim() ?? ""

  const telefonos = await getTelefonos(session.tenantId, {
    desde,
    hasta: finDelDia(desde),
  })
  const tintas = mapaDeTintas(telefonos.map((t) => t.id))
  const activo = telefonos.find((t) => t.id === params.telefono)

  const filtros: Filtros = {
    desde,
    hasta: finDelDia(desde),
    deviceId: activo?.id,
    busqueda: busqueda || undefined,
  }

  // La cédula ignora la búsqueda a propósito: es el total emitido del día, y durante un
  // cuadre un subtotal con el rótulo del total es peor que no mostrar nada. Los resultados
  // de la búsqueda se cuentan aparte, en el buscador, donde el rótulo dice qué son.
  const [totalesDia, totalesFiltro, pagos, topPagadores, dias, sinLeer] = await Promise.all([
    getTotales(session.tenantId, { ...filtros, busqueda: undefined }),
    getTotales(session.tenantId, filtros),
    getPagos(session.tenantId, filtros),
    getTopPagadores(session.tenantId, { ...filtros, busqueda: undefined }),
    getDiasAnteriores(session.tenantId),
    getSinLeer(session.tenantId),
  ])

  const bloques = agruparPorHora(pagos)
  const caidos = telefonos.filter((t) => !t.revokedAt && !estaEnLinea(t.lastSeenAt))
  const conCobros = new Set(pagos.map((p) => p.deviceId)).size

  const etiquetaDia = esHoy(dia)
    ? "hoy"
    : new Intl.DateTimeFormat("es-PE", {
        day: "numeric",
        month: "long",
        timeZone: "America/Lima",
      }).format(new Date(`${dia}T12:00:00Z`))

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-5 sm:px-6">
      <Nav actual="cobros" />

      <CedulaDelDia
        totalCents={totalesDia.totalCents}
        cobros={totalesDia.count}
        telefonos={conCobros}
        mayorCents={totalesDia.maxCents}
        diaISO={dia}
        etiquetaDia={etiquetaDia}
        filtrado={activo ? nombreTelefono(activo.label, activo.model) : null}
        emisionesFaltantes={caidos.map((t) => nombreTelefono(t.label, t.model))}
      />

      <div className="mt-5">
        <Talonario dias={dias} diaActivo={dia} />
        <div className="mt-3 flex justify-end">
          <IrAFecha
            dia={dia}
            maximo={diaISO(new Date())}
            telefono={activo?.id}
            busqueda={busqueda || undefined}
          />
        </div>
      </div>

      {sinLeer.length > 0 && (
        <p className="mt-5 border border-[var(--denom-naranja)] px-4 py-3 text-sm">
          <strong className="font-semibold">
            {sinLeer.length === 1
              ? "Un aviso de cobro llegó con un texto que no se pudo leer"
              : `${sinLeer.length} avisos de cobro llegaron con un texto que no se pudo leer`}
            .
          </strong>{" "}
          <span className="text-[var(--tinta-media)]">
            No están sumados en el total. El texto quedó guardado y se recupera al actualizar
            la app del teléfono.
          </span>
        </p>
      )}

      {/*
        En el celular las emisiones van ANTES de la cinta: con 150 cobros al día, dejarlas
        debajo de la lista las volvía inalcanzables justo en el dispositivo que más se usa.
      */}
      <div className="mt-8 flex flex-col gap-10 lg:grid lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <main className="order-2 lg:order-1">
          <div className="mb-4">
            <Buscador
              valor={busqueda}
              dia={esHoy(dia) ? undefined : dia}
              telefono={activo?.id}
              resultados={busqueda ? totalesFiltro.count : null}
            />
          </div>

          {telefonos.length > 1 && (
            <FiltroTelefonos
              telefonos={telefonos}
              tintas={tintas}
              activo={activo?.id}
              dia={esHoy(dia) ? undefined : dia}
              busqueda={busqueda}
            />
          )}

          {pagos.length === 0 ? (
            <VacioCobros
              hayTelefonos={telefonos.length > 0}
              buscando={Boolean(busqueda)}
              esHoy={esHoy(dia)}
            />
          ) : (
            <CintaHoras bloques={bloques} tintas={tintas} total={pagos.length} />
          )}

          {pagos.length >= 200 && (
            <p className="filete mt-4 pt-3 text-xs text-[var(--tinta-media)]">
              Se muestran los 200 cobros más recientes de este día. Busca por nombre o monto
              para encontrar uno anterior.
            </p>
          )}
        </main>

        <aside className="order-1 space-y-9 lg:order-2">
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--tinta-media)]">Emisiones</h2>
            <ul className="space-y-px">
              {telefonos.map((t) => {
                const tinta = tintas.get(t.id)
                const enLinea = estaEnLinea(t.lastSeenAt)
                const minutos = minutosDesde(t.lastSeenAt)

                return (
                  <li key={t.id} className="flex items-center gap-3 bg-[var(--papel-alto)] px-3 py-2.5">
                    <span
                      aria-hidden="true"
                      className="h-7 w-[3px] shrink-0"
                      style={{ background: tinta?.var }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {nombreTelefono(t.label, t.model)}
                      </span>
                      {!t.revokedAt && !enLinea && (
                        <span className="flex items-center gap-1 text-xs text-[var(--denom-naranja)]">
                          <IconoSinSenal size={12} />
                          {minutos === null
                            ? "nunca se conectó"
                            : `sin señal hace ${tiempoRelativo(minutos)}`}
                        </span>
                      )}
                      {t.revokedAt && (
                        <span className="text-xs text-[var(--tinta-tenue)]">desconectado</span>
                      )}
                    </span>
                    <span className="cifra shrink-0 text-sm font-semibold">
                      {monto(Number(t.totalCents))}
                    </span>
                  </li>
                )
              })}
            </ul>
            {telefonos.length === 0 && (
              <p className="border border-dashed border-[var(--linea-fuerte)] px-4 py-5 text-sm text-[var(--tinta-media)]">
                Ningún teléfono conectado todavía.{" "}
                <Link href="/dispositivos" className="underline underline-offset-2">
                  Conectar uno
                </Link>
              </p>
            )}
          </section>

          {topPagadores.length > 0 && (
            <section>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--tinta-media)]">Quién paga más</h2>
              <ol>
                {topPagadores.map((p, i) => (
                  <li
                    key={`${p.payerName}-${i}`}
                    className={`flex items-baseline justify-between gap-3 py-2 ${i > 0 ? "filete" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{p.payerName}</span>
                      <span className="text-xs text-[var(--tinta-media)]">
                        {p.count} {p.count === 1 ? "cobro" : "cobros"}
                      </span>
                    </span>
                    <span className="cifra shrink-0 text-sm font-semibold">
                      {monto(Number(p.totalCents))}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs leading-relaxed text-[var(--tinta-media)]">
                Yape recorta el apellido, así que los nombres llegan como «Cristina Qui*». Dos
                personas con el mismo nombre e inicial se cuentan como una.
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

/** Filtrar por teléfono. Cada uno con su tinta, para que el filtro y la cinta hablen igual. */
function FiltroTelefonos({
  telefonos,
  tintas,
  activo,
  dia,
  busqueda,
}: {
  telefonos: Awaited<ReturnType<typeof getTelefonos>>
  tintas: ReturnType<typeof mapaDeTintas>
  activo?: string
  dia?: string
  busqueda: string
}) {
  const url = (telefono?: string) => {
    const p = new URLSearchParams()
    if (dia) p.set("dia", dia)
    if (busqueda) p.set("q", busqueda)
    if (telefono) p.set("telefono", telefono)
    const s = p.toString()
    return s ? `/?${s}` : "/"
  }

  return (
    <div className="mb-5 flex flex-wrap gap-1.5">
      <Link
        href={url()}
        aria-current={!activo ? "true" : undefined}
        className={`rounded-sm px-3 py-1.5 text-xs font-medium ${
          !activo
            ? "bg-[var(--tinta)] text-[var(--papel-alto)]"
            : "bg-[var(--papel-alto)] text-[var(--tinta-media)] hover:text-[var(--tinta)]"
        }`}
      >
        Todos
      </Link>

      {telefonos.map((t) => {
        const seleccionado = activo === t.id
        return (
          <Link
            key={t.id}
            href={url(t.id)}
            aria-current={seleccionado ? "true" : undefined}
            className={`flex items-center gap-2 rounded-sm px-3 py-1.5 text-xs font-medium ${
              seleccionado
                ? "bg-[var(--tinta)] text-[var(--papel-alto)]"
                : "bg-[var(--papel-alto)] text-[var(--tinta-media)] hover:text-[var(--tinta)]"
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-[3px]"
              style={{ background: tintas.get(t.id)?.var }}
            />
            {nombreTelefono(t.label, t.model)}
          </Link>
        )
      })}
    </div>
  )
}

function VacioCobros({
  hayTelefonos,
  buscando,
  esHoy,
}: {
  hayTelefonos: boolean
  buscando: boolean
  esHoy: boolean
}) {
  if (buscando) {
    return (
      <p className="filete-doble py-10 text-center text-sm text-[var(--tinta-media)]">
        Ningún cobro de este día coincide con lo que buscaste.
      </p>
    )
  }

  return (
    <div className="filete-doble py-12 text-center">
      <p className="text-sm font-semibold">
        {hayTelefonos ? "Todavía no entra ningún cobro" : "Aún no hay ningún teléfono conectado"}
      </p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--tinta-media)]">
        {hayTelefonos ? (
          esHoy ? (
            "En cuanto te yapeen, el cobro aparece aquí solo."
          ) : (
            "Ese día no se registró ningún cobro."
          )
        ) : (
          <>
            Conéctalo desde{" "}
            <Link href="/dispositivos" className="underline underline-offset-2">
              Teléfonos
            </Link>{" "}
            y los cobros empiezan a registrarse.
          </>
        )}
      </p>
    </div>
  )
}
