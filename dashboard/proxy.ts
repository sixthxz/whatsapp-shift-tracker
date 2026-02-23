import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'
import { checkRateLimit } from '@/lib/rate-limit'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'default-secret-change-in-production'
)

const publicPaths = [
  '/login',
  '/api/auth/login',
  '/offline.html',
  '/manifest.json',
  '/sw.js',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon.ico',
]

const botPaths = ['/api/bot']

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Rate limit login attempts before anything else
  if (pathname === '/api/auth/login' && request.method === 'POST') {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip') ??
      'unknown'

    const result = checkRateLimit(ip)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Intenta de nuevo en un momento.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(result.retryAfter ?? 60),
            'X-RateLimit-Limit': String(result.limit),
            'X-RateLimit-Remaining': '0',
          },
        }
      )
    }
  }

  // Allow public paths
  if (publicPaths.some((path) => pathname.startsWith(path))) {
    return NextResponse.next()
  }

  // Allow bot API paths (verified with API key internally)
  if (botPaths.some((path) => pathname.startsWith(path))) {
    return NextResponse.next()
  }

  // Allow static files
  if (pathname.startsWith('/_next') || pathname.includes('.')) {
    return NextResponse.next()
  }

  const token = request.cookies.get('auth-token')?.value

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  try {
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const rol = payload.rol as string
    const userId = payload.userId as string

    // Redirect root based on role
    if (pathname === '/') {
      return NextResponse.redirect(
        new URL(rol === 'admin' ? '/admin' : '/dashboard', request.url)
      )
    }

    // Protect admin routes
    if (pathname.startsWith('/admin') && rol !== 'admin') {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    // Forward user context to API routes
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-id', userId)
    requestHeaders.set('x-user-rol', rol)

    return NextResponse.next({ request: { headers: requestHeaders } })
  } catch {
    // Invalid or expired token
    const response = NextResponse.redirect(new URL('/login', request.url))
    response.cookies.delete('auth-token')
    return response
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}