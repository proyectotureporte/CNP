-- CNP | PERITUS — Rediseño CRM V2: roles nuevos «auditor» y «administrativo».
-- Va en un archivo aparte: un valor nuevo de enum no puede usarse en la misma transacción que lo crea.
-- «administrativo» fue un rol histórico fusionado con comercial_juridico en la 011; ahora vuelve con
-- otro significado (pagos, cartera y creación de cuentas), sin los permisos técnicos del maestro.
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'auditor';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'administrativo';
