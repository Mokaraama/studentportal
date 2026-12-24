import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { $Enums } from "@prisma/client";

export async function GET(request: Request) {
  try {
    const degree = new URL(request.url).searchParams.get("degree")
    const where = degree ? { degreeType: degree === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR } : undefined
    const faculties = await prisma.faculty.findMany({
      where,
      select: {
        id: true,
        name: true,
        displayName: true,
        degreeType: true,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({
      success: true,
      data: faculties,
    });
  } catch (error) {
    console.error("Get faculties error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}
