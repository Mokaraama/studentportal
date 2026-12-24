import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { DegreeType, Role } from "@prisma/client"
import { listFees, upsertFee, removeFee } from "@/lib/fees-config"

export const GET = withAuth(async () => {
  const fees = listFees()
  return NextResponse.json({ success: true, data: fees })
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const body = await req.json() as { degreeType: DegreeType; faculty?: string | null; semester: number; amountCents: number; id?: string }
    if (!body || !body.degreeType || !body.semester || typeof body.amountCents !== 'number') {
      return NextResponse.json({ success: false, error: { code: "BAD_REQUEST", message: "Missing fields" } }, { status: 400 })
    }
    const saved = upsertFee({ id: body.id, degreeType: body.degreeType, faculty: body.faculty ?? null, semester: body.semester, amountCents: Math.max(0, Math.round(body.amountCents)) })
    return NextResponse.json({ success: true, data: saved }, { status: body.id ? 200 : 201 })
  } catch {
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to save fee" } }, { status: 500 })
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })

export const DELETE = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id") || undefined
    if (!id) return NextResponse.json({ success: false, error: { code: "BAD_REQUEST", message: "id required" } }, { status: 400 })
    const ok = removeFee(id)
    return NextResponse.json({ success: true, data: { removed: ok } })
  } catch {
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to delete fee" } }, { status: 500 })
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })
