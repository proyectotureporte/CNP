-- CNP | PERITUS — Rediseño CRM V2 (cronograma del dictamen, auditoría con IA, documentos de CNP,
-- calificación de peritos, panel de investigación y recuperación de contraseña).
-- Solo cambios ADITIVOS: no borra ni reescribe datos existentes.
BEGIN;

-- ── Marca del perito (CNP | PERITUS) ─────────────────────────────────────────
ALTER TABLE expert ADD COLUMN IF NOT EXISTS brand brand NOT NULL DEFAULT 'CNP';
-- Perito de planta (antes «perito interno»): se le asignan casos sin exigir cuenta de pago por dictamen.
ALTER TABLE expert ADD COLUMN IF NOT EXISTS is_staff BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE expert e SET brand = 'Peritus'
WHERE EXISTS (SELECT 1 FROM registro_peritus r WHERE r.user_id = e.user_id);

-- Todo perito que se registra por PERITUS queda marcado «Peritus» sin depender del despliegue de esa app.
CREATE OR REPLACE FUNCTION expert_marcar_peritus() RETURNS trigger AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    UPDATE expert SET brand = 'Peritus' WHERE user_id = NEW.user_id AND brand <> 'Peritus';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_registro_peritus_marca ON registro_peritus;
CREATE TRIGGER trg_registro_peritus_marca
  AFTER INSERT OR UPDATE OF user_id ON registro_peritus
  FOR EACH ROW EXECUTE FUNCTION expert_marcar_peritus();

-- ── Casos: contraparte (conflicto de intereses) y cierre del dictamen ─────────
ALTER TABLE cases
  ADD COLUMN IF NOT EXISTS counterparty_name   TEXT,
  ADD COLUMN IF NOT EXISTS counterparty_tax_id TEXT,
  ADD COLUMN IF NOT EXISTS dictamen_approved_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dictamen_approved_by_id TEXT,
  ADD COLUMN IF NOT EXISTS dictamen_annex_url      TEXT;
CREATE INDEX IF NOT EXISTS idx_cases_counterparty_tax ON cases (lower(counterparty_tax_id)) WHERE counterparty_tax_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cases_counterparty_name ON cases (lower(counterparty_name)) WHERE counterparty_name IS NOT NULL;

-- Documentos del caso ligados a un hito del cronograma (entregas parciales)
ALTER TABLE case_document ADD COLUMN IF NOT EXISTS milestone_id TEXT;

-- ── Cronograma del dictamen ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS case_milestone (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  case_id     TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  step        TEXT NOT NULL CHECK (step IN ('review','periferia','parcial_1','parcial_2','parcial_3')),
  status      TEXT NOT NULL DEFAULT 'locked'
              CHECK (status IN ('locked','ready','in_review','changes','counter','manager_review','done')),
  version     INTEGER NOT NULL DEFAULT 0,
  comment     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (case_id, step)
);
CREATE INDEX IF NOT EXISTS idx_case_milestone_case ON case_milestone (case_id);

CREATE TABLE IF NOT EXISTS case_milestone_event (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  milestone_id TEXT NOT NULL REFERENCES case_milestone(id) ON DELETE CASCADE,
  case_id      TEXT NOT NULL,
  title        TEXT NOT NULL,
  detail       TEXT,
  actor_id     TEXT,
  actor_label  TEXT,
  tone         TEXT NOT NULL DEFAULT 'neutral' CHECK (tone IN ('neutral','blue','green','amber','orange')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_case_milestone_event_ms ON case_milestone_event (milestone_id, created_at);

-- Auditorías y contradictamen hechos con IA sobre cada entrega
CREATE TABLE IF NOT EXISTS milestone_ai_review (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  milestone_id  TEXT NOT NULL REFERENCES case_milestone(id) ON DELETE CASCADE,
  case_id       TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('audit','counter')),
  version       INTEGER NOT NULL DEFAULT 1,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','error','unconfigured')),
  verdict       TEXT CHECK (verdict IN ('ok','observaciones')),
  summary       TEXT,
  findings      JSONB NOT NULL DEFAULT '[]'::jsonb,
  model         TEXT,
  error         TEXT,
  created_by_id TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_milestone_ai_review_ms ON milestone_ai_review (milestone_id, created_at DESC);

-- Alertas de plazo del perito (una por caso y por número de días restantes)
CREATE TABLE IF NOT EXISTS case_deadline_alert (
  case_id    TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  remaining  INTEGER NOT NULL,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, remaining)
);

-- ── Documentos fijos de CNP que ve el cliente (RUT, Cámara de Comercio, certificación bancaria) ──
CREATE TABLE IF NOT EXISTS company_document (
  id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  kind           TEXT NOT NULL CHECK (kind IN ('rut','camara_comercio','cert_bancaria')),
  period         TEXT,                       -- YYYY-MM (solo la Cámara de Comercio es mensual)
  file_url       TEXT,
  file_asset_id  TEXT,
  file_name      TEXT,
  mime_type      TEXT,
  file_size      BIGINT,
  uploaded_by_id TEXT,
  is_current     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_company_document_kind ON company_document (kind, is_current);

-- ── Calificación y ranking de peritos (gerencia) ──────────────────────────────
CREATE TABLE IF NOT EXISTS expert_rating (
  id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  expert_user_id TEXT NOT NULL,
  case_id        TEXT,
  scores         JSONB NOT NULL,             -- {quality,deadlines,clarity,communication} de 1 a 5
  overall        NUMERIC(3,2) NOT NULL,
  comment        TEXT,
  rated_by_id    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expert_rating_expert ON expert_rating (expert_user_id);

-- ── Panel de investigación (comercial y gerencia) ─────────────────────────────
CREATE TABLE IF NOT EXISTS case_investigation (
  case_id        TEXT PRIMARY KEY REFERENCES cases(id) ON DELETE CASCADE,
  file_url       TEXT,
  file_asset_id  TEXT,
  file_name      TEXT,
  mime_type      TEXT,
  file_size      BIGINT,
  extracted      JSONB,
  calc           JSONB,
  counterparty   TEXT,
  needs          JSONB,
  recommended    JSONB,
  updated_by_id  TEXT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Propuesta comercial: sugerencias de cambio del cliente ────────────────────
CREATE TABLE IF NOT EXISTS quote_feedback (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  quote_id    TEXT NOT NULL,
  case_id     TEXT NOT NULL,
  author_id   TEXT,
  message     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Recuperación de contraseña con verificación de identidad ──────────────────
CREATE TABLE IF NOT EXISTS password_reset_code (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_code (user_id, created_at DESC);

-- ── Entrada desde peritus.com.co: código de un solo uso que PERITUS genera tras validar al perito ──
-- PERITUS inserta el hash (sha256) del código; CNP lo consume, firma su propia sesión y lo lleva al panel.
CREATE TABLE IF NOT EXISTS login_handoff (
  code_hash   TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'peritus_user') THEN
    GRANT INSERT ON login_handoff TO peritus_user;
  END IF;
END $$;

-- ── Parámetros editables ──────────────────────────────────────────────────────
INSERT INTO system_setting (id, key, value, data_type, description)
SELECT gen_random_uuid()::text, 'meta_recaudo_mensual', '200000000', 'number',
       'Expectativa mensual de recaudo de cartera (COP) que muestra el Panel Administrativo'
WHERE NOT EXISTS (SELECT 1 FROM system_setting WHERE key = 'meta_recaudo_mensual');

COMMIT;
