import {
  bigint,
  bigserial,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core"
import { relations, sql } from "drizzle-orm"

/**
 * Esquema del panel de yapes. Multi-negocio desde el día 1.
 *
 * Dos tablas para los pagos, a propósito:
 *   rawEvents = lo que el teléfono vio, sin interpretar. Es la fuente de la verdad.
 *   payments  = la interpretación (monto, pagador). Se puede regenerar desde rawEvents.
 *
 * Si mañana Yape cambia el texto de sus notificaciones, se corrige el parser y se reprocesa
 * el histórico. Si solo guardáramos `payments`, esos datos se perderían para siempre.
 */

// ------------------------------------------------------------------ negocios y usuarios

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_tenant_idx").on(t.tenantId)]
)

// ------------------------------------------------------------------ teléfonos capturadores

export const devices = pgTable(
  "devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    /** UUID que genera la app en el teléfono. */
    deviceId: text("device_id").notNull(),
    /** Nombre que le puso el dueño: "Caja principal", "Delivery". Es lo que ve en el panel. */
    label: text("label"),
    /** Modelo que reporta el teléfono. Solo para distinguir aparatos, nunca para mostrar. */
    model: text("model"),
    /** Nunca se guarda el token en claro: solo su SHA-256. */
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    lastHeartbeat: jsonb("last_heartbeat"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [unique("devices_tenant_device_uq").on(t.tenantId, t.deviceId)]
)

/** Código de 6 dígitos que el dueño escribe en la app para vincular el teléfono. */
export const pairingCodes = pgTable("pairing_codes", {
  code: text("code").primaryKey(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  label: text("label"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  deviceId: uuid("device_id").references(() => devices.id, { onDelete: "set null" }),
})

// ------------------------------------------------------------------ eventos y pagos

export const rawEvents = pgTable(
  "raw_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    /** Huella calculada en el teléfono. Da idempotencia: reenviar un lote no duplica nada. */
    hash: text("hash").notNull(),
    /** 'yape' | 'bcp' | 'other' */
    source: text("source").notNull(),
    packageName: text("package_name"),
    channelId: text("channel_id"),
    title: text("title"),
    body: text("body"),
    bigText: text("big_text"),
    parserVersion: integer("parser_version"),
    /** PAYMENT_RECEIVED | PAYMENT_UNPARSED | NOISE | UNKNOWN */
    kind: text("kind").notNull(),
    extras: jsonb("extras"),
    /** Cuándo ocurrió según la notificación. */
    postTime: timestamp("post_time", { withTimezone: true }).notNull(),
    /** Cuándo lo vio el teléfono. Si difiere mucho de postTime, hubo un hueco de entrega. */
    capturedAt: timestamp("captured_at", { withTimezone: true }),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("raw_events_tenant_hash_uq").on(t.tenantId, t.hash),
    index("raw_events_tenant_time_idx").on(t.tenantId, t.postTime.desc()),
    index("raw_events_kind_idx").on(t.tenantId, t.kind),
  ]
)

export const payments = pgTable(
  "payments",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    rawEventId: bigint("raw_event_id", { mode: "number" })
      .notNull()
      .references(() => rawEvents.id, { onDelete: "cascade" })
      .unique(),
    /**
     * Teléfono que capturó el pago. Está aquí (y no solo en raw_events) porque el panel
     * agrupa y filtra por caja constantemente: es la pregunta "¿cuánto entró por delivery?".
     */
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    /** Céntimos. Jamás coma flotante para dinero. */
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    currency: text("currency").notNull().default("PEN"),
    /** Yape enmascara el apellido: llega "Cristina Qui*", no el nombre completo. */
    payerName: text("payer_name"),
    securityCode: text("security_code"),
    operationCode: text("operation_code"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("payments_amount_positive", sql`${t.amountCents} > 0`),
    index("payments_tenant_time_idx").on(t.tenantId, t.occurredAt.desc()),
    index("payments_payer_idx").on(t.tenantId, t.payerName),
    index("payments_device_idx").on(t.tenantId, t.deviceId, t.occurredAt.desc()),
  ]
)

// ------------------------------------------------------------------ relaciones

export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  devices: many(devices),
  payments: many(payments),
}))

export const devicesRelations = relations(devices, ({ one, many }) => ({
  tenant: one(tenants, { fields: [devices.tenantId], references: [tenants.id] }),
  rawEvents: many(rawEvents),
}))

export const rawEventsRelations = relations(rawEvents, ({ one }) => ({
  tenant: one(tenants, { fields: [rawEvents.tenantId], references: [tenants.id] }),
  device: one(devices, { fields: [rawEvents.deviceId], references: [devices.id] }),
  payment: one(payments, { fields: [rawEvents.id], references: [payments.rawEventId] }),
}))

export const paymentsRelations = relations(payments, ({ one }) => ({
  tenant: one(tenants, { fields: [payments.tenantId], references: [tenants.id] }),
  rawEvent: one(rawEvents, { fields: [payments.rawEventId], references: [rawEvents.id] }),
}))

export type Device = typeof devices.$inferSelect
export type RawEvent = typeof rawEvents.$inferSelect
export type Payment = typeof payments.$inferSelect
export type NewRawEvent = typeof rawEvents.$inferInsert
export type NewPayment = typeof payments.$inferInsert
