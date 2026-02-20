import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

const BUCKET = "blog-hero"
const MAX_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"]

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "File too large (max 5MB)" },
        { status: 400 }
      )
    }
    const type = file.type?.toLowerCase() || ""
    if (!ALLOWED.includes(type)) {
      return NextResponse.json(
        { error: "Invalid type. Use JPEG, PNG, WebP or GIF." },
        { status: 400 }
      )
    }

    const ext = type.split("/")[1] || "jpg"
    const name = `hero/${crypto.randomUUID()}.${ext}`

    const admin = createAdminClient()
    const { data, error } = await admin.storage
      .from(BUCKET)
      .upload(name, file, { contentType: type, upsert: false })

    if (error) {
      console.error("[upload-hero]", error)
      return NextResponse.json(
        { error: error.message || "Upload failed" },
        { status: 500 }
      )
    }

    const {
      data: { publicUrl },
    } = admin.storage.from(BUCKET).getPublicUrl(data.path)

    return NextResponse.json({ url: publicUrl })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json(
      { error: e.message || "Upload failed" },
      { status: 500 }
    )
  }
}
