-- ============================================
-- MIGRACION POSTGRESQL - BOT INSTANCES
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE OR REPLACE FUNCTION actualizar_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS bot_instances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    token_hash VARCHAR(64) UNIQUE NOT NULL,
    activo BOOLEAN DEFAULT true,
    last_seen_at TIMESTAMP,
    last_ip VARCHAR(100),
    version VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bot_instances_usuario_id ON bot_instances(usuario_id);
CREATE INDEX IF NOT EXISTS idx_bot_instances_activo ON bot_instances(activo);
CREATE INDEX IF NOT EXISTS idx_bot_instances_token_hash ON bot_instances(token_hash);
CREATE INDEX IF NOT EXISTS idx_bot_instances_last_seen_at ON bot_instances(last_seen_at);

DROP TRIGGER IF EXISTS trigger_bot_instances_updated_at ON bot_instances;
CREATE TRIGGER trigger_bot_instances_updated_at
    BEFORE UPDATE ON bot_instances
    FOR EACH ROW EXECUTE FUNCTION actualizar_updated_at();
