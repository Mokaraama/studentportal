import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"

// Static mapping of shift codes to display names, matching Prisma enum Shift
const SHIFTS = [
  { id: "M", name: "Morning" },
  { id: "A", name: "Afternoon" },
  { id: "E", name: "Evening" },
]

export async function GET(request: NextRequest) {
  try {
    // Optional auth: only admins/superadmins should use this endpoint
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }


  

    // For now, return all shifts regardless of faculty/semester.
    // This mirrors bulk upload behavior which accepts any valid shift enum.
    return NextResponse.json({ success: true, data: SHIFTS })
  } catch (error) {
    console.error("Error fetching shifts:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}