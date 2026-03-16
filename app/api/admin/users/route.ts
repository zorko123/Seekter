import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      )
    }

    // Get all auth users using admin client (requires service role key)
    let authUsers: any[] = []
    let authUsersError: any = null
    try {
      // Use admin client to list all users
      const adminClient = createAdminClient()
      const { data: { users: authUsersData }, error: authError } = await adminClient.auth.admin.listUsers()
      if (!authError && authUsersData) {
        authUsers = authUsersData
        console.log(`Successfully fetched ${authUsers.length} auth users`)
      } else if (authError) {
        authUsersError = authError
        console.error("Error fetching auth users:", authError)
        // If admin API fails, we'll work with profiles only
      }
    } catch (error: any) {
      authUsersError = error
      console.error("Error creating admin client or fetching auth users:", error)
      if (error.message?.includes("SUPABASE_SERVICE_ROLE_KEY")) {
        console.warn("⚠️ SUPABASE_SERVICE_ROLE_KEY is missing. Add it to .env.local to see all users.")
      }
      // If admin client creation fails (missing service role key), we'll work with profiles only
    }

    // Get all user profiles using admin client (bypasses RLS)
    // Admin routes should always use admin client to see all profiles
    let profiles: any[] = []
    let profilesError: any = null
    
    try {
      // Always use admin client for admin routes to bypass RLS
      const adminClient = createAdminClient()
      const { data: adminProfilesData, error: adminProfilesErr } = await adminClient
        .from("user_profiles")
        .select("*")
        .order("created_at", { ascending: false })
      
      if (adminProfilesErr) {
        profilesError = adminProfilesErr
        console.error("Error fetching profiles with admin client:", adminProfilesErr)
      } else {
        profiles = adminProfilesData || []
        console.log(`Fetched ${profiles.length} profiles using admin client`)
      }
    } catch (error) {
      profilesError = error
      console.error("Error fetching profiles:", error)
    }

    // Create a map of user_id to profile
    const profilesMap = new Map(
      (profiles || []).map((p: any) => [p.user_id, p])
    )

    // Create a map of user_id to auth user
    const authUsersMap = new Map(
      authUsers.map((u: any) => [u.id, u])
    )

    // Combine auth users and profiles
    // If we have auth users, use them; otherwise use profiles
    const allUserIds = new Set([
      ...authUsers.map((u: any) => u.id),
      ...profiles.map((p: any) => p.user_id)
    ])

    const users = Array.from(allUserIds).map((userId) => {
      const authUser = authUsersMap.get(userId)
      const profile = profilesMap.get(userId)
      
      // Get subscription data directly from database
      // Use current_plan_id if available (shows immediate change after upgrade/downgrade), otherwise subscription_type
      const currentPlanId = profile?.current_plan_id || profile?.subscription_type || null
      const subscriptionType = profile?.subscription_type || null
      
      // Get billing interval directly from database
      const billingInterval = profile?.billing_interval || null
      
      // Get subscription status directly from database
      // If no subscription_status in DB, default to "pending" if no subscription, "active" if has subscription
      let subscriptionStatus = profile?.subscription_status || null
      if (!subscriptionStatus) {
        // If no status in DB, check if they have a subscription
        const hasSubscription = currentPlanId !== null || subscriptionType !== null || (profile?.dodo_subscription_id !== null && profile?.dodo_subscription_id !== undefined)
        subscriptionStatus = hasSubscription ? "active" : "pending"
      }
      
      // Starter with active trial (hasn't paid yet) → "Starter (Trial)"
      const trialEndDate = profile?.trial_end_date ? new Date(profile.trial_end_date) : null
      const hasEverHadPaid = !!profile?.has_ever_had_paid_subscription
      const isStarterTrial = (currentPlanId === "starter" || subscriptionType === "starter") &&
        trialEndDate && trialEndDate > new Date() && !hasEverHadPaid

      // Package display: Early Adopter, Starter (Trial), Starter, Growth, Business, or Pending
      const planName = isStarterTrial
        ? "Starter (Trial)"
        : (currentPlanId === "early_adopter" || subscriptionType === "early_adopter")
        ? "Early Adopter"
        : (currentPlanId
          ? (currentPlanId === "trial" ? "Trial" : currentPlanId.charAt(0).toUpperCase() + currentPlanId.slice(1))
          : (subscriptionType
            ? (subscriptionType === "trial" ? "Trial" : subscriptionType.charAt(0).toUpperCase() + subscriptionType.slice(1))
            : null))

      const packageDisplay = planName ?? "Pending"
      
      // Determine subscription display (monthly, yearly, or "pending")
      // Use billing_interval directly from database
      let subscriptionDisplay = "pending"
      if (billingInterval === "monthly") {
        subscriptionDisplay = "monthly"
      } else if (billingInterval === "yearly") {
        subscriptionDisplay = "yearly"
      } else if (subscriptionType === "trial" || currentPlanId === "trial" || isStarterTrial) {
        subscriptionDisplay = "trial"
      } else if (subscriptionType === "early_adopter" || currentPlanId === "early_adopter") {
        subscriptionDisplay = billingInterval === "yearly" ? "yearly" : "monthly"
      }
      
      const cancellationScheduledAt = profile?.cancellation_scheduled_at ?? null

      // Application-level representation: if subscription_status is active but we have
      // a cancellation_scheduled_at date, treat it as \"scheduled_for_cancellation\" for UI.
      const effectiveStatus =
        cancellationScheduledAt && (subscriptionStatus === "active" || !subscriptionStatus)
          ? "scheduled_for_cancellation"
          : subscriptionStatus

      return {
        id: userId,
        email: authUser?.email || (authUser?.email_confirmed_at ? authUser?.email : "N/A"),
        name: profile?.name || authUser?.user_metadata?.name || (authUser as any)?.raw_user_meta_data?.name || null,
        isAdmin: profile?.is_admin || false,
        createdAt: profile?.created_at || authUser?.created_at || new Date().toISOString(),
        lastSignInAt: (authUser as any)?.last_sign_in_at ?? null,
        subscription: subscriptionDisplay,
        package: packageDisplay,
        status: effectiveStatus as "active" | "on_hold" | "cancelled" | "expired" | "pending" | "scheduled_for_cancellation",
        subscriptionType: currentPlanId || subscriptionType,
        billingInterval: billingInterval,
        cancellationScheduledAt,
        nextBillingDate: profile?.next_billing_date ?? null,
      }
    })

    // Sort by created date
    users.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    console.log(`[ADMIN USERS] Returning ${users.length} users (${profiles.length} profiles matched)`)
    
    // Log summary of subscription statuses for debugging
    const statusCounts = users.reduce((acc, u) => {
      acc[u.status] = (acc[u.status] || 0) + 1
      return acc
    }, {} as Record<string, number>)
    console.log(`[ADMIN USERS] Status breakdown:`, statusCounts)

    return NextResponse.json({ 
      users,
      _debug: {
        authUsersCount: authUsers.length,
        profilesCount: profiles.length,
        authUsersError: authUsersError?.message || null,
        profilesError: profilesError?.message || null,
      }
    })
  } catch (error: any) {
    console.error("Error fetching users:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch users" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { email, name, role, password } = body

    if (!email || !name || !password) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Create user in auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    })

    if (authError) {
      throw authError
    }

    // Create profile
    const { error: profileError } = await supabase
      .from("user_profiles")
      .insert({
        user_id: authData.user.id,
        name,
        is_admin: role === "admin",
      })

    if (profileError) {
      throw profileError
    }

    return NextResponse.json({ success: true, user: authData.user })
  } catch (error: any) {
    console.error("Error creating user:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create user" },
      { status: 500 }
    )
  }
}
