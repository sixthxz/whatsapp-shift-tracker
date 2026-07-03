-- ============================================
-- MIGRACION POSTGRESQL - GROUP BOT ASSIGNMENT
-- ============================================

ALTER TABLE grupos
ADD COLUMN IF NOT EXISTS bot_instance_id UUID REFERENCES bot_instances(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_grupos_bot_instance_id ON grupos(bot_instance_id);

CREATE OR REPLACE VIEW vista_grupos_api AS
SELECT
    id,
    usuario_id,
    whatsapp_group_id,
    nombre,
    costo_base,
    costo_especial,
    limite_mensajes,
    activo,
    created_at,
    updated_at,
    costo_base   AS costo_por_foto,
    limite_mensajes AS limite_fotos,
    bot_instance_id
FROM grupos;
