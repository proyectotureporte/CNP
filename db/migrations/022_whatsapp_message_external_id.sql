-- ============================================================================
-- CNP | PERITUS — Id del mensaje en WhatsApp (Evolution API) para no duplicar
-- los mensajes que el CRM envía y luego Evolution notifica de vuelta.
-- ============================================================================
BEGIN;

ALTER TABLE whatsapp_message ADD COLUMN IF NOT EXISTS external_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_whatsapp_message_external_id ON whatsapp_message (external_id) WHERE external_id IS NOT NULL;

COMMIT;
