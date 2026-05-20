-- Anúncio popup ao abrir o app (gerenciado no painel admin)
CREATE TABLE IF NOT EXISTS "popup_ads" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "image_path" VARCHAR(512),
    "link_url" VARCHAR(2048),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "popup_ads_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "popup_ads_active_sort_order_idx" ON "popup_ads"("active", "sort_order");
CREATE INDEX IF NOT EXISTS "popup_ads_published_at_idx" ON "popup_ads"("published_at");
