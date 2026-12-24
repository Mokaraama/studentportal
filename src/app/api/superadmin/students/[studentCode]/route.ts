import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth } from "@/lib/auth/middleware";
import { Role, type Shift } from "@prisma/client";

export const PUT = withAuth(
  async (req, { params }: { params: { studentCode: string } }) => {
    try {
      const body = await req.json();

      // Allow updating these fields only
      const {
        name,
        phone,
        facultyId,
        departmentId,
        year,
        shift,
        currentSemester,
        isActive,
        isScholarship,
      } = body as Partial<{
        name: string;
        phone: string;
        facultyId: string;
        departmentId: string | null;
        year: number;
        shift: Shift;
        currentSemester: number;
        isActive: boolean;
        isScholarship: boolean;
      }>;

      // Fetch target student first
      const existing = await prisma.student.findUnique({
        where: { studentCode: params.studentCode },
        include: { user: { select: { id: true, phone: true } } },
      });
      if (!existing) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
          { status: 404 }
        );
      }

      // Superadmin can update any student without faculty restrictions

      // Validate numeric fields if present
      if (year !== undefined && !Number.isFinite(Number(year))) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid year" } },
          { status: 400 }
        );
      }
      if (
        currentSemester !== undefined &&
        (!Number.isFinite(Number(currentSemester)) || Number(currentSemester) < 1 || Number(currentSemester) > 9)
      ) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid currentSemester (1-9)" } },
          { status: 400 }
        );
      }

      // Validate enums if present
      const shiftValues: Shift[] = ["M", "A", "E"];
      if (shift && !shiftValues.includes(shift)) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid shift" } },
          { status: 400 }
        );
      }

      // Validate faculty if present
      if (facultyId) {
        const fac = await prisma.faculty.findUnique({ where: { id: facultyId } });
        if (!fac) {
          return NextResponse.json(
            { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid faculty" } },
            { status: 400 }
          );
        }
        if (fac.degreeType !== existing.degreeType) {
          return NextResponse.json(
            { success: false, error: { code: "VALIDATION_ERROR", message: "Faculty degree type mismatch" } },
            { status: 400 }
          );
        }
      }

      // Validate department belongs to faculty if provided
      let deptIdToUse: string | null | undefined = undefined;
      if (departmentId !== undefined) {
        if (departmentId === null || departmentId === "") {
          deptIdToUse = null;
        } else {
          const dept = await prisma.department.findUnique({
            where: { id: String(departmentId) },
            select: { id: true, facultyId: true, degreeType: true },
          });
          if (!dept) {
            return NextResponse.json(
              { success: false, error: { code: "VALIDATION_ERROR", message: "Department not found" } },
              { status: 400 }
            );
          }
          const targetFacultyId = facultyId ?? existing.facultyId;
          if (!dept.facultyId || dept.facultyId !== targetFacultyId) {
            return NextResponse.json(
              { success: false, error: { code: "VALIDATION_ERROR", message: "Department not in selected faculty" } },
              { status: 400 }
            );
          }
          if (dept.degreeType !== existing.degreeType) {
            return NextResponse.json(
              { success: false, error: { code: "VALIDATION_ERROR", message: "Department degree type mismatch" } },
              { status: 400 }
            );
          }
          deptIdToUse = dept.id;
        }
      }

      // If phone is provided and changed, ensure uniqueness
      if (phone && phone !== existing.user.phone) {
        const phoneExists = await prisma.user.findUnique({ where: { phone } });
        if (phoneExists) {
          return NextResponse.json(
            { success: false, error: { code: "VALIDATION_ERROR", message: "Phone number already exists" } },
            { status: 400 }
          );
        }
      }

      // Calculate entryYear if year is provided (two-digit to full year)
      const updates: Record<string, unknown> = {};
      if (name !== undefined) updates.name = name;
      if (facultyId !== undefined) updates.facultyId = facultyId;
      if (deptIdToUse !== undefined) updates.departmentId = deptIdToUse;
      // Superadmins can update year
      // Year is locked for updates in the UI; ignore if provided
      if (shift !== undefined) updates.shift = shift;
      if (currentSemester !== undefined) updates.currentSemester = Number(currentSemester);
      if (isActive !== undefined) updates.isActive = Boolean(isActive);
      if (isScholarship !== undefined) updates.isScholarship = Boolean(isScholarship);

      const result = await prisma.$transaction(async (tx) => {
        // Update user.phone if needed
        if (phone && phone !== existing.user.phone) {
          await tx.user.update({ where: { id: existing.user.id }, data: { phone, updatedAt: new Date() } });
        }

        // Update student fields
        const student = await tx.student.update({
          where: { studentCode: params.studentCode },
          data: updates,
          include: {
            user: { select: { phone: true } },
            faculty: { select: { name: true, displayName: true } },
          },
        });

        return student;
      });

      // Shape response for frontend Student type
      return NextResponse.json({
        success: true,
        data: {
          studentCode: result.studentCode,
          name: result.name,
          phone: result.user?.phone || "",
          faculty: result.faculty?.displayName || result.faculty?.name || "",
          facultyId: result.facultyId,
          degreeType: result.degreeType,
          departmentId: result.departmentId ?? undefined,
          year: result.year,
          shift: result.shift,
          currentSemester: result.currentSemester,
          isActive: result.isActive,
          isScholarship: result.isScholarship,
        },
      });
    } catch (error) {
      console.error("Error updating student:", error);
      return NextResponse.json(
        { success: false, error: { code: "SERVER_ERROR", message: "Internal server error" } },
        { status: 500 }
      );
    }
  },
  { roles: [Role.SUPERADMIN] }
);

export const DELETE = withAuth(
  async (req, { params }: { params: { studentCode: string } }) => {
    try {
      await prisma.$transaction(async (tx) => {
        const student = await tx.student.findUnique({
          where: { studentCode: params.studentCode },
        });
        if (!student) {
          throw new Error("Student not found");
        }
        await tx.student.delete({ where: { studentCode: params.studentCode } });
        await tx.user.delete({ where: { id: student.userId } });
      });

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error deleting student:", error);
      return NextResponse.json(
        { success: false, error: "Internal server error" },
        { status: 500 }
      );
    }
  },
  { roles: [Role.SUPERADMIN] }
);