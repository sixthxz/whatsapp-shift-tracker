-- ============================================
-- MIGRACIÓN POSTGRESQL - COURIER SHIFT TRACKER
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLA: usuarios
-- ============================================
CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(100) NOT NULL,
    username VARCHAR(100) UNIQUE,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono_reporte VARCHAR(20),
    activo BOOLEAN DEFAULT true,
    rol VARCHAR(20) DEFAULT 'usuario',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS idx_usuarios_username ON usuarios(username);
CREATE INDEX IF NOT EXISTS idx_usuarios_activo ON usuarios(activo);

-- ============================================
-- TABLA: grupos
-- ============================================
CREATE TABLE IF NOT EXISTS grupos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    whatsapp_group_id VARCHAR(100) UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    costo_base NUMERIC(10,2) NOT NULL DEFAULT 10.00,
    costo_especial NUMERIC(10,2) NOT NULL DEFAULT 20.00,
    limite_mensajes INTEGER DEFAULT 250,
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_grupos_usuario_id ON grupos(usuario_id);
CREATE INDEX IF NOT EXISTS idx_grupos_whatsapp_id ON grupos(whatsapp_group_id);
CREATE INDEX IF NOT EXISTS idx_grupos_activo ON grupos(activo);

-- ============================================
-- TABLA: turnos
-- ============================================
DO $$ BEGIN
    CREATE TYPE estado_turno AS ENUM ('en_proceso', 'cerrado', 'cancelado', 'descartado');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS turnos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    grupo_id UUID NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
    fecha_inicio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre TIMESTAMP,
    total_entregas INTEGER DEFAULT 0,
    entregas_especiales INTEGER DEFAULT 0,
    ganancia_base NUMERIC(10,2) DEFAULT 0.00,
    ajuste_especial NUMERIC(10,2) DEFAULT 0.00,
    total_recolecciones INTEGER DEFAULT 0,
    monto_recolecciones NUMERIC(10,2) DEFAULT 0.00,
    corte_inicial NUMERIC(10,2) DEFAULT 0.00,
    total_deducciones NUMERIC(10,2) DEFAULT 0.00,
    total_extras NUMERIC(10,2) DEFAULT 0.00,
    corte_final NUMERIC(10,2) DEFAULT 0.00,
    cierre_modificado BOOLEAN DEFAULT false,
    estado estado_turno DEFAULT 'en_proceso',
    notas TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_turnos_grupo_id ON turnos(grupo_id);
CREATE INDEX IF NOT EXISTS idx_turnos_estado ON turnos(estado);
CREATE INDEX IF NOT EXISTS idx_turnos_fecha_cierre ON turnos(fecha_cierre);
CREATE INDEX IF NOT EXISTS idx_turnos_fecha_inicio ON turnos(fecha_inicio);

-- ============================================
-- TABLA: recolecciones
-- ============================================
CREATE TABLE IF NOT EXISTS recolecciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    turno_id UUID NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,
    monto NUMERIC(10,2) NOT NULL,
    cantidad INTEGER NOT NULL DEFAULT 1,
    mensaje_id VARCHAR(100),
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recolecciones_turno_id ON recolecciones(turno_id);
CREATE INDEX IF NOT EXISTS idx_recolecciones_timestamp ON recolecciones(timestamp);

-- ============================================
-- TABLA: deducciones
-- ============================================
CREATE TABLE IF NOT EXISTS deducciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    turno_id UUID NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,
    monto NUMERIC(10,2) NOT NULL,
    contexto TEXT NOT NULL DEFAULT 'Sin motivo',
    mensaje_id VARCHAR(100),
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_deducciones_turno_id ON deducciones(turno_id);

-- ============================================
-- TABLA: extras
-- ============================================
CREATE TABLE IF NOT EXISTS extras (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    turno_id UUID NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,
    monto NUMERIC(10,2) NOT NULL,
    contexto TEXT NOT NULL DEFAULT 'Sin motivo',
    mensaje_id VARCHAR(100),
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_extras_turno_id ON extras(turno_id);

-- ============================================
-- FUNCIÓN: updated_at automático
-- ============================================
CREATE OR REPLACE FUNCTION actualizar_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_usuarios_updated_at ON usuarios;
CREATE TRIGGER trigger_usuarios_updated_at
    BEFORE UPDATE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION actualizar_updated_at();

DROP TRIGGER IF EXISTS trigger_grupos_updated_at ON grupos;
CREATE TRIGGER trigger_grupos_updated_at
    BEFORE UPDATE ON grupos
    FOR EACH ROW EXECUTE FUNCTION actualizar_updated_at();

DROP TRIGGER IF EXISTS trigger_turnos_updated_at ON turnos;
CREATE TRIGGER trigger_turnos_updated_at
    BEFORE UPDATE ON turnos
    FOR EACH ROW EXECUTE FUNCTION actualizar_updated_at();

-- ============================================
-- FUNCIÓN: Calcula el corte final del turno
-- Llamada desde el trigger actualizar_corte_final
-- ============================================
CREATE OR REPLACE FUNCTION calcular_monto_turno(
    p_ganancia_base NUMERIC,
    p_ajuste_especial NUMERIC,
    p_monto_recolecciones NUMERIC,
    p_total_deducciones NUMERIC,
    p_total_extras NUMERIC
)
RETURNS NUMERIC AS $$
BEGIN
    RETURN (p_ganancia_base + p_ajuste_especial + p_monto_recolecciones)
           - p_total_deducciones
           + p_total_extras;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- TRIGGER: Actualiza corte_inicial y corte_final antes de cada INSERT/UPDATE
-- ============================================
CREATE OR REPLACE FUNCTION actualizar_corte_final()
RETURNS TRIGGER AS $$
BEGIN
    NEW.corte_inicial := NEW.ganancia_base + NEW.ajuste_especial + NEW.monto_recolecciones;
    NEW.corte_final   := calcular_monto_turno(
        NEW.ganancia_base,
        NEW.ajuste_especial,
        NEW.monto_recolecciones,
        NEW.total_deducciones,
        NEW.total_extras
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_actualizar_corte_final ON turnos;
CREATE TRIGGER trigger_actualizar_corte_final
    BEFORE INSERT OR UPDATE ON turnos
    FOR EACH ROW EXECUTE FUNCTION actualizar_corte_final();

-- ============================================
-- VISTAS
-- ============================================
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
    limite_mensajes AS limite_fotos
FROM grupos;

CREATE OR REPLACE VIEW vista_turnos_api AS
SELECT
    id,
    grupo_id,
    fecha_inicio,
    fecha_cierre,
    total_entregas,
    entregas_especiales,
    ganancia_base,
    ajuste_especial,
    total_recolecciones,
    monto_recolecciones,
    corte_inicial,
    total_deducciones,
    total_extras,
    corte_final,
    cierre_modificado,
    estado,
    notas,
    created_at,
    updated_at,
    DATE(fecha_inicio)                            AS fecha,
    total_entregas                                AS total_fotos,
    (total_entregas - entregas_especiales)        AS fotos_base,
    entregas_especiales                           AS extras,
    corte_final                                   AS monto_calculado,
    fecha_cierre                                  AS cerrado_en,
    cierre_modificado                             AS fue_modificado
FROM turnos;

-- ============================================
-- USUARIO ADMIN POR DEFECTO
-- Credenciales: admin / admin
-- Cambiar password en primer uso
-- ============================================
INSERT INTO usuarios (nombre, username, email, password_hash, rol, activo)
VALUES (
    'Administrador',
    'admin',
    'admin@admin.com',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'admin',
    true
)
ON CONFLICT (email) DO NOTHING;