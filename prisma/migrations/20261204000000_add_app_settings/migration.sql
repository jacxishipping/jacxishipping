-- DB-backed runtime app settings (AppSetting key/value store)
-- Replaces request-time JSON file writes that fail on serverless/read-only
-- filesystems (automation settings, tracking API settings, site branding).

CREATE TABLE IF NOT EXISTS "AppSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "AppSetting_updatedAt_idx" ON "AppSetting"("updatedAt");
