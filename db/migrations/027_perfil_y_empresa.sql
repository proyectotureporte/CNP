-- CNP | PERITUS — Mi Perfil del cliente/abogado y Usuarios de empresa (usuario responsable por caso).
-- Solo cambios ADITIVOS (la base se comparte con PERITUS).
BEGIN;

ALTER TABLE crm_client
  ADD COLUMN IF NOT EXISTS contact_name TEXT,
  ADD COLUMN IF NOT EXISTS city         TEXT,
  ADD COLUMN IF NOT EXISTS address      TEXT,
  ADD COLUMN IF NOT EXISTS bar_card     TEXT,
  ADD COLUMN IF NOT EXISTS specialty    TEXT;

-- Usuario de la empresa cliente que gestiona el caso (los demás usuarios de la empresa también lo ven).
ALTER TABLE cases ADD COLUMN IF NOT EXISTS responsible_user_id TEXT REFERENCES crm_user(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_cases_responsible_user ON cases (responsible_user_id) WHERE responsible_user_id IS NOT NULL;

COMMIT;
