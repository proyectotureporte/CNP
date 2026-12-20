'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import PeritoWelcome, { WELCOME_KEY } from './PeritoWelcome';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import type { UserRole } from '@/lib/types';

// Menú lateral del prototipo «CRM CNP | PERITUS» (Sidebar.tsx): mismas medidas, colores, iconos y textos.

interface NavItem { href: string; label: string; icon: string; badge?: 'notif' | 'mensajes' | 'oportunidades'; match?: 'exact' | 'prefix' }

const IC = {
  dashboard: 'M2 2h6v6H2V2zm8 0h6v6h-6V2zm0 8h6v6h-6v-6zM2 10h6v6H2v-6z',
  cases: 'M3.5 2h11a1 1 0 011 1v12a1 1 0 01-1 1h-11a1 1 0 01-1-1V3a1 1 0 011-1zm2 3.5h7M5.5 9h7M5.5 12.5h4',
  clients: 'M9 2a3.5 3.5 0 110 7 3.5 3.5 0 010-7zm-6 13a6 6 0 0112 0',
  experts: 'M9 2a3.5 3.5 0 110 7 3.5 3.5 0 010-7zm-6 13a6 6 0 0110.5-1M14 11l1.5 1.5L18 10',
  matching: 'M2 9h4m6 0h4M6 9a3 3 0 006 0 3 3 0 00-6 0M6.5 5.5L4 3m8 2.5L14.5 3M6.5 12.5L4 15m8-2.5l2.5 2.5',
  documents: 'M4 2h7l3 3v11a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1zm7 0v3h3',
  cotizaciones: 'M4 2h10a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1zm2 4h6M6 9h6M6 12h3',
  entregas: 'M9 2v10m-4-4l4 4 4-4M3 15h12',
  planes: 'M4 3h10a1 1 0 011 1v1H3V4a1 1 0 011-1zM3 5h12v11a1 1 0 01-1 1H4a1 1 0 01-1-1V5zm3 4h6M6 12h4',
  evaluaciones: 'M9 2l2 4 4.5.5-3 3 .5 4.5L9 12l-4 2 .5-4.5-3-3L7 6z',
  formularios: 'M4 2h10a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1zm3 3v8m-2-4h4',
  mensajes: 'M2 4h14a1 1 0 011 1v8a1 1 0 01-1 1H2a1 1 0 01-1-1V5a1 1 0 011-1zm0 0l7 5 7-5',
  notif: 'M9 1.5a6 6 0 016 6v3.5l1.5 2h-15L3 11V7.5a6 6 0 016-6zM7 14.5a2 2 0 004 0',
  engagements: 'M2 5h14v2H2V5zm0 4h14v2H2V9zm0 4h9v2H2v-2z',
  profile: 'M9 2a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM2 16a7 7 0 0114 0',
  pagos: 'M2.5 4.5h13a1 1 0 011 1v7a1 1 0 01-1 1h-13a1 1 0 01-1-1v-7a1 1 0 011-1zM1.5 8h15M4.5 11h3',
  audit: 'M9 1.5l6 2.5v4.5c0 3.6-2.5 6.3-6 7.5-3.5-1.2-6-3.9-6-7.5V4l6-2.5zM6.2 9l2 2 3.6-4',
  availability: 'M9 1v2M9 15v2M1 9h2M15 9h2M3.5 3.5l1.5 1.5M13 13l1.5 1.5M3.5 14.5L5 13M13 5l1.5-1.5M9 5.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7z',
  logout: 'M11 5l4 4-4 4M15 9H7M7 2H3a1 1 0 00-1 1v12a1 1 0 001 1h4',
};

const NOTIF: NavItem = { href: '/panel/notificaciones', label: 'Notificaciones', icon: IC.notif, badge: 'notif' };

const MENSAJES: NavItem = { href: '/panel/mensajes', label: 'Mensajes', icon: IC.mensajes, badge: 'mensajes' };
const PERFIL: NavItem = { href: '/panel/perfil', label: 'Mi Perfil', icon: IC.profile };
const SERVICIOS: NavItem = { href: '/panel/servicios', label: 'Servicios CNP', icon: IC.formularios };
const DOCUMENTOS: NavItem = { href: '/panel/documentos', label: 'Documentos', icon: IC.documents };
const MATCHING: NavItem = { href: '/panel/matching', label: 'Matching IA', icon: IC.matching };
const SOLICITUDES: NavItem = { href: '/panel/solicitudes', label: 'Solicitudes de servicio', icon: IC.formularios };

