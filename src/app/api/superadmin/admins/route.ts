import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password"

// GET -> list admins, POST -> create admin
export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || user.role !== "SUPERADMIN") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        },
        { status: 401 },
      )
    }

    const admins = await prisma.admin.findMany({
      include: { user: { select: { id: true, email: true, role: true, isActive: true, phone: true } }, faculty: true, department: true },
      orderBy: { createdAt: "desc" },
    })

    const data = admins.map((a) => ({
      id: a.id,
      name: a.name,
      email: a.user?.email,
      role: a.user?.role,
      phone: a.user?.phone,
      section: a.section,
      status: a.status,
      faculty: a.faculty?.displayName ?? a.faculty?.name,
      department: a.department?.name,
      createdAt: a.createdAt,
    }))

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("Error listing admins:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || user.role !== "SUPERADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, email, password, facultyId, phone, section, status } = body as { name: string; email: string; password: string; facultyId?: string; phone?: string; section?: string; status?: string }

    if (!name || !email || !password) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Missing required fields" },
        },
        { status: 400 },
      )
    }

    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "WEAK_PASSWORD",
            message: passwordValidation.errors.join(". "),
          },
        },
        { status: 400 },
      )
    }

    // Check existing user
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "EMAIL_EXISTS", message: "User with this email already exists" },
        },
        { status: 400 },
      )
    }

    if (phone) {
      const normalized = phone.replace(/\D/g, "")
      const noLeadingZero = normalized.replace(/^0/, "")
      const plusPlain = `+${normalized}`
      const plusCountry = `+251${noLeadingZero}`
      const existingPhone = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: normalized },
            { phone: noLeadingZero },
            { phone: plusPlain },
            { phone: plusCountry },
            { phone: { contains: normalized } },
            { phone: { contains: noLeadingZero } },
          ],
        },
      })
      if (existingPhone) {
        return NextResponse.json(
          {
            success: false,
            error: { code: "PHONE_EXISTS", message: "User with this phone already exists" },
          },
          { status: 400 },
        )
      }
    }

    const hashed = await hashPassword(password)

    // Create user and admin profile in a transaction
    const created = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { email, passwordHash: hashed, role: "ADMIN", phone: phone || null, isActive: (status ?? "active") !== "inactive" } })

      // Find faculty by code if provided
      let facId: string | null = null
      if (facultyId && facultyId !== "none") {
        const f = await tx.faculty.findUnique({ where: { id: facultyId } })
        if (f) facId = f.id
      }

      const admin = await tx.admin.create({ data: { userId: u.id, name, facultyId: facId, section: section || null, status: status ?? "active" } })

      return { user: u, admin }
    })

    // Return admin list item
    return NextResponse.json({ success: true, data: { id: created.admin.id, name: created.admin.name, email, phone: created.user.phone, section: created.admin.section, status: created.admin.status, facultyId: created.admin.facultyId || null } }, { status: 201 })
  } catch (error) {
    console.error("Error creating admin:", error)
    const message = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message },
      },
      { status: 500 },
    )
  }
}
