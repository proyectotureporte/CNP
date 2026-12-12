import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth/jwt';
import { canAccessRoute } from '@/lib/auth/permissions';
import { isPortalRole } from '@/lib/types';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow login pages, public routes, and API auth routes
  if (
    pathname === '/crm/login' ||
    pathname === '/admin/login' ||
    pathname === '/portal/login' ||
    pathname === '/perito/login' ||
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

  // Portal de acceso del perito externo. La operación reutiliza las vistas
  // aisladas del CRM, pero este punto de entrada nunca admite roles internos.
  if (pathname.startsWith('/perito')) {
    const token = request.cookies.get('crm-token')?.value;
    if (!token) return NextResponse.redirect(new URL('/perito/login', request.url));
    const payload = await verifyToken(token);
    if (!payload || payload.role !== 'perito') {
      const response = NextResponse.redirect(new URL('/perito/login', request.url));
      response.cookies.delete('crm-token');
      return response;
    }
    return NextResponse.next();
  }

  // Protect /portal routes - cliente y abogado
  if (pathname.startsWith('/portal')) {
    const token = request.cookies.get('crm-token')?.value;
    if (!token) {
      return NextResponse.redirect(new URL('/portal/login', request.url));
    }
    const payload = await verifyToken(token);
    if (!payload || !isPortalRole(payload.role)) {
      const response = NextResponse.redirect(new URL('/portal/login', request.url));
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
      return NextResponse.redirect(new URL('/crm/login', request.url));
    }
    const payload = await verifyToken(token);
    if (!payload) {
      const response = NextResponse.redirect(new URL('/crm/login', request.url));
      response.cookies.delete('crm-token');
      return response;
    }

    // Clients and lawyers must use /portal, not /crm
    if (isPortalRole(payload.role)) {
      return NextResponse.redirect(new URL('/portal', request.url));
    }

    // El espacio del perito empieza en sus casos; no tiene un dashboard global
    // porque ese resumen contiene datos de clientes y operaciones ajenas.
    if (payload.role === 'perito' && (pathname === '/crm' || pathname === '/crm/dashboard')) {
      return NextResponse.redirect(new URL('/crm/cases', request.url));
    }

    // Authenticated, but this role has no access to the requested module:
    // send them to their dashboard instead of logging them out.
    if (!canAccessRoute(payload.role, pathname, payload.allRoles === true)) {
      return NextResponse.redirect(new URL(payload.role === 'perito' ? '/crm/cases' : '/crm', request.url));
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
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
    const payload = await verifyToken(token);
    if (!payload || payload.role !== 'admin') {
      const response = NextResponse.redirect(new URL('/admin/login', request.url));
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
    '/api/:path*',
  ],
};