const NAV: Partial<Record<UserRole, NavItem[]>> = {
  perito: [
    { href: '/panel/perito', label: 'Mis Encargos', icon: IC.engagements },
    { href: '/panel/oportunidades', label: 'Oportunidades', icon: IC.matching, badge: 'oportunidades' },
    { href: '/panel/disponibilidad', label: 'Disponibilidad', icon: IC.availability },
    DOCUMENTOS,
    MENSAJES,
    NOTIF,
    PERFIL,
  ],
  auditor: [
    { href: '/panel/auditor', label: 'Casos en curso', icon: IC.audit },
    NOTIF,
  ],
  cliente: [
    { href: '/panel/abogado', label: 'Dashboard', icon: IC.dashboard, match: 'exact' },
    { href: '/portal/cases', label: 'Mis Expedientes', icon: IC.cases },
    { href: '/panel/empresa', label: 'Usuarios de empresa', icon: IC.clients },
    SERVICIOS,
    DOCUMENTOS,
    { href: '/panel/entregables', label: 'Entregables', icon: IC.entregas },
    { href: '/panel/abogado/pagos', label: 'Pagos', icon: IC.pagos },
    MENSAJES,
    NOTIF,
    PERFIL,
  ],
  abogado: [
    { href: '/panel/abogado', label: 'Dashboard', icon: IC.dashboard, match: 'exact' },
    { href: '/portal/cases', label: 'Mis Expedientes', icon: IC.cases },
    SERVICIOS,
    DOCUMENTOS,
    { href: '/panel/abogado/pagos', label: 'Pagos', icon: IC.pagos },
    NOTIF,
    PERFIL,
  ],
  administrativo: [
    { href: '/panel/administrativo', label: 'Panel general', icon: IC.dashboard, match: 'exact' },
    { href: '/panel/administrativo/pagos', label: 'Pagos', icon: IC.pagos },
    { href: '/panel/administrativo/dictamenes', label: 'Dictámenes aprobados', icon: IC.evaluaciones },
    { href: '/panel/investigacion', label: 'Panel de investigación', icon: IC.matching },
    SOLICITUDES,
    NOTIF,
    { href: '/admin/users', label: 'Cuentas de usuario', icon: IC.clients },
    { href: '/crm/clients', label: 'Clientes', icon: IC.cases },
  ],
  junta: [
    { href: '/crm', label: 'Dashboard', icon: IC.dashboard, match: 'exact' },
    { href: '/crm/cases', label: 'Casos', icon: IC.cases },
    { href: '/crm/clients', label: 'Clientes', icon: IC.clients },
    { href: '/crm/experts', label: 'Peritos', icon: IC.experts },
    { href: '/panel/gerencia/ranking', label: 'Ranking de peritos', icon: IC.evaluaciones },
    MATCHING,
    { href: '/panel/investigacion', label: 'Panel de investigación', icon: IC.matching },
    { href: '/crm/quotes', label: 'Cotizaciones', icon: IC.cotizaciones },
    { href: '/crm/deliverables', label: 'Entregas', icon: IC.entregas },
    { href: '/crm/work-plans', label: 'Planes de Trabajo', icon: IC.planes },
    { href: '/panel/gerencia', label: 'Cronograma del perito', icon: IC.audit, match: 'exact' },
    { href: '/crm/evaluations', label: 'Evaluaciones', icon: IC.evaluaciones },
    { href: '/crm/formularios', label: 'Formularios', icon: IC.formularios },
    { href: '/panel/gerencia/documentos', label: 'Cámara de Comercio', icon: IC.documents },
    SOLICITUDES,
    { href: '/crm/mensajes', label: 'Mensajes', icon: IC.mensajes },
    NOTIF,
    PERFIL,
  ],
  comercial_juridico: [
    { href: '/panel/investigacion', label: 'Panel de investigación', icon: IC.matching },
    MATCHING,
    SOLICITUDES,
    MENSAJES,
    NOTIF,
    { href: '/crm', label: 'CRM', icon: IC.engagements },
  ],
};
const ALL_ROLES_NAV: NavItem[] = [
  { href: '/panel/perito', label: 'Panel de perito', icon: IC.engagements },
  { href: '/panel/auditor', label: 'Panel de auditor', icon: IC.audit },
  { href: '/panel/abogado', label: 'Panel abogado', icon: IC.cases, match: 'exact' },
  { href: '/panel/abogado/pagos', label: 'Pagos (abogado)', icon: IC.pagos },
  { href: '/panel/administrativo', label: 'Panel administrador', icon: IC.dashboard, match: 'exact' },
  { href: '/panel/gerencia', label: 'Cronograma del perito', icon: IC.audit, match: 'exact' },
  { href: '/panel/gerencia/ranking', label: 'Ranking de peritos', icon: IC.evaluaciones },
  { href: '/panel/gerencia/documentos', label: 'Cámara de Comercio', icon: IC.documents },
  { href: '/panel/investigacion', label: 'Panel de investigación', icon: IC.matching },
  MATCHING,
  SOLICITUDES,
  MENSAJES,
  NOTIF,
  { href: '/crm', label: 'CRM', icon: IC.engagements, match: 'exact' },
  { href: '/admin', label: 'Administración', icon: IC.clients, match: 'exact' },
];

