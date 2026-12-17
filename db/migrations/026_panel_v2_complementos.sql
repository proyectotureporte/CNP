-- CNP | PERITUS — Complementos del rediseño V2: Oportunidades, Disponibilidad, Mensajes, Servicios CNP.
-- Solo cambios ADITIVOS (la base se comparte con PERITUS): no borra ni reescribe datos existentes.
BEGIN;

-- ── Disponibilidad del perito: tope de encargos y horario semanal ocupado ─────────
ALTER TABLE expert ADD COLUMN IF NOT EXISTS max_active_cases INTEGER NOT NULL DEFAULT 3;
-- Celdas ocupadas del horario semanal, «día-hora» (p. ej. "0-2" = lunes 10:00)
ALTER TABLE expert ADD COLUMN IF NOT EXISTS blocked_slots JSONB NOT NULL DEFAULT '[]'::jsonb;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expert_max_active_cases_check') THEN
    ALTER TABLE expert ADD CONSTRAINT expert_max_active_cases_check CHECK (max_active_cases BETWEEN 1 AND 20);
  END IF;
END $$;

-- ── Oportunidades: casos sin perito en los que el perito manifiesta interés ──────
CREATE TABLE IF NOT EXISTS case_expert_interest (
  case_id     TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES crm_user(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_case_expert_interest_user ON case_expert_interest (user_id);

-- ── Mensajes: última lectura de cada hilo (caso + audiencia) por usuario ─────────
CREATE TABLE IF NOT EXISTS case_message_read (
  user_id   TEXT NOT NULL REFERENCES crm_user(id) ON DELETE CASCADE,
  case_id   TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  audience  case_message_audience NOT NULL,
  read_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, case_id, audience)
);

-- ── Servicios CNP: contacto con CNP y consultas con un experto ───────────────────
CREATE SEQUENCE IF NOT EXISTS cnp_request_seq START 100;
CREATE TABLE IF NOT EXISTS cnp_request (
  id                 TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  code               TEXT NOT NULL UNIQUE,
  kind               TEXT NOT NULL CHECK (kind IN ('contacto','consulta')),
  user_id            TEXT REFERENCES crm_user(id) ON DELETE SET NULL,
  user_name          TEXT NOT NULL,
  user_role          TEXT NOT NULL,
  topic              TEXT NOT NULL,           -- motivo (contacto) o especialidad (consulta)
  tier               TEXT CHECK (tier IN ('express','especializada')),
  urgency            TEXT,
  price              INTEGER,
  subject            TEXT,                    -- pregunta principal (consulta)
  body               TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'nueva' CHECK (status IN ('nueva','en_gestion','respondida')),
  response           TEXT,
  responded_by_name  TEXT,
  responded_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cnp_request_user ON cnp_request (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cnp_request_status ON cnp_request (status, created_at DESC);

COMMIT;
