-- ============================================================================
-- CNP | PERITUS — Chat de WhatsApp rediseñado (Chat - CNP y Peritus.fig)
-- Etapa "En cotización", servicio, asesor asignado, bot pausable, etiquetas,
-- motivo de descarte y notas internas por lead. Ambos números (CNP y Peritus)
-- comparten estas tablas; la columna `brand` identifica la línea.
--
-- ALTER TYPE ... ADD VALUE no puede ir dentro de la misma transacción que lo
-- usa, por eso se ejecuta antes del BEGIN (igual que 014 y 019).
-- ============================================================================

ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'en_cotizacion';

BEGIN;

ALTER TABLE whatsapp_lead
  ADD COLUMN IF NOT EXISTS service             TEXT,
  ADD COLUMN IF NOT EXISTS assigned_advisor_id TEXT REFERENCES crm_user(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS bot_paused          BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS tags                TEXT[]  NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS discard_reason      TEXT;

CREATE INDEX IF NOT EXISTS idx_whatsapp_lead_advisor ON whatsapp_lead (assigned_advisor_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_lead_phone_brand ON whatsapp_lead (phone, brand);

CREATE TABLE IF NOT EXISTS whatsapp_lead_note (
  id          TEXT PRIMARY KEY,
  lead_id     TEXT NOT NULL REFERENCES whatsapp_lead(id) ON DELETE CASCADE,
  author_id   TEXT,
  author_name TEXT,
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_whatsapp_lead_note_lead ON whatsapp_lead_note (lead_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_whatsapp_lead_note_updated_at ON whatsapp_lead_note;
CREATE TRIGGER trg_whatsapp_lead_note_updated_at BEFORE UPDATE ON whatsapp_lead_note
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
