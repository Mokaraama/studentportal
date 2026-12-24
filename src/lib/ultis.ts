import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Grade utilities
export function calculateGrade(totalScore: number): { letter: string; gpa: number } {
  const s = Number(totalScore ?? 0)
  if (!Number.isFinite(s)) return { letter: "F", gpa: 0.0 }

  if (s >= 90) return { letter: "A+", gpa: 5.0 }
  if (s >= 80) return { letter: "A", gpa: 4.7 }
  if (s >= 75) return { letter: "B+", gpa: 4.3 }
  if (s >= 70) return { letter: "B", gpa: 4.0 }
  if (s >= 65) return { letter: "C+", gpa: 3.7 }
  if (s >= 60) return { letter: "C", gpa: 3.4 }
  if (s >= 55) return { letter: "D+", gpa: 3.2 }
  if (s >= 50) return { letter: "D", gpa: 3.0 }

  return { letter: "F", gpa: 0.0 }
}

export function gradeFromGpaOrTotal(gpaNum: number | string, totalScore?: number | null): string {
  const g = typeof gpaNum === 'string' ? Number(gpaNum) : gpaNum
  const t = typeof totalScore === 'number' ? totalScore : Number(totalScore ?? Number.NaN)
  const byTotal = Number.isFinite(t) ? t : null

  if (g >= 4.9 || (byTotal !== null && byTotal >= 90)) return "A+"
  if (g >= 4.6 || (byTotal !== null && byTotal >= 80)) return "A"
  if (g >= 4.2 || (byTotal !== null && byTotal >= 75)) return "B+"
  if (g >= 3.9 || (byTotal !== null && byTotal >= 70)) return "B"
  if (g >= 3.6 || (byTotal !== null && byTotal >= 65)) return "C+"
  if (g >= 3.3 || (byTotal !== null && byTotal >= 60)) return "C"
  if (g >= 3.1 || (byTotal !== null && byTotal >= 55)) return "D+"
  if (g >= 2.9 || (byTotal !== null && byTotal >= 50)) return "D"
  return "F"
}

/**
 * Calculate cumulative GPA from results
 * This is the standard GPA calculation used across all pages
 * 
 * @param results Array of results with totalScore and course credits
 * @returns Cumulative GPA rounded to 2 decimal places
 */
export function calculateCumulativeGPA(results: Array<{ totalScore: number | null; course?: { credits: number } | null }>): number {
  let totalCredits = 0
  let weightedSum = 0

  for (const r of results) {
    // Skip results with null totalScore
    if (r.totalScore === null) {
      continue
    }

    const credits = r.course?.credits ?? 0
    const gradePoint = calculateGrade(r.totalScore).gpa

    if (credits > 0) {
      totalCredits += credits
      weightedSum += gradePoint * credits
    }
  }

  const rawGPA = totalCredits > 0 ? weightedSum / totalCredits : 0
  return Number(rawGPA.toFixed(2)) // Format to 2 decimal places
}