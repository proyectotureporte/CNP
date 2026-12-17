import { query, queryOne, buildInsert, buildUpdate, newId, pruneUndefined, nestedObj } from './pool';
import { normalizeUserRole, type CrmUser, type UserRole } from '@/lib/types';

const companyObj = nestedObj('co', { _id: 'co.id', name: 'co.name', type: 'co.type' });

// Campos seguros (sin password_hash) + empresa anidada.
const SAFE = `
  u.id AS "_id", 'crmUser' AS "_type", u.created_at AS "_createdAt", u.updated_at AS "_updatedAt",
  u.username, u.email, u.display_name AS "displayName", u.phone, u.role, u.active,
  u.avatar_url AS "avatarUrl", u.must_change_password AS "mustChangePassword",
  u.client_id AS "clientId",
  ${companyObj} AS "company"
`;

const WITH_HASH = `${SAFE}, u.password_hash AS "passwordHash"`;

const FROM = `FROM crm_user u LEFT JOIN company co ON co.id = u.company_id`;

function normalizedUser(user: CrmUser | null): CrmUser | null {
  if (!user) return null;
  const role = normalizeUserRole(user.role as string);
  return role ? { ...user, role } : null;
}

function normalizedUsers(users: CrmUser[]): CrmUser[] {
  return users.map(normalizedUser).filter((user): user is CrmUser => Boolean(user));
}

const STORED_ROLE_ALIASES: Record<UserRole, string[]> = {
  admin: ['admin'],
  administrativo: ['administrativo'],
  comercial_juridico: ['comercial_juridico', 'juridico', 'mercadeo', 'postventa'],
  junta: ['junta'],
  auditor: ['auditor'],
  perito: ['perito', 'perito_interno', 'financiero', 'tecnico'],
  cliente: ['cliente'],
  abogado: ['abogado'],
};

/** Para login: incluye passwordHash. Solo usuarios activos. */
export async function getUserByUsername(username: string): Promise<CrmUser | null> {
  return normalizedUser(await queryOne<CrmUser>(
    `SELECT ${WITH_HASH} ${FROM} WHERE lower(u.username) = lower($1) AND u.active = TRUE`,
    [username],
  ));
}

export async function getUserByEmail(email: string): Promise<CrmUser | null> {
  return normalizedUser(await queryOne<CrmUser>(
    `SELECT ${WITH_HASH} ${FROM} WHERE lower(u.email) = lower($1) AND u.active = TRUE`,
    [email],
  ));
}

/** Búsqueda administrativa: incluye cuentas inactivas y nunca expone el hash. */
export async function getAnyUserByEmail(email: string, excludeId = ''): Promise<CrmUser | null> {
  return normalizedUser(await queryOne<CrmUser>(
    `SELECT ${SAFE} ${FROM}
     WHERE lower(u.email) = lower($1) AND ($2 = '' OR u.id <> $2)
     ORDER BY u.active DESC, u.created_at ASC LIMIT 1`,
    [email, excludeId],
  ));
}

export async function getAnyUserByUsername(username: string, excludeId = ''): Promise<CrmUser | null> {
  return normalizedUser(await queryOne<CrmUser>(
    `SELECT ${SAFE} ${FROM}
     WHERE lower(u.username) = lower($1) AND ($2 = '' OR u.id <> $2)
     ORDER BY u.active DESC, u.created_at ASC LIMIT 1`,
    [username, excludeId],
  ));
}

export async function getUserById(id: string): Promise<CrmUser | null> {
  return normalizedUser(await queryOne<CrmUser>(`SELECT ${SAFE} ${FROM} WHERE u.id = $1`, [id]));
}

/** Incluye passwordHash; usado al cambiar contraseña. */
export async function getUserByIdWithHash(id: string): Promise<CrmUser | null> {
  return normalizedUser(await queryOne<CrmUser>(`SELECT ${WITH_HASH} ${FROM} WHERE u.id = $1`, [id]));
}

export async function listUsers(): Promise<CrmUser[]> {
  return normalizedUsers(await query<CrmUser>(`SELECT ${SAFE} ${FROM} ORDER BY u.created_at DESC`));
}

