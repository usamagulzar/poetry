import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createSessionToken, COOKIE_NAME, MAX_AGE_SECONDS } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { password } = (await req.json()) as { password: string };
    const secret = process.env.ADMIN_SECRET;

    if (!secret || !password || password !== secret) {
      // Use constant-time-ish delay to slow brute-force
      await new Promise((r) => setTimeout(r, 400));
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
    }

    const token = await createSessionToken(secret);
    const cookieStore = await cookies();

    cookieStore.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: MAX_AGE_SECONDS,
      sameSite: 'lax',
      path: '/',
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[auth/login]', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
