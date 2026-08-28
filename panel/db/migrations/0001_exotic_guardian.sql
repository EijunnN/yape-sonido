ALTER TABLE "devices" ADD COLUMN "model" text;--> statement-breakpoint

-- device_id se añade en tres pasos porque la tabla ya tiene pagos: una columna NOT NULL
-- de golpe fallaría. El dato existe en raw_events, así que se copia desde ahí.
ALTER TABLE "payments" ADD COLUMN "device_id" uuid;--> statement-breakpoint
UPDATE "payments" p
SET "device_id" = r."device_id"
FROM "raw_events" r
WHERE r."id" = p."raw_event_id" AND p."device_id" IS NULL;--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "device_id" SET NOT NULL;--> statement-breakpoint

ALTER TABLE "payments" ADD CONSTRAINT "payments_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_device_idx" ON "payments" USING btree ("tenant_id","device_id","occurred_at" DESC NULLS LAST);
