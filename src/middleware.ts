import { NextRequest, NextResponse } from 'next/server';
import { verifySessionToken, COOKIE_NAME } from '@/lib/auth';

/** Admin UI paths that don't require auth */
const PUBLIC_ADMIN = ['/admin/login'];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminUI  = pathname.startsWith('/admin');
  const isAdminAPI = pathname.startsWith('/api/admin');

  // Not an admin path → skip
  if (!isAdminUI && !isAdminAPI) return NextResponse.next();

  // Public admin paths (login page) → skip auth
  if (PUBLIC_ADMIN.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next();
  }

  const secret = process.env.ADMIN_SECRET;
  const token  = req.cookies.get(COOKIE_NAME)?.value;

  const authed = !!(secret && token && (await verifySessionToken(token, secret)));

  if (!authed) {
    if (isAdminAPI) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = '/admin/login';
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