const ROLE_LABEL: Partial<Record<UserRole, string>> = {
  perito: 'Perito', auditor: 'Auditor', cliente: 'Abogado', abogado: 'Abogado', administrativo: 'Administrador',
  comercial_juridico: 'Comercial', admin: 'Maestro',
};
const ROLE_ORG: Partial<Record<UserRole, string>> = {
  perito: 'Perito', auditor: 'Auditoría pericial', cliente: 'Abogados', abogado: 'Abogados', administrativo: 'Administrador',
  junta: 'Gerencia', comercial_juridico: 'Comercial Jurídico', admin: 'Maestro',
};
const AVATAR: Partial<Record<UserRole, string>> = { perito: '#0F2D6E', cliente: '#1D4ED8', abogado: '#1D4ED8', administrativo: '#0F2D6E' };

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="flex-shrink-0">
      <path d={d} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function PanelShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { unreadCount } = useNotifications();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null);
  useEffect(() => { const t = setTimeout(() => setWelcomeSeen(sessionStorage.getItem(WELCOME_KEY) === '1'), 0); return () => clearTimeout(t); }, []);

  const [counts, setCounts] = useState({ mensajes: 0, oportunidades: 0 });
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const load = async () => {
      const next = { mensajes: 0, oportunidades: 0 };
      try {
        if (user.allRoles || ['perito', 'cliente', 'comercial_juridico'].includes(user.role)) {
          const r = await (await fetch('/api/panel/mensajes')).json();
          if (r.success) next.mensajes = (r.data as { unread: number }[]).reduce((n, c) => n + c.unread, 0);
        }
        if (user.role === 'perito' && !user.allRoles) {
          const r = await (await fetch('/api/panel/oportunidades')).json();
          if (r.success) next.oportunidades = (r.data as { interested: boolean }[]).filter(o => !o.interested).length;
        }
      } catch { /* los contadores del menú son opcionales */ }
      if (alive) setCounts(next);
    };
    void load();
    const timer = setInterval(load, 60000);
    window.addEventListener('panel-counts', load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('panel-counts', load); };
  }, [user, pathname]);

  const items = user ? (user.allRoles ? ALL_ROLES_NAV : NAV[user.role] ?? []) : [];
  const menuLabel = !user ? '' : user.role === 'junta' && !user.allRoles ? 'Menú Principal' : `Perfil ${user.allRoles ? 'Maestro' : ROLE_LABEL[user.role] ?? ''}`;
  const name = user?.displayName ?? '…';

  async function logout() {
    sessionStorage.removeItem(WELCOME_KEY);
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    router.push(data.redirect || '/login');
  }

  const sidebar = (
    <aside className="flex flex-col h-full no-scrollbar" style={{ width: 260, minWidth: 260, background: '#0D1B2E', flexShrink: 0 }}>
      <div className="px-5 pt-5 pb-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center gap-2 mb-1">
          <div style={{ background: '#1D4ED8', borderRadius: 4, width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ fontSize: 9, fontWeight: 700, color: 'white', letterSpacing: '0.05em' }} className="font-mono-cnp">CNP</span>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,0.92)', letterSpacing: '0.02em', lineHeight: 1.2 }}>CNP | PERITUS</div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.36)', letterSpacing: '0.04em' }}>Sistema de Gestión</div>
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 pb-1">
        <span style={{ fontSize: 9.5, fontWeight: 600, color: 'rgba(255,255,255,0.28)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>{menuLabel}</span>
      </div>

      <nav className="flex-1 overflow-y-auto no-scrollbar px-2 pb-2" aria-label="Navegación">
        {items.map((item) => {
          const active = item.match === 'exact' ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/');
          const badgeValue = item.badge === 'notif' ? unreadCount : item.badge === 'mensajes' ? counts.mensajes : item.badge === 'oportunidades' ? counts.oportunidades : 0;
          const badge = badgeValue > 0 ? badgeValue : undefined;
          return (
            <Link key={item.href + item.label} href={item.href} onClick={() => setOpen(false)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md mb-0.5 text-left transition-all duration-150 hover:bg-white/5"
              style={{ background: active ? '#1B3252' : undefined, color: active ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.60)', textDecoration: 'none' }}>
              <span style={{ color: active ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.40)', flexShrink: 0 }}><Icon d={item.icon} /></span>
              <span style={{ fontSize: 13, fontWeight: active ? 500 : 400, flex: 1, lineHeight: 1.3 }}>{item.label}</span>
              {badge !== undefined && (
                <span className="font-mono-cnp" style={{ fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 10, flexShrink: 0,
                  background: active ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)', color: active ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.45)' }}>{badge}</span>
              )}
              {active && (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ color: 'rgba(255,255,255,0.5)', flexShrink: 0 }}>
                  <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </Link>
          );
        })}
      </nav>

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '14px 16px' }}>
        <div className="flex items-center gap-2.5 mb-3">
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: (user && AVATAR[user.role]) ?? '#1B3252', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'white' }}>{name[0]?.toUpperCase()}</span>
          </div>
          <div className="min-w-0">
            <div style={{ fontSize: 12.5, fontWeight: 500, color: 'rgba(255,255,255,0.85)', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.36)', lineHeight: 1.2 }}>{user ? ROLE_ORG[user.role] ?? '' : ''}</div>
          </div>
        </div>
        <button onClick={logout} className="flex items-center gap-2 transition-colors hover:text-white/65" style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d={IC.logout} stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Cerrar Sesión
        </button>
      </div>
    </aside>
  );

  // El perito ve la bienvenida del prototipo al iniciar sesión y desde ahí entra a sus encargos.
  if (user?.role === 'perito' && !user.allRoles && pathname === '/panel/perito' && welcomeSeen === false) {
    return <PeritoWelcome name={name} onLogout={logout} onContinue={() => { sessionStorage.setItem(WELCOME_KEY, '1'); setWelcomeSeen(true); }} />;
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ fontSize: 14, lineHeight: 1.5, color: '#1A2436' }}>
      <div className="hidden lg:block">{sidebar}</div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 flex" onClick={() => setOpen(false)} style={{ background: 'rgba(13,27,46,0.5)' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ height: '100%' }}>{sidebar}</div>
        </div>
      )}
      <main className="flex-1 flex flex-col overflow-hidden" style={{ background: '#F4F6FA' }}>
        <header className="lg:hidden flex items-center justify-between" style={{ padding: '12px 16px', background: '#0D1B2E', color: 'white' }}>
          <button onClick={() => setOpen(true)} aria-label="Abrir menú" style={{ background: 'none', border: 'none', color: 'white', fontSize: 22, cursor: 'pointer' }}>☰</button>
          <span style={{ fontSize: 14, fontWeight: 650 }}>CNP | PERITUS</span>
          <span style={{ width: 22 }} />
        </header>
        <div className="flex-1 overflow-y-auto px-8 py-7" style={{ background: '#F4F6FA' }}>
          {loading ? <p style={{ color: '#9BAAB8' }}>Cargando…</p> : children}
        </div>
      </main>
    </div>
  );
}
