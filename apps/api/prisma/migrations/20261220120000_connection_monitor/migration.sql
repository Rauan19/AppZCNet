DO $$ BEGIN
  CREATE TYPE "ConnectionMonitorStatus" AS ENUM (
    'ONLINE',
    'SUSPECTED_OFFLINE',
    'OFFLINE',
    'SUSPECTED_ONLINE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "connection_monitor_states" (
  "cliente_ispbox_id" VARCHAR(64) NOT NULL,
  "cliente_nome" VARCHAR(200) NOT NULL,
  "status" "ConnectionMonitorStatus" NOT NULL DEFAULT 'ONLINE',
  "offline_samples" INTEGER NOT NULL DEFAULT 0,
  "online_samples" INTEGER NOT NULL DEFAULT 0,
  "offline_since" TIMESTAMPTZ(6),
  "online_since" TIMESTAMPTZ(6),
  "offline_confirmed_at" TIMESTAMPTZ(6),
  "recovered_at" TIMESTAMPTZ(6),
  "last_checked_at" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "connection_monitor_states_pkey" PRIMARY KEY ("cliente_ispbox_id")
);

CREATE INDEX IF NOT EXISTS "connection_monitor_states_status_offline_confirmed_at_idx"
  ON "connection_monitor_states"("status", "offline_confirmed_at");
CREATE INDEX IF NOT EXISTS "connection_monitor_states_recovered_at_idx"
  ON "connection_monitor_states"("recovered_at");
