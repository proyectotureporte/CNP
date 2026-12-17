import { query, queryOne } from '@/lib/db';
import { getClientIdForUser } from '@/lib/auth/clientAccess';
import type { RequestActor } from '@/lib/auth/caseAccess';
import { ROLE_LABELS, type UserRole } from '@/lib/types';

// «Mi Perfil» del panel (prototipo: AbogadoProfileView para el cliente/abogado y ProfileView para el resto).

export interface ProfileData {
  kind: 'firma' | 'perito' | 'cuenta';
  name: string; email: string; phone: string; roleLabel: string; org: string; since: string | null;
  /** Solo kind = firma */
  firm?: { contactName: string; city: string; address: string; barCard: string; specialty: string; company: string } | null;
  /** Solo kind = perito */
  city?: string; brand?: string;
}

const ORG: Partial<Record<UserRole, string>> = {
  auditor: 'Auditoría pericial', administrativo: 'Administrador', junta: 'Gerencia', comercial_juridico: 'Comercial Jurídico', admin: 'Maestro', abogado: 'Abogados',
};

export async function getProfile(actor: RequestActor): Promise<ProfileData | null> {
  const user = await queryOne<{ name: string | null; email: string | null; phone: string | null; since: string }>(
    `SELECT display_name AS name, email, phone, created_at AS since FROM crm_user WHERE id = $1`, [actor.userId]);
  if (!user) return null;
  const base = { name: user.name ?? actor.displayName, email: user.email ?? '', phone: user.phone ?? '', roleLabel: ROLE_LABELS[actor.role] ?? actor.role, since: user.since };

  if (actor.role === 'cliente') {
    const clientId = await getClientIdForUser(actor.userId);
    const c = clientId ? await queryOne<{ name: string; email: string | null; phone: string | null; company: string | null; contactName: string | null; city: string | null; address: string | null; barCard: string | null; specialty: string | null }>(
      `SELECT name, email, phone, company, contact_name AS "contactName", city, address, bar_card AS "barCard", specialty FROM crm_client WHERE id = $1`, [clientId]) : null;
    if (c) {
      return {
        ...base, kind: 'firma', name: c.name, email: c.email ?? base.email, phone: c.phone ?? base.phone, org: c.company || '',
        firm: { contactName: c.contactName ?? '', city: c.city ?? '', address: c.address ?? '', barCard: c.barCard ?? '', specialty: c.specialty ?? '', company: c.company ?? '' },
      };
    }
  }
  if (actor.role === 'perito') {
    const e = await queryOne<{ city: string | null; brand: string }>(`SELECT city, brand::text AS brand FROM expert WHERE user_id = $1`, [actor.userId]);
    return { ...base, kind: 'perito', org: e?.brand === 'Peritus' ? 'PERITUS' : 'CNP', city: e?.city ?? '', brand: e?.brand };
  }
  return { ...base, kind: 'cuenta', org: ORG[actor.role] ?? '' };
}

export interface ProfilePatch {
  name?: string; email?: string; phone?: string; city?: string;
  contactName?: string; address?: string; barCard?: string; specialty?: string; company?: string;
}

export async function saveProfile(actor: RequestActor, p: ProfilePatch): Promise<{ ok: true } | { ok: false; error: string }> {
  const name = (p.name ?? '').trim(); const phone = (p.phone ?? '').trim(); const email = (p.email ?? '').trim().toLowerCase();
  if (name.length < 2) return { ok: false, error: 'Indique un nombre válido' };
  const canChangeEmail = actor.role === 'cliente' || actor.role === 'perito';
  if (canChangeEmail) {
    if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Indique un correo válido' };
    const taken = await queryOne<{ id: string }>(`SELECT id FROM crm_user WHERE lower(email) = $1 AND id <> $2 LIMIT 1`, [email, actor.userId]);
    if (taken) return { ok: false, error: 'Ese correo ya pertenece a otra cuenta' };
  }
  await query(`UPDATE crm_user SET display_name = $2, phone = $3${canChangeEmail ? ', email = $4' : ''} WHERE id = $1`,
    canChangeEmail ? [actor.userId, name, phone, email] : [actor.userId, name, phone]);

  if (actor.role === 'cliente') {
    const clientId = await getClientIdForUser(actor.userId);
    if (clientId) {
      await query(
        `UPDATE crm_client SET name = $2, email = $3, phone = $4, company = $5, contact_name = $6, city = $7, address = $8, bar_card = $9, specialty = $10 WHERE id = $1`,
        [clientId, name, email, phone, (p.company ?? '').trim(), (p.contactName ?? '').trim(), (p.city ?? '').trim(), (p.address ?? '').trim(), (p.barCard ?? '').trim(), (p.specialty ?? '').trim()]);
    }
  } else if (actor.role === 'perito') {
    await query(`UPDATE expert SET city = $2 WHERE user_id = $1`, [actor.userId, (p.city ?? '').trim()]);
  }
  return { ok: true };
}
