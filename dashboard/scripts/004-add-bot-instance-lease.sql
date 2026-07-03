-- ============================================
-- MIGRACION POSTGRESQL - BOT INSTANCE LEASE
-- ============================================

ALTER TABLE bot_instances
ADD COLUMN IF NOT EXISTS lease_owner VARCHAR(100),
ADD COLUMN IF NOT EXISTS lease_owner_label VARCHAR(150),
ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_bot_instances_lease_expires_at
ON bot_instances(lease_expires_at);
