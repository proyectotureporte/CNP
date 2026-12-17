import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth/jwt';
import { canAccessRoute, canAccessPanel } from '@/lib/auth/permissions';
import { isPortalRole, ROLE_HOME } from '@/lib/types';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Un solo login para todos: las pantallas de acceso anteriores redirigen al login único.
  if (pathname === '/crm/login' || pathname === '/portal/login' || pathname === '/perito/login') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Allow login pages, public routes, and API auth routes
  if (
    pathname === '/admin/login' ||
    pathname.startsWith('/api/auth/') ||
    pathname === '/api/admin/init' ||
    pathname === '/api/whatsapp/webhook' ||
    pathname === '/api/whatsapp/evolution' ||
    pathname === '/api/cron/check-alerts' ||
    pathname === '/api/web-form' ||
    pathname.startsWith('/api/public/document-upload') ||
    // Server-to-server desde el panel /santiago (se auto-protegen con
    // x-content-secret === CONTENT_ADMIN_SECRET dentro del handler)
    pathname.startsWith('/api/site-content/') ||
    pathname === '/api/blog/admin'
  ) {
    return NextResponse.next();
  }

  // Cambio de contraseña: requiere sesión de cualquier rol.
  if (pathname === '/cambiar-contrasena') {
    const token = request.cookies.get('crm-token')?.value;
    const payload = token ? await verifyToken(token) : null;
    if (!payload) return NextResponse.redirect(new URL('/login', request.url));
    return NextResponse.next();
  }

  // Contraseña temporal: hasta cambiarla solo se puede abrir la pantalla de cambio (y sus APIs de auth).
  const sessionToken = request.cookies.get('crm-token')?.value;
  if (sessionToken && pathname !== '/cambiar-contrasena') {
    const session = await verifyToken(sessionToken);
    if (session?.mustChangePassword) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ success: false, error: 'Debes cambiar tu contraseña temporal.', mustChangePassword: true }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/cambiar-contrasena', request.url));
    }
  }

  // Paneles del rediseño V2 (/panel/*): cada rol entra solo al suyo; el maestro (allRoles) a todos.
  if (pathname.startsWith('/panel')) {
    const token = request.cookies.get('crm-token')?.value || request.cookies.get('admin-token')?.value;
    const payload = token ? await verifyToken(token) : null;
    if (!payload) return NextResponse.redirect(new URL('/login', request.url));
    if (pathname === '/panel' || pathname === '/panel/') {
      return NextResponse.redirect(new URL(ROLE_HOME[payload.role], request.url));
    }
    if (!canAccessPanel(payload.role, pathname, payload.allRoles === true)) {
      return NextResponse.redirect(new URL(ROLE_HOME[payload.role], request.url));
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.sub);
    requestHeaders.set('x-user-role', payload.role);
    requestHeaders.set('x-user-name', payload.displayName);
    requestHeaders.set('x-user-all-roles', String(payload.allRoles === true));
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Portal de acceso del perito externo. La operación reutiliza las vistas
  // aisladas del CRM, pero este punto de entrada nunca admite roles internos.
  if (pathname.startsWith('/perito')) {
    // El portal anterior del perito se reemplazó por el Panel de Perito.
    return NextResponse.redirect(new URL('/panel/perito', request.url));
  }
  if (pathname === '/portal' || pathname === '/portal/') {
    return NextResponse.redirect(new URL('/panel/abogado', request.url));
  }

  // Protect /portal routes - cliente y abogado
  if (pathname.startsWith('/portal')) {
    const token = request.cookies.get('crm-token')?.value;
    if (!token) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    const payload = await verifyToken(token);
    if (!payload || !isPortalRole(payload.role)) {
      const response = NextResponse.redirect(new URL('/login', request.url));
      response.cookies.delete('crm-token');
      return response;
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.sub);
    requestHeaders.set('x-user-role', payload.role);
    requestHeaders.set('x-user-name', payload.displayName);

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect /crm routes - unified token
  if (pathname.startsWith('/crm')) {
    const token = request.cookies.get('crm-token')?.value;
    if (!token) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    const payload = await verifyToken(token);
    if (!payload) {
      const response = NextResponse.redirect(new URL('/login', request.url));
      response.cookies.delete('crm-token');
      return response;
    }

    // Clients and lawyers must use /portal, not /crm
    if (isPortalRole(payload.role)) {
      return NextResponse.redirect(new URL('/portal', request.url));
    }

    // El espacio del perito empieza en sus casos; no tiene un dashboard global
    // porque ese resumen contiene datos de clientes y operaciones ajenas.
    if (pathname === '/crm' || pathname === '/crm/dashboard') {
      const home = ROLE_HOME[payload.role];
      if (!home.startsWith('/crm') && payload.allRoles !== true) return NextResponse.redirect(new URL(home, request.url));
    }

    // Authenticated, but this role has no access to the requested module:
    // send them to their dashboard instead of logging them out.
    if (!canAccessRoute(payload.role, pathname, payload.allRoles === true)) {
      return NextResponse.redirect(new URL(ROLE_HOME[payload.role], request.url));
    }

    // Inject user info into headers for downstream use
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.sub);
    requestHeaders.set('x-user-role', payload.role);
    requestHeaders.set('x-user-name', payload.displayName);
    requestHeaders.set('x-user-all-roles', String(payload.allRoles === true));

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect /admin routes - admin role only
  if (pathname.startsWith('/admin')) {
    const token =
      request.cookies.get('admin-token')?.value ||
      request.cookies.get('crm-token')?.value;
    if (!token) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    const payload = await verifyToken(token);
    if (!payload || payload.role !== 'admin') {
      const response = NextResponse.redirect(new URL('/login', request.url));
      response.cookies.delete('admin-token');
      return response;
    }
    if (!canAccessRoute(payload.role, pathname, payload.allRoles === true)) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.sub);
    requestHeaders.set('x-user-role', payload.role);
    requestHeaders.set('x-user-name', payload.displayName);
    requestHeaders.set('x-user-all-roles', String(payload.allRoles === true));

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect API routes
  if (pathname.startsWith('/api/')) {
    // Skip auth endpoints (already handled above)
    if (pathname.startsWith('/api/auth/') || pathname === '/api/admin/init') {
      return NextResponse.next();
    }

    const authHeader = request.headers.get('authorization');
    const cookieToken =
      request.cookies.get('admin-token')?.value ||
      request.cookies.get('crm-token')?.value;
    const token = authHeader?.replace('Bearer ', '') || cookieToken;

    if (!token) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Token invalido' }, { status: 401 });
    }

    // Admin API routes require admin role
    if (pathname.startsWith('/api/admin') && payload.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.sub);
    requestHeaders.set('x-user-role', payload.role);
    requestHeaders.set('x-user-name', payload.displayName);
    requestHeaders.set('x-user-all-roles', String(payload.allRoles === true));

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/crm/:path*',
    '/admin/:path*',
    '/portal/:path*',
    '/perito/:path*',
    '/panel/:path*',
    '/cambiar-contrasena',
    '/api/:path*',
  ],
};
