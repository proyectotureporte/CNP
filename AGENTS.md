# CNP | Peritus — instrucciones del proyecto

Consulta `docs/PROJECT-MAP.md` antes de cualquier cambio no trivial; es el mapa vivo y la fuente actual sobre rutas, permisos, datos y flujos.

## Stack y verificación

- Next.js 16 App Router, React 19 y TypeScript estricto.
- PostgreSQL mediante SQL crudo en `src/lib/db/`; no hay ORM.
- Auth JWT propia en `src/lib/auth/` y permisos compartidos entre UI/API.
- Servidor custom `server.js` para Next.js y WebSockets.
- Antes de entregar cambios: `npx tsc --noEmit`, lint del alcance y `npm run build`.
- Toda petición de cambio o implementación debe completarse con commit, push a `main` y despliegue verificado en producción, salvo que el usuario indique expresamente que no se publique.

## Reglas críticas

- Roles definitivos (migraciones 023–025): `admin` (SOLO el maestro `ferneyolicas@gmail.com`: técnico, ajustes, auditoría, MCP), `administrativo` (pagos, cartera, notificaciones, crea cuentas; sin ajustes técnicos), `comercial_juridico` (+ Panel de investigación), `junta` (= Gerencia), `auditor`, `perito` (único rol de perito; la marca PERITUS/CNP es solo informativa en `expert.brand`/`is_staff`), `cliente` (Cliente empresa y Cliente abogado entran igual al Panel Abogado) y `abogado` (portal, solo lectura; acceso por `case_lawyer`). `perito_interno` ya no existe.
- Login ÚNICO en `/login` (correo + contraseña, todos los roles); cada rol aterriza en su panel (`ROLE_HOME` en `src/lib/types.ts`, rutas `/panel/*` protegidas por `canAccessPanel`). Los accesos antiguos (`/crm/login`, `/portal/login`, `/perito/login`) redirigen a `/login`. Contraseña temporal ⇒ `must_change_password` fuerza `/cambiar-contrasena`. Recuperación: código de 6 dígitos al correo + cédula/NIT (`/api/auth/recuperar`).
- Los peritos de peritus.com.co entran por `peritus.com.co/login` con la contraseña elegida al registrarse: PERITUS valida y entrega un código de un solo uso (`login_handoff`, sha256, 60 s) que consume `/api/auth/handoff` de CNP (cada app tiene su propio JWT). La contraseña elegida se guarda igual en `registro_peritus` y `crm_user`.
- Cronograma del dictamen (`src/lib/cases/milestones.ts`): Revisión → Periferia → parcial 25 % → 40 % → 100 %; auditoría con IA vía `ANTHROPIC_API_KEY`/`ANTHROPIC_MODEL` (sin clave el botón muestra «IA no configurada»). Plan de pagos de cotizaciones NUEVAS: 50/50 (`src/lib/quotes/paymentPlan.ts`); las históricas 50/25/25 no se recalculan. Meta de recaudo mensual en `system_setting.meta_recaudo_mensual`; tarifas de la calculadora en `calc_tarifas`.
- Cambiar permisos siempre desde `src/lib/types.ts` y `src/lib/auth/permissions.ts`; nunca confiar solo en ocultar UI.
- El acceso combinado de `ferneyolicas@gmail.com` usa la bandera JWT firmada `allRoles`; no es un séptimo rol.
- Peritos y clientes deben conservar su aislamiento de casos y datos privados mediante `src/lib/auth/caseAccess.ts`.
- Los dos hilos de mensajería de cada caso son independientes y no permiten suplantación de audiencia.
- Los IDs son `TEXT`; la tabla `cases` es palabra reservada y las migraciones viven en `db/migrations/`.
- PM2 debe mantener una sola instancia porque el hub WebSocket vive en memoria.
- Los headers de seguridad viven en `server.js`; no usar `output: 'standalone'`.
- Preservar modificaciones ajenas existentes en el worktree y evitar operaciones destructivas.
