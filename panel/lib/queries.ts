import { and, desc, eq, gte, ilike, lt, or, sql } from "drizzle-orm"
import { db } from "./db"
import { devices, payments, rawEvents } from "@/db/schema"

/**
 * Consultas del panel. Todas reciben `tenantId` como primer argumento y lo aplican en el
 * WHERE: en un panel multi-negocio, una consulta sin filtro de negocio es una fuga de datos.
 *
 * El negocio maneja más de 150 cobros al día, así que nada aquí devuelve la tabla entera:
 * todo va acotado por día, por página o por término de búsqueda.
 */

const ZONA = "America/Lima"

/**
 * La zona como fragmento SQL literal, no como parámetro.
 *
 * `AT TIME ZONE $1` falla en Postgres: el parámetro llega sin tipo y no puede resolver la
 * expresión. Es seguro inlinearla porque es una constante del código, nunca entrada del
 * usuario — si algún día se vuelve configurable, hay que validarla contra una lista.
 */
const ZONA_SQL = sql.raw(`'${ZONA}'`)

/** Inicio del día indicado en Lima (UTC-5, sin horario de verano). */
export function inicioDelDia(diaISO?: string): Date {
  if (diaISO) {
    // "2026-08-11" en Lima = ese día 05:00 UTC.
    return new Date(`${diaISO}T05:00:00.000Z`)
  }
  const ahora = new Date()
  const lima = new Date(ahora.getTime() - 5 * 60 * 60 * 1000)
  lima.setUTCHours(0, 0, 0, 0)
  return new Date(lima.getTime() + 5 * 60 * 60 * 1000)
}

export function finDelDia(inicio: Date): Date {
  return new Date(inicio.getTime() + 24 * 60 * 60 * 1000)
}

/** "2026-08-11" del día de Lima que contiene esa fecha. */
export function diaISO(fecha: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha)
}

export function esHoy(diaISO_: string): boolean {
  return diaISO_ === diaISO(new Date())
}

export type Filtros = {
  desde: Date
  hasta: Date
  deviceId?: string
  /** Texto libre: nombre del pagador o monto ("50", "50.00"). */
  busqueda?: string
}

/**
 * Traduce la búsqueda a condiciones SQL.
 *
 * Un término numérico busca por monto y por código de seguridad además de por nombre: quien
 * escribe "50" está confirmando un cobro de S/ 50, y quien escribe "196" puede estar leyendo
 * el código que le dictó el cliente.
 */
function condicionBusqueda(termino: string) {
  const limpio = termino.trim()
  if (!limpio) return undefined

  const condiciones = [ilike(payments.payerName, `%${limpio}%`)]

  const numero = Number(limpio.replace(",", "."))
  if (Number.isFinite(numero) && numero > 0) {
    const centimos = Math.round(numero * 100)
    condiciones.push(eq(payments.amountCents, centimos))
  }

  if (/^\d{3,6}$/.test(limpio)) {
    condiciones.push(eq(payments.securityCode, limpio))
  }

  return or(...condiciones)
}

function condiciones(tenantId: string, f: Filtros) {
  return and(
    eq(payments.tenantId, tenantId),
    gte(payments.occurredAt, f.desde),
    lt(payments.occurredAt, f.hasta),
    f.deviceId ? eq(payments.deviceId, f.deviceId) : undefined,
    f.busqueda ? condicionBusqueda(f.busqueda) : undefined
  )
}

export async function getTotales(tenantId: string, f: Filtros) {
  const [row] = await db
    .select({
      totalCents: sql<number>`coalesce(sum(${payments.amountCents}), 0)::bigint`,
      count: sql<number>`count(*)::int`,
      averageCents: sql<number>`coalesce(round(avg(${payments.amountCents})), 0)::bigint`,
      maxCents: sql<number>`coalesce(max(${payments.amountCents}), 0)::bigint`,
    })
    .from(payments)
    .where(condiciones(tenantId, f))

  return {
    totalCents: Number(row?.totalCents ?? 0),
    count: Number(row?.count ?? 0),
    averageCents: Number(row?.averageCents ?? 0),
    maxCents: Number(row?.maxCents ?? 0),
  }
}

