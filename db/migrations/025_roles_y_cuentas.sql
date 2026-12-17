-- CNP | PERITUS — Rediseño CRM V2: consolidación de roles y cuentas (DATOS, revisada antes de aplicar).
-- 1) Un solo rol «perito»: los peritos internos pasan a perito (con marca CNP) y su caso asignado pasa
--    a ser el perito asignado único.
-- 2) El maestro (admin) es solo ferneyolicas@gmail.com; maestro@cnp.com.co pasa a «administrativo».
-- 3) Se desactiva la clave secundaria del acceso de administrador.
-- 4) Los peritos registrados por PERITUS usan en el CRM la contraseña que ellos eligieron.
BEGIN;

-- 1) Peritos internos → perito (perito de planta, marca CNP)
INSERT INTO expert (id, user_id, disciplines, validation_status, brand, is_staff)
SELECT gen_random_uuid()::text, u.id, ARRAY['financiero','contable'], 'activado', 'CNP', TRUE
FROM crm_user u
WHERE u.role = 'perito_interno'
  AND NOT EXISTS (SELECT 1 FROM expert e WHERE e.user_id = u.id);

UPDATE expert SET is_staff = TRUE, brand = 'CNP',
  disciplines = CASE WHEN cardinality(disciplines) = 0 THEN ARRAY['financiero','contable'] ELSE disciplines END
WHERE user_id IN (SELECT id FROM crm_user WHERE role = 'perito_interno');

UPDATE crm_user SET role = 'perito' WHERE role = 'perito_interno';

UPDATE cases SET assigned_expert_id = assigned_financiero_id
WHERE assigned_expert_id IS NULL AND assigned_financiero_id IS NOT NULL;

-- 2) Cuentas de administración
UPDATE crm_user SET role = 'administrativo'
WHERE lower(email) = 'maestro@cnp.com.co' AND role = 'admin';

-- 3) Clave secundaria del acceso de administrador
UPDATE admin_config SET secondary_password_hash = NULL;

-- 4) Contraseña elegida por el perito en /registro (PERITUS) = contraseña del CRM
UPDATE crm_user u
SET password_hash = r.contrasena_hash, must_change_password = FALSE, updated_at = now()
FROM registro_peritus r
WHERE r.user_id = u.id AND r.contrasena_hash IS NOT NULL AND r.contrasena_hash <> '' AND u.role = 'perito';

COMMIT;
