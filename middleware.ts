import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow only the home page and API routes (especially mailerlite subscribe)
  const allowedRoutes = ["/", "/api/mailerlite/subscribe"]
  const isAllowedRoute = allowedRoutes.includes(pathname) || pathname.startsWith("/api/")

  // Block all other routes and redirect to home
  if (!isAllowedRoute) {
    return NextResponse.redirect(new URL("/", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Static assets (images, fonts, videos, etc.)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|mp4|webm|mov)).*)",
  ],
}

