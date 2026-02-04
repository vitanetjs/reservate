import { auth } from "@/auth"
import { NextResponse } from "next/server"

export default auth((req) => {
  const { pathname } = req.nextUrl
  const isLoggedIn = !!req.auth

  // Rutas publicas
  const isPublicRoute =
    pathname.startsWith('/api/reservas') ||
    pathname.match(/^\/[a-z0-9-]+$/) || // Rutas de locales (ej: /patio-barefoot-lima)
    pathname === '/' ||
    pathname.startsWith('/auth')

  // Rutas de admin requieren autenticacion
  const isAdminRoute = pathname.startsWith('/dashboard') || pathname.startsWith('/admin')

  if (isAdminRoute && !isLoggedIn) {
    return NextResponse.redirect(new URL('/auth/login', req.url))
  }

  if (pathname.startsWith('/auth') && isLoggedIn) {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