/** Lista ligera de usuarios activos (id, displayName, role) ordenada por rol y nombre. */
export async function listActiveUsersBasic(): Promise<Array<{ _id: string; displayName: string; role: UserRole }>> {
  const rows = await query<{ _id: string; displayName: string; role: string }>(
    `SELECT id AS "_id", display_name AS "displayName", role
     FROM crm_user WHERE active = TRUE ORDER BY role ASC, display_name ASC`,
  );
  return rows.flatMap((user) => {
    const role = normalizeUserRole(user.role);
    return role ? [{ ...user, role }] : [];
  });
}

export async function listUsersByRole(role: UserRole): Promise<CrmUser[]> {
  return normalizedUsers(await query<CrmUser>(
    `SELECT ${SAFE} ${FROM} WHERE u.role::text = ANY($1::text[]) AND u.active = TRUE ORDER BY u.display_name ASC`,
    [STORED_ROLE_ALIASES[role]],
  ));
}

export async function countActiveUsers(): Promise<number> {
  const row = await queryOne<{ count: number }>('SELECT count(*)::int AS count FROM crm_user WHERE active = TRUE');
  return row?.count ?? 0;
}

export async function countUsersByRole(role: UserRole): Promise<number> {
  const row = await queryOne<{ count: number }>(
    'SELECT count(*)::int AS count FROM crm_user WHERE role::text = ANY($1::text[]) AND active = TRUE',
    [STORED_ROLE_ALIASES[role]],
  );
  return row?.count ?? 0;
}

export async function listAdminUserIds(): Promise<string[]> {
  const rows = await query<{ id: string }>(
    `SELECT id FROM crm_user WHERE role::text IN ('admin','administrativo') AND active = TRUE`,
  );
  return rows.map((r) => r.id);
}

export interface CrmUserInput {
  username?: string | null;
  email?: string | null;
  displayName?: string | null;
  phone?: string | null;
  passwordHash?: string | null;
  role?: UserRole;
  active?: boolean;
  mustChangePassword?: boolean;
  avatarUrl?: string | null;
  companyId?: string | null;
  clientId?: string | null;
}

export async function createUser(input: CrmUserInput): Promise<CrmUser | null> {
  const id = newId();
  const { text, values } = buildInsert('crm_user', {
    id,
    username: input.username ?? null,
    email: input.email ?? null,
    display_name: input.displayName ?? null,
    phone: input.phone ?? null,
    password_hash: input.passwordHash ?? null,
    role: input.role ?? 'comercial_juridico',
    active: input.active ?? true,
    must_change_password: input.mustChangePassword ?? false,
    avatar_url: input.avatarUrl ?? null,
    company_id: input.companyId ?? null,
    client_id: input.clientId ?? null,
  });
  await query(text, values);
  return getUserById(id);
}

export async function updateUser(id: string, patch: Partial<CrmUserInput>): Promise<CrmUser | null> {
  const data = pruneUndefined({
    username: patch.username,
    email: patch.email,
    display_name: patch.displayName,
    phone: patch.phone,
    password_hash: patch.passwordHash,
    role: patch.role,
    active: patch.active,
    must_change_password: patch.mustChangePassword,
    avatar_url: patch.avatarUrl,
    company_id: patch.companyId,
    client_id: patch.clientId,
  });
  const upd = buildUpdate('crm_user', id, data);
  if (upd) await query(upd.text, upd.values);
  return getUserById(id);
}

export async function setUserPassword(id: string, passwordHash: string, mustChange = false): Promise<void> {
  await query(
    'UPDATE crm_user SET password_hash = $1, must_change_password = $2 WHERE id = $3',
    [passwordHash, mustChange, id],
  );
  // Un perito registrado por PERITUS tiene una sola contraseña: la misma en el CRM y en su portal.
  await query(
    `UPDATE registro_peritus SET contrasena_hash = $1 WHERE user_id = $2`,
    [passwordHash, id],
  );
}

export async function deleteUser(id: string): Promise<void> {
  await query('DELETE FROM crm_user WHERE id = $1', [id]);
}
