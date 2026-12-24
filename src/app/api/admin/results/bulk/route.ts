import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { calculateGrade } from "@/lib/ultis"
import * as XLSX from "xlsx"

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let formData
    try {
      formData = await request.formData()
    } catch (error) {
      console.error("[v0] FormData parsing error:", error)
      return NextResponse.json(
        { error: "Failed to parse file upload. Please ensure you're uploading a valid Excel file." },
        { status: 400 },
      )
    }

    const file = formData.get("file") as File | null
    const facultyId = formData.get("facultyId") as string
    const semester = formData.get("semester") as string
    const uploadMode = formData.get("uploadMode") as string
    const departmentId = formData.get("departmentId") as string | null
    const shift = formData.get("shift") as string | null

    console.log("[v0] Form data received:")
    console.log("[v0] facultyId:", facultyId)
    console.log("[v0] semester:", semester)
    console.log("[v0] uploadMode:", uploadMode)
    console.log("[v0] departmentId:", departmentId)
    console.log("[v0] shift:", shift)
    console.log("[v0] file:", file?.name)

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    if (!facultyId || !semester) {
      return NextResponse.json({ error: "Faculty and semester are required" }, { status: 400 })
    }

    // Validate upload mode
    if (!uploadMode || !["insert", "upsert"].includes(uploadMode)) {
      return NextResponse.json({ error: "Upload mode must be either 'insert' or 'upsert'" }, { status: 400 })
    }

    // Validate semester-specific requirements
    const semesterNum = Number(semester)

    // For semesters 1-7: Shift is required, Department should NOT be provided
    if (semesterNum >= 1 && semesterNum <= 7) {
      if (!shift) {
        return NextResponse.json({ error: "Shift is required for semesters 1-7" }, { status: 400 })
      }
      if (departmentId) {
        return NextResponse.json({ error: "Department should not be provided for semesters 1-7" }, { status: 400 })
      }
    }

    // For semesters 8-9: Department is required, Shift should NOT be provided
    if (semesterNum >= 8 && semesterNum <= 9) {
      if (!departmentId) {
        return NextResponse.json({ error: "Department is required for semesters 8-9" }, { status: 400 })
      }
      if (shift) {
        return NextResponse.json({ error: "Shift should not be provided for semesters 8-9" }, { status: 400 })
      }
    }

    let buffer: ArrayBuffer
    try {
      buffer = await file.arrayBuffer()
      if (!buffer || buffer.byteLength === 0) {
        return NextResponse.json({ error: "Failed to read file content" }, { status: 400 })
      }
    } catch (error) {
      console.error("[v0] Buffer conversion error:", error)
      return NextResponse.json({ error: "Failed to read file content" }, { status: 400 })
    }

    // Read and parse the Excel file
    let workbook: XLSX.WorkBook
    let worksheetData: (string | number | null | undefined)[][]

    try {
      workbook = XLSX.read(buffer, { type: "array" })
      const sheetName = workbook.SheetNames[0]
      if (!sheetName) {
        return NextResponse.json({ error: "Excel file has no sheets" }, { status: 400 })
      }

      const worksheet = workbook.Sheets[sheetName]
      worksheetData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as (string | number | null | undefined)[][]

      if (!worksheetData || worksheetData.length === 0) {
        return NextResponse.json({ error: "No data found in Excel file" }, { status: 400 })
      }
    } catch (error) {
      console.error("[v0] Excel parsing error:", error)
      return NextResponse.json(
        { error: "Failed to parse Excel file. Ensure it's a valid .xlsx or .xls file with data." },
        { status: 400 },
      )
    }

    console.log("[v0] Excel data parsed:", worksheetData.length, "rows")
    console.log("[v0] Full worksheet data:", worksheetData)

    const created: Array<{ studentCode: string; courseCode: string }> = []
    const updated: Array<{ studentCode: string; courseCode: string }> = []
    const failures: Array<{ row: number; error: string; studentCode?: string; courseCode?: string }> = []

    // Helpers for robust header parsing
    const normalizeHeader = (val: unknown) => String(val ?? "").trim().toUpperCase()
    const isAlphaNum = (s: string) => /^[A-Z0-9]+$/.test(s)
    const bannedHeaders = new Set([
      "TOTAL", "AVERAGE", "MEAN", "GRADE", "GRADES", "REMARK", "REMARKS", "COMMENT", "COMMENTS",
      "NAME", "NAMES", "FULLNAME", "GENDER", "SEX", "AGE", "PHOTO", "PICTURE", "SIGNATURE"
    ])
    const isCourseHeader = (raw: unknown) => {
      const val = normalizeHeader(raw)
      if (!val) return false
      if (!isAlphaNum(val)) return false
      if (bannedHeaders.has(val)) return false
      // Accept letter-only codes (e.g., "CSC", "SES") and alphanumeric codes (e.g., "CS2", "CS3100")
      // Require at least 2 characters to avoid single-letter noise
      return /^[A-Z]{2,}[0-9]*$/.test(val)
    }

    // Process the Excel data - look for student codes and course codes
    let courseCodes: string[] = []
    let dataStartRow = 0

    // Find the row with course codes (headers) - more flexible approach
    for (let i = 0; i < worksheetData.length; i++) {
      const row = worksheetData[i]
      if (Array.isArray(row) && row.length > 0) {
        const firstCell = String(row[0] || "").trim().toLowerCase()
        
        // Look for header row with "studentcode" or similar
        if (firstCell.includes('student') || firstCell.includes('code') || firstCell.includes('id')) {
          // This is likely the header row
          courseCodes = row.slice(1)
            .map(cell => normalizeHeader(cell))
            .filter(isCourseHeader)
          
          if (courseCodes.length > 0) {
            dataStartRow = i + 1
            console.log("[v0] Found header row at:", i, "with course codes:", courseCodes)
            break
          }
        }
        
        // Also check if first cell looks like a student code
        if (/^[A-Z]+\/\d+\/[A-Z]\d+$/.test(String(row[0] || "").trim())) {
          // This looks like a student code row, check if first row has course codes
          if (worksheetData[0]) {
            courseCodes = worksheetData[0].slice(1)
              .map(cell => normalizeHeader(cell))
              .filter(isCourseHeader)
            
            if (courseCodes.length > 0) {
              dataStartRow = i
              console.log("[v0] Found student row at:", i, "with course codes from row 0:", courseCodes)
              break
            }
          }
        }
      }
    }

    // If we still didn't find course codes, try to auto-detect from all rows
    if (courseCodes.length === 0) {
      console.log("[v0] Trying auto-detection for course codes...")
      
      // Look for any row that might contain course codes
      for (let i = 0; i < Math.min(5, worksheetData.length); i++) {
        const row = worksheetData[i]
        if (Array.isArray(row) && row.length > 1) {
          const potentialCourseCodes = row.slice(1)
            .map(cell => normalizeHeader(cell))
            .filter(isCourseHeader)
          
          if (potentialCourseCodes.length > 0) {
            courseCodes = potentialCourseCodes
            dataStartRow = i + 1
            console.log("[v0] Auto-detected course codes at row:", i, "codes:", courseCodes)
            break
          }
        }
      }
    }

    console.log("[v0] Final course codes:", courseCodes)
    console.log("[v0] Data starts at row:", dataStartRow)

    if (courseCodes.length === 0) {
      // Try one more approach - look for common course code patterns in the entire sheet
      const allPotentialCodes: string[] = []
      for (let i = 0; i < worksheetData.length; i++) {
        const row = worksheetData[i]
        if (Array.isArray(row)) {
          for (let j = 0; j < row.length; j++) {
            const cell = normalizeHeader(row[j])
            if (isCourseHeader(cell)) {
              allPotentialCodes.push(cell)
            }
          }
        }
      }
      
      // Remove duplicates and use the most common ones
      const uniqueCodes = [...new Set(allPotentialCodes)]
      if (uniqueCodes.length > 0) {
        courseCodes = uniqueCodes
        dataStartRow = 1 // Assume data starts from row 1
        console.log("[v0] Found course codes from entire sheet:", courseCodes)
      }
    }

    if (courseCodes.length === 0) {
      return NextResponse.json({ 
        error: "No course headers detected. Put course codes in the header row next to the student code column."
      }, { status: 400 })
    }

    let processedRows = 0

    // Process each data row
    for (let i = dataStartRow; i < worksheetData.length; i++) {
      const row = worksheetData[i]
      if (!Array.isArray(row) || row.length === 0) continue

      const studentCode = String(row[0] || "").trim()
      
      // Skip if not a valid student code
      if (!studentCode || !/^[A-Z]+\/\d+\/[A-Z]\d+$/.test(studentCode)) {
        console.log("[v0] Skipping invalid student code:", studentCode, "at row", i)
        continue
      }

      processedRows++

      // Process each course for this student
      for (let j = 0; j < courseCodes.length; j++) {
        const courseCode = courseCodes[j]
        const scoreValue = row[j + 1] // j+1 because first column is student code
        
        if (scoreValue === undefined || scoreValue === null || scoreValue === "") {
          continue // Skip if no score
        }

        const total = Number(scoreValue)
        if (!Number.isFinite(total) || total < 0 || total > 100) {
          failures.push({ 
            row: i + 1, 
            error: `Invalid score (must be 0-100)`, 
            studentCode, 
            courseCode 
          })
          continue
        }

        // Validate student exists
        const student = await prisma.student.findUnique({ where: { studentCode } })
        if (!student) {
          failures.push({ 
            row: i + 1, 
            error: `Student not found: ${studentCode}`, 
            studentCode, 
            courseCode 
          })
          continue
        }

        // Validate course exists - try case insensitive search
        const course = await prisma.course.findFirst({
          where: {
            courseCode: {
              equals: courseCode,
              mode: 'insensitive'
            }
          }
        })

        if (!course) {
          failures.push({ 
            row: i + 1, 
            error: `Course not found: ${courseCode}`, 
            studentCode, 
            courseCode 
          })
          continue
        }

        // Validate faculty and department if provided
        if (facultyId && student.facultyId !== facultyId) {
          failures.push({
            row: i + 1,
            error: `Student ${studentCode} is not in the selected faculty`,
            studentCode,
            courseCode,
          })
          continue
        }

        if (departmentId && student.departmentId !== departmentId) {
          failures.push({
            row: i + 1,
            error: `Student ${studentCode} is not in the selected department`,
            studentCode,
            courseCode,
          })
          continue
        }

        if (shift && student.shift !== shift) {
          failures.push({ 
            row: i + 1, 
            error: `Student ${studentCode} is not in shift ${shift}`, 
            studentCode, 
            courseCode 
          })
          continue
        }

        const academicYear = new Date().getFullYear()

        try {
          const existing = await prisma.result.findFirst({
            where: {
              studentCode,
              courseCode: course.courseCode, // Use the actual course code from database
              semester: semesterNum,
              academicYear,
            },
          })

          const grade = calculateGrade(total).letter

          if (existing && uploadMode === "upsert") {
            await prisma.result.update({
              where: { id: existing.id },
              data: {
                totalScore: total,
                finalGrade: grade,
                createdByAdminId: user.userId,
              },
            })
            updated.push({ studentCode, courseCode: course.courseCode })
          } else if (!existing) {
            await prisma.result.create({
              data: {
                studentCode,
                courseCode: course.courseCode, // Use the actual course code from database
                semester: semesterNum,
                academicYear,
                totalScore: total,
                finalGrade: grade,
                createdByAdminId: user.userId,
              },
            })
            created.push({ studentCode, courseCode: course.courseCode })
          } else if (existing && uploadMode === "insert") {
            failures.push({
              row: i + 1,
              error: `Result already exists for ${studentCode} in ${courseCode}`,
              studentCode,
              courseCode,
            })
            continue
          }

          // Create notification
          try {
            await prisma.notification.create({
              data: {
                recipientStudentCode: studentCode,
                type: "RESULT",
                title: `Result posted: ${course.courseCode}`,
                message: `Your result for ${course.courseCode} (Semester ${semesterNum}/${academicYear}) has been posted. Grade: ${grade}`,
                data: {
                  courseCode: course.courseCode,
                  semester: semesterNum,
                  academicYear,
                  grade,
                  totalScore: total,
                },
                createdByAdminId: user.userId,
              },
            })
          } catch (notifErr) {
            console.error("[v0] Notification error:", notifErr)
          }

          // Update student semester if all courses completed
          const resultCount = await prisma.result.count({
            where: { studentCode, semester: semesterNum, academicYear },
          })

          const required = semesterNum >= 1 && semesterNum <= 7 ? 5 : semesterNum >= 8 && semesterNum <= 9 ? 3 : 0
          if (required && resultCount >= required && student.currentSemester === semesterNum) {
            await prisma.student.update({
              where: { studentCode },
              data: { currentSemester: Math.min(semesterNum + 1, 9) },
            })
          }
        } catch (err) {
          console.error("[v0] Error processing row:", err)
          failures.push({ 
            row: i + 1, 
            error: "Failed to process row", 
            studentCode, 
            courseCode 
          })
        }
      }
    }

    const totalProcessed = created.length + updated.length + failures.length
    const summary = {
      total: totalProcessed,
      successes: created.length + updated.length,
      created: created.length,
      updated: updated.length,
      failures: failures.length,
      processed: processedRows,
    }

    console.log("[v0] Upload summary:", summary)

    return NextResponse.json({
      success: failures.length === 0,
      summary,
      created,
      updated,
      failures,
    })
  } catch (error: unknown) {
    console.error("[v0] Error uploading results:", error)
    const errorMessage = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: "Failed to process bulk upload", message: errorMessage }, { status: 500 })
  }
}