export type Pago = {
  id: number
  amountCents: number
  payerName: string | null
  securityCode: string | null
  source: string
  occurredAt: Date
  deviceId: string
  deviceLabel: string | null
}

export async function getPagos(
  tenantId: string,
  f: Filtros,
  limite = 200
): Promise<Pago[]> {
  return db
    .select({
      id: payments.id,
      amountCents: payments.amountCents,
      payerName: payments.payerName,
      securityCode: payments.securityCode,
      source: payments.source,
      occurredAt: payments.occurredAt,
      deviceId: payments.deviceId,
      deviceLabel: devices.label,
    })
    .from(payments)
    .innerJoin(devices, eq(devices.id, payments.deviceId))
    .where(condiciones(tenantId, f))
    .orderBy(desc(payments.occurredAt))
    .limit(limite)
}

/**
 * Agrupa los pagos por hora de Lima, de la más reciente a la más antigua.
 *
 * A 150 cobros al día una lista plana es impracticable; por hora se vuelve navegable y
 * además responde sola a "¿a qué hora vendo más?".
 */
export type BloqueHora = {
  hora: number
  totalCents: number
  pagos: Pago[]
}

export function agruparPorHora(pagos: Pago[]): BloqueHora[] {
  const bloques = new Map<number, Pago[]>()

  for (const pago of pagos) {
    const hora = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: ZONA,
        hour: "2-digit",
        hour12: false,
      }).format(pago.occurredAt)
    )
    const lista = bloques.get(hora)
    if (lista) lista.push(pago)
    else bloques.set(hora, [pago])
  }

  return [...bloques.entries()]
    .map(([hora, lista]) => ({
      hora,
      totalCents: lista.reduce((suma, p) => suma + p.amountCents, 0),
      pagos: lista,
    }))
    .sort((a, b) => b.hora - a.hora)
}

/** Ingreso por hora del día, para el pulso del negocio. Incluye las horas en cero. */
export async function getPulsoPorHora(tenantId: string, f: Filtros) {
  const filas = await db
    .select({
      hora: sql<number>`extract(hour from ${payments.occurredAt} at time zone ${ZONA_SQL})::int`,
      totalCents: sql<number>`sum(${payments.amountCents})::bigint`,
      count: sql<number>`count(*)::int`,
    })
    .from(payments)
    .where(condiciones(tenantId, f))
    .groupBy(sql`extract(hour from ${payments.occurredAt} at time zone ${ZONA_SQL})`)

  const porHora = new Map(filas.map((f) => [Number(f.hora), Number(f.totalCents)]))
  return Array.from({ length: 24 }, (_, hora) => ({
    hora,
    totalCents: porHora.get(hora) ?? 0,
  }))
}

/**
 * Quién paga más. Agrupa por el nombre tal como llega de Yape ("Cristina Qui*"): el apellido
 * viene recortado, así que dos personas con el mismo nombre e inicial se cuentan como una.
 * Es un límite de la fuente, no del cálculo.
 */
export async function getTopPagadores(tenantId: string, f: Filtros, limite = 6) {
  return db
    .select({
      payerName: payments.payerName,
      totalCents: sql<number>`sum(${payments.amountCents})::bigint`,
      count: sql<number>`count(*)::int`,
    })
    .from(payments)
    .where(and(condiciones(tenantId, f), sql`${payments.payerName} is not null`))
    .groupBy(payments.payerName)
    .orderBy(desc(sql`sum(${payments.amountCents})`))
    .limit(limite)
}

/**
 * Cada teléfono con lo que lleva cobrado en el rango y su última señal.
 *
 * El LEFT JOIN es deliberado: un teléfono sin cobros debe aparecer igual, en cero. Su
 * ausencia sería indistinguible de que no existe, y justamente el teléfono que no cobra
 * nada es el que hay que mirar.
 */
