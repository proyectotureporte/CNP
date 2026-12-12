-- ============================================================================
-- CNP | PERITUS — Eventos de la conversación de WhatsApp (Chat - CNP y Peritus.fig)
-- Línea de tiempo dentro del chat: "X tomó la conversación", cambios de etapa,
-- pausa del bot y transferencias. Solo se crea una tabla nueva.
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS whatsapp_lead_event (
  id         TEXT PRIMARY KEY,
  lead_id    TEXT NOT NULL REFERENCES whatsapp_lead(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  actor_id   TEXT,
  actor_name TEXT,
  detail     TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_whatsapp_lead_event_lead ON whatsapp_lead_event (lead_id, created_at);

COMMIT;
