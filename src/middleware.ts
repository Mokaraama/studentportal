import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from './lib/auth/jwt';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  const lastActive = request.cookies.get('lastActive')?.value;
  const now = Date.now();
  const inactivityLimitMs = 10 * 60 * 1000;

  if (token) {
    const payload = verifyToken(token);

    if (payload && payload.role === 'STUDENT' && payload.mustChangePassword) {
      if (!request.nextUrl.pathname.startsWith('/student/change-password')) {
        return NextResponse.redirect(new URL('/student/change-password', request.url));
      }
    }

    if (payload && payload.role === 'STUDENT') {
      const last = lastActive ? Number(lastActive) : null;
      if (last && now - last > inactivityLimitMs) {
        const res = NextResponse.redirect(new URL('/login/student', request.url));
        res.cookies.set('token', '', { maxAge: 0, path: '/' });
        res.cookies.set('lastActive', '', { maxAge: 0, path: '/' });
        return res;
      }
      const res = NextResponse.next();
      res.cookies.set('lastActive', String(now), { maxAge: 300, path: '/' });
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/student/:path*'],
};