export async function getTelefonos(tenantId: string, f: Filtros) {
  return db
    .select({
      id: devices.id,
      label: devices.label,
      model: devices.model,
      lastSeenAt: devices.lastSeenAt,
      revokedAt: devices.revokedAt,
      createdAt: devices.createdAt,
      totalCents: sql<number>`coalesce(sum(${payments.amountCents}) filter (where ${payments.occurredAt} >= ${f.desde} and ${payments.occurredAt} < ${f.hasta}), 0)::bigint`,
      count: sql<number>`count(${payments.id}) filter (where ${payments.occurredAt} >= ${f.desde} and ${payments.occurredAt} < ${f.hasta})::int`,
    })
    .from(devices)
    .leftJoin(payments, eq(payments.deviceId, devices.id))
    .where(eq(devices.tenantId, tenantId))
    .groupBy(devices.id)
    .orderBy(devices.createdAt)
}

/** Totales de los últimos días, para comparar contra hoy. */
export async function getDiasAnteriores(tenantId: string, dias = 7) {
  const desde = new Date(inicioDelDia().getTime() - (dias - 1) * 24 * 60 * 60 * 1000)

  const filas = await db
    .select({
      dia: sql<string>`to_char(${payments.occurredAt} at time zone ${ZONA_SQL}, 'YYYY-MM-DD')`,
      totalCents: sql<number>`sum(${payments.amountCents})::bigint`,
      count: sql<number>`count(*)::int`,
    })
    .from(payments)
    .where(and(eq(payments.tenantId, tenantId), gte(payments.occurredAt, desde)))
    .groupBy(sql`to_char(${payments.occurredAt} at time zone ${ZONA_SQL}, 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${payments.occurredAt} at time zone ${ZONA_SQL}, 'YYYY-MM-DD')`)

  const porDia = new Map(filas.map((f) => [f.dia, Number(f.totalCents)]))

  return Array.from({ length: dias }, (_, i) => {
    const fecha = new Date(desde.getTime() + i * 24 * 60 * 60 * 1000)
    const clave = diaISO(fecha)
    return { dia: clave, totalCents: porDia.get(clave) ?? 0 }
  })
}

/**
 * Avisos que parecían un cobro y no se pudieron leer.
 *
 * Esta lista debería estar siempre vacía. Si deja de estarlo, Yape cambió el texto de sus
 * avisos: es el sistema de alerta temprana del producto.
 */
export async function getSinLeer(tenantId: string, limite = 20) {
  return db
    .select({
      id: rawEvents.id,
      title: rawEvents.title,
      body: rawEvents.body,
      postTime: rawEvents.postTime,
    })
    .from(rawEvents)
    .where(and(eq(rawEvents.tenantId, tenantId), eq(rawEvents.kind, "PAYMENT_UNPARSED")))
    .orderBy(desc(rawEvents.postTime))
    .limit(limite)
}

// ------------------------------------------------------------------ formato y estado

/** "1,250.50" — sin símbolo: en la interfaz el "S/" se compone aparte, a otra escala. */
export function monto(cents: number): string {
  return new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function hora(fecha: Date): string {
  return new Intl.DateTimeFormat("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: ZONA,
  }).format(fecha)
}

/**
 * Umbral de "en línea": 45 minutos.
 *
 * El latido va cada 15, así que hacen falta tres seguidos perdidos para dar un teléfono por
 * caído. Con un umbral más corto, cualquier hueco normal del sistema daría falsa alarma.
 */
export const MINUTOS_SIN_SENAL = 45

export function minutosDesde(fecha: Date | null): number | null {
  if (!fecha) return null
  return Math.floor((Date.now() - fecha.getTime()) / 60000)
}

export function estaEnLinea(lastSeenAt: Date | null): boolean {
  const minutos = minutosDesde(lastSeenAt)
  return minutos !== null && minutos < MINUTOS_SIN_SENAL
}

export function tiempoRelativo(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `${horas} h`
  return `${Math.floor(horas / 24)} d`
}
