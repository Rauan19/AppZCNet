-- Indique e ganhe: indicações feitas pelo app
CREATE TYPE "ReferralLeadStatus" AS ENUM ('PENDING', 'CONTACTED', 'CONVERTED', 'REJECTED', 'REWARDED');

CREATE TABLE IF NOT EXISTS "referral_leads" (
    "id" UUID NOT NULL,
    "referrer_cliente_ispbox_id" VARCHAR(64) NOT NULL,
    "referrer_nome" VARCHAR(200) NOT NULL,
    "indicated_name" VARCHAR(200) NOT NULL,
    "indicated_cpf" VARCHAR(11) NOT NULL,
    "indicated_phone" VARCHAR(20),
    "note" VARCHAR(1000),
    "status" "ReferralLeadStatus" NOT NULL DEFAULT 'PENDING',
    "admin_note" VARCHAR(2000),
    "campaign_tag" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "referral_leads_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "referral_leads_referrer_cliente_ispbox_id_indicated_cpf_key"
    ON "referral_leads"("referrer_cliente_ispbox_id", "indicated_cpf");
CREATE INDEX IF NOT EXISTS "referral_leads_referrer_cliente_ispbox_id_created_at_idx"
    ON "referral_leads"("referrer_cliente_ispbox_id", "created_at");
CREATE INDEX IF NOT EXISTS "referral_leads_status_created_at_idx"
    ON "referral_leads"("status", "created_at");
CREATE INDEX IF NOT EXISTS "referral_leads_indicated_cpf_idx"
    ON "referral_leads"("indicated_cpf");
