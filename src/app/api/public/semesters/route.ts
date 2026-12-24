import { NextResponse } from "next/server";

export async function GET() {
  try {
    const semesters = [
      { id: "1", name: "First Semester" },
      { id: "2", name: "Second Semester" },
    ];

    return NextResponse.json({
      success: true,
      data: semesters,
    });
  } catch (error) {
    console.error("Get semesters error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}