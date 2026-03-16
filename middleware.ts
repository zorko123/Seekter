import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { isAdmin as checkIsAdminServer } from "@/lib/supabase/queries/user-profiles"
import { hasActiveSubscription } from "@/lib/subscription/has-active-subscription"

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value)
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  try {
    // Get user from session
    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Public routes that don't require authentication (include sitemap/robots so crawlers get XML, not redirect)
    const publicRoutes = ["/", "/sign-in", "/sign-up", "/auth/callback", "/forgot-password", "/reset-password", "/unauthorized", "/pricing", "/check-subscription", "/affiliate", "/contact-us", "/blog", "/leads", "/sitemap.xml", "/robots.txt", "/ai-overview", "/llms.txt", "/faq"]
    const isPublicRoute = publicRoutes.some((route) =>
      request.nextUrl.pathname === route || (route !== "/" && request.nextUrl.pathname.startsWith(route))
    )

    // Admin-only routes
    const adminRoutes = ["/backend"]
    const isAdminRoute = adminRoutes.some((route) =>
      request.nextUrl.pathname === route || (route !== "/" && request.nextUrl.pathname.startsWith(route))
    )

    // If user is not authenticated and trying to access protected route
    if (!user && !isPublicRoute) {
      const redirectUrl = new URL("/sign-in", request.url)
      const redirectParam = request.nextUrl.searchParams.get("redirect")
      if (redirectParam) {
        redirectUrl.searchParams.set("redirect", redirectParam)
      } else {
        redirectUrl.searchParams.set("redirect", request.nextUrl.pathname)
      }
      return NextResponse.redirect(redirectUrl)
    }

    // Check admin access for admin routes
    if (isAdminRoute) {
      if (!user) {
        // Not authenticated, redirect to sign-in
        const redirectUrl = new URL("/sign-in", request.url)
        redirectUrl.searchParams.set("redirect", request.nextUrl.pathname)
        return NextResponse.redirect(redirectUrl)
      }
      
      // Check if user is admin
      try {
        const userIsAdmin = await checkIsAdminServer(user.id, supabase)
        if (!userIsAdmin) {
          // Not admin, redirect to unauthorized page
          return NextResponse.redirect(new URL("/unauthorized", request.url))
        }
      } catch (error) {
        console.error("Error checking admin status in middleware:", error)
        // On error, redirect to unauthorized
        return NextResponse.redirect(new URL("/unauthorized", request.url))
      }
    }

    // Allow settings and pricing pages even without subscription (for payment success redirects)
    const allowedRoutesWithoutSubscription = ["/settings", "/pricing"]
    const isAllowedRoute = allowedRoutesWithoutSubscription.some((route) =>
      request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(route)
    )

    // Check if user has a payment method (dodo_subscription_id) for protected routes
    // Users without payment method must go to pricing to start trial
    // Users with on_hold status must update payment method (redirect to pricing)
    // BUT allow settings and pricing pages (for payment success redirects)
    if (user && !isPublicRoute && !isAdminRoute && !isAllowedRoute) {
      try {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("is_admin, dodo_subscription_id, subscription_status")
          .eq("user_id", user.id)
          .single()

        // Admins always have access
        if (profile?.is_admin) {
          // Allow access
        } else if (!profile?.dodo_subscription_id) {
          // User doesn't have payment method - redirect to pricing
          console.log(`[MIDDLEWARE] User ${user.id} has no dodo_subscription_id - redirecting to pricing`)
          return NextResponse.redirect(new URL("/pricing", request.url))
        } else if (profile?.subscription_status === "on_hold" || profile?.subscription_status === "on hold") {
          // User's subscription is on hold - they need to update payment method (or admin can Resume)
          console.log(`[MIDDLEWARE] User ${user.id} has subscription_status: ${profile?.subscription_status} - redirecting to settings`)
          const redirectUrl = new URL("/settings", request.url)
          redirectUrl.searchParams.set("on_hold", "true")
          return NextResponse.redirect(redirectUrl)
        } else if (profile?.subscription_status === "expired") {
          // Subscription period ended (e.g. trial not converted, or paid period ended after cancel) – send to pricing to resubscribe
          console.log(`[MIDDLEWARE] User ${user.id} has subscription_status: expired - redirecting to pricing`)
          return NextResponse.redirect(new URL("/pricing", request.url))
        } else {
          // active, scheduled_for_cancellation, cancelled (may still be in period): allow access
          console.log(`[MIDDLEWARE] User ${user.id} has subscription_status: ${profile?.subscription_status}, allowing access`)
        }
      } catch (error) {
        console.error("Error checking subscription in middleware:", error)
        // On error, redirect to pricing to be safe
        return NextResponse.redirect(new URL("/pricing", request.url))
      }
    }

    // If user is authenticated and trying to access home page, redirect to find-websites
    // But don't redirect if they're accessing admin routes (handled above) or pricing/settings pages
    // Allow authenticated users to access pricing and settings pages freely
    const allowedPublicRoutesForAuth = ["/pricing", "/settings"]
    const shouldRedirectFromPublic = !allowedPublicRoutesForAuth.some(route => 
      request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(route)
    )
    
    if (user && isPublicRoute && !isAdminRoute && shouldRedirectFromPublic && !request.nextUrl.pathname.startsWith("/auth/callback")) {
      const redirectParam = request.nextUrl.searchParams.get("redirect")
      
      // If redirect param is provided, use it
      if (redirectParam) {
        const redirectTo = decodeURIComponent(redirectParam)
        if (redirectTo !== request.nextUrl.pathname && redirectTo.startsWith("/")) {
          return NextResponse.redirect(new URL(redirectTo, request.url))
        }
      } else {
        // For home page, always redirect authenticated users to find-websites
        if (request.nextUrl.pathname === "/") {
          return NextResponse.redirect(new URL("/find-websites", request.url))
        }
      }
    }
  } catch (error) {
    console.error("Middleware auth error:", error)
  }

  return response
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

