"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { FileText, RefreshCcw } from "lucide-react"
import { useAppDispatch, useAppSelector } from "@/redux/hooks"
import { setLoading as setResultsLoading, setResults } from "@/redux/slices/resultsSlice"
import { apiClient } from "@/lib/api/client"
import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { calculateGrade } from "@/lib/ultis"

interface ApiResult {
  id: string
  courseName: string
  courseCode: string
  examScore: number | string | null
  courseworkScore: number | string | null
  totalScore?: number | null
  finalGrade: string
  credits: number | string
}

interface SemesterGroup {
  academicYear: number
  semester: number
  courses: ApiResult[]
}

interface ResultsResponse {
  results: SemesterGroup[]
  cumulativeGPA?: number
  lastUpdated?: string | null
  hasPendingResults?: boolean
}

export default function StudentResultsPage() {
  const dispatch = useAppDispatch()
  const { user } = useAppSelector((state) => state.auth)
  const { results, loading } = useAppSelector((state) => state.results)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [serverCumulativeGPA, setServerCumulativeGPA] = useState<number | null>(null)
  const [hasPendingResults, setHasPendingResults] = useState(false)

  // Add safety check for user data during prerendering
  const isUserDataReady = !!user?.studentCode

  const autoRefreshRef = useRef(false)

  const fetchResults = useCallback(async () => {
    if (!user?.studentCode) {
      console.log("No student code available, skipping results fetch")
      return
    }

    dispatch(setResultsLoading(true))
    setError(null)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    try {
      const response = await apiClient.get<ResultsResponse>(
        `/api/students/${encodeURIComponent(user.studentCode)}/results`,
        { signal: controller.signal },
      )

      clearTimeout(timeoutId)

      console.log("[v0] Results API Response:", {
        success: response.success,
        resultsCount: response.data?.results?.length ?? 0,
        results: response.data?.results,
        cumulativeGPA: response.data?.cumulativeGPA,
      })

      if (response.success && response.data) {
        const groups = Array.isArray(response.data?.results) ? response.data.results : []
        console.log("[v0] Processing", groups.length, "semester groups")

        const flattened = groups.flatMap((group) =>
          (group.courses || []).map((c) => ({
            id: c.id,
            studentCode: (user?.studentCode as string) ?? "",
            courseCode: c.courseCode,
            courseName: c.courseName,
            credits: Number(c.credits ?? 0),
            semester: Number(group.semester ?? 0),
            academicYear: Number(group.academicYear ?? 0),
            examScore: Number(c.examScore ?? 0),
            courseworkScore: Number(c.courseworkScore ?? 0),
            totalScore:
              typeof c.totalScore === "number" ? c.totalScore : c.totalScore ? Number(c.totalScore) : undefined,
            finalGrade: c.finalGrade ?? "",
            // Use API-level lastUpdated as a safe createdAt to avoid Invalid Date
            createdAt: response.data?.lastUpdated ?? new Date().toISOString(),
          })),
        )
        dispatch(setResults(flattened))

        if (response.data) {
          if (typeof response.data.cumulativeGPA === "number") {
            setServerCumulativeGPA(response.data.cumulativeGPA)
          }
          setHasPendingResults(response.data.hasPendingResults ?? false)
        }

        if (response.data?.lastUpdated) {
          const d = new Date(response.data.lastUpdated)
          setLastUpdated(isNaN(d.getTime()) ? null : d.toISOString())
        }
      } else {
        const msg =
          typeof response.error === "string" ? response.error : response.error?.message || "Failed to load results"
        setError(msg)
        if (!autoRefreshRef.current) {
          toast.error(msg)
        }
      }
    } catch (err) {
      clearTimeout(timeoutId)
      console.error("Failed fetching student results", err)
      setError("Failed to load results")
      if (!autoRefreshRef.current) {
        toast.error("Failed to load results")
      }
    } finally {
      dispatch(setResultsLoading(false))
    }
  }, [user?.studentCode, dispatch])

  useEffect(() => {
    let mounted = true
    let interval: NodeJS.Timeout | null = null

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (interval) {
          clearInterval(interval)
          interval = null
        }
      } else {
        if (!interval && mounted) {
          autoRefreshRef.current = true
          fetchResults()
          interval = setInterval(() => {
            if (mounted && !document.hidden) {
              autoRefreshRef.current = true
              fetchResults()
            }
          }, 30000)
        }
      }
    }

    // Initial fetch
    if (!document.hidden) {
      fetchResults()
      interval = setInterval(() => {
        if (mounted && !document.hidden) {
          autoRefreshRef.current = true
          fetchResults()
        }
      }, 30000)
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      mounted = false
      if (interval) {
        clearInterval(interval)
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [fetchResults])

  const clamp = (v: number, min = 0, max = 5) => Math.min(max, Math.max(min, v))

  const getTotalFromRow = (row: Record<string, unknown>): number | null => {
    const maybeTotal = row.totalScore as number | undefined | null
    if (typeof maybeTotal === "number" && Number.isFinite(maybeTotal)) return maybeTotal
    const exam = Number((row.examScore as unknown as number) ?? Number.NaN)
    const cw = Number((row.courseworkScore as unknown as number) ?? Number.NaN)
    if (Number.isFinite(exam) && Number.isFinite(cw)) return exam + cw
    return null
  }

  const latestGroup = (() => {
    if (!results || results.length === 0) return null

    // Determine latest by academic year then semester (descending)
    const latest = results.reduce<{ year: number; sem: number } | null>((acc, r) => {
      const yr = Number(r.academicYear ?? 0)
      const sm = Number(r.semester ?? 0)
      if (!acc) return { year: yr, sem: sm }
      if (yr > acc.year || (yr === acc.year && sm > acc.sem)) return { year: yr, sem: sm }
      return acc
    }, null)

    if (!latest) return null
    const rows = results.filter(
      (r) => Number(r.semester ?? 0) === latest.sem && Number(r.academicYear ?? 0) === latest.year,
    )

    console.log("[v0] Latest Group Debug:", {
      semester: latest.sem,
      year: latest.year,
      totalCoursesInLatestSemester: rows.length,
      courseDetails: rows.map((r) => ({
        code: r.courseCode,
        name: r.courseName,
        total: getTotalFromRow(r as unknown as Record<string, unknown>),
      })),
    })

    return { sem: latest.sem, year: latest.year, rows }
  })()

  const onRefresh = async () => {
    if (!user?.studentCode) {
      console.log("No student code available, skipping refresh")
      return
    }
    autoRefreshRef.current = false
    dispatch(setResultsLoading(true))
    setError(null)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    try {
      const response = await apiClient.get<ResultsResponse>(
        `/api/students/${encodeURIComponent(user.studentCode)}/results`,
        { signal: controller.signal },
      )

      clearTimeout(timeoutId)

      if (response.success && response.data) {
        const groups = Array.isArray(response.data?.results) ? response.data.results : []
        const flattened = groups.flatMap((group) =>
          (group.courses || []).map((c) => ({
            id: c.id,
            studentCode: (user?.studentCode as string) ?? "",
            courseCode: c.courseCode,
            courseName: c.courseName,
            credits: Number(c.credits ?? 0),
            semester: Number(group.semester ?? 0),
            academicYear: Number(group.academicYear ?? 0),
            examScore: Number(c.examScore ?? 0),
            courseworkScore: Number(c.courseworkScore ?? 0),
            totalScore:
              typeof c.totalScore === "number" ? c.totalScore : c.totalScore ? Number(c.totalScore) : undefined,
            finalGrade: c.finalGrade ?? "",
            createdAt: response.data?.lastUpdated ?? new Date().toISOString(),
          })),
        )
        dispatch(setResults(flattened))

        if (response.data) {
          if (typeof response.data.cumulativeGPA === "number") {
            setServerCumulativeGPA(response.data.cumulativeGPA)
          }
          setHasPendingResults(response.data.hasPendingResults ?? false)
        }

        if (response.data?.lastUpdated) {
          const d = new Date(response.data.lastUpdated)
          setLastUpdated(isNaN(d.getTime()) ? null : d.toISOString())
        }
        toast.success("Results refreshed")
      } else {
        const msg =
          typeof response.error === "string" ? response.error : response.error?.message || "Failed to refresh results"
        setError(msg)
        toast.error(msg)
      }
    } catch (err) {
      clearTimeout(timeoutId)
      console.error(err)
      setError("Failed to refresh results")
      toast.error("Failed to refresh results")
    } finally {
      dispatch(setResultsLoading(false))
    }
  }

  if (loading || !isUserDataReady) {
    return (
      <ProtectedRoute allowedRoles={["STUDENT"]}>
        <StudentLayout>
          <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary/20 border-t-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                {!isUserDataReady ? "Loading user data..." : "Loading your results..."}
              </p>
            </div>
          </div>
        </StudentLayout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["STUDENT"]}>
      <StudentLayout>
        <div className="space-y-6 animate-fade-in">
          {hasPendingResults && (
            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 animate-fade-in">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg
                    className="h-5 w-5 text-yellow-400"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-yellow-700">
                    Results are being processed and will be available shortly. Please check back in a few minutes.
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="animate-fade-in">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl font-bold text-foreground">My Results</h1>
                <p className="text-muted-foreground">View your exam results and grades</p>
              </div>
              <div className="flex items-center space-x-3">
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Cumulative GPA</p>
                  <p className="text-lg font-semibold">
                    {typeof serverCumulativeGPA === "number" ? clamp(serverCumulativeGPA).toFixed(2) : "0.00"} / 5.00
                  </p>
                  {lastUpdated && (
                    <p className="text-xs text-muted-foreground">
                      Last updated: {new Date(lastUpdated).toLocaleString()}
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="sm" onClick={onRefresh}>
                  <RefreshCcw className="mr-2 h-4 w-4" /> Refresh
                </Button>
              </div>
            </div>
          </div>

          {results.length === 0 ? (
            <Card className="animate-fade-in">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="text-lg font-medium text-foreground">No results available</p>
                <p className="text-sm text-muted-foreground">Your results will appear here once published</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {latestGroup && (
                <Card className="animate-fade-in">
                  <CardHeader>
                    <CardTitle>Latest Results</CardTitle>
                    <CardDescription>
                      Semester {latestGroup.sem}
                      {lastUpdated && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          (Last uploaded: {new Date(lastUpdated).toLocaleString()})
                        </span>
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {error && (
                      <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                        {error}
                      </div>
                    )}
                    <div className="rounded-lg border border-border text-sm">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium text-foreground">Course Code</th>
                            <th className="px-3 py-2 text-left font-medium text-foreground">Course Name</th>
                            <th className="px-3 py-2 text-left font-medium text-foreground">Total</th>
                            <th className="px-3 py-2 text-left font-medium text-foreground">Grade</th>
                            <th className="px-3 py-2 text-left font-medium text-foreground">GPA</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {latestGroup.rows.length > 0 ? (
                            latestGroup.rows.map((result) => (
                              <tr key={result.id} className="hover:bg-muted/30">
                                <td className="px-3 py-2 font-mono text-foreground">{result.courseCode}</td>
                                <td className="px-3 py-2 text-foreground">{result.courseName}</td>
                                <td className="px-3 py-2 text-foreground">
                                  {(() => {
                                    const total = getTotalFromRow(result as unknown as Record<string, unknown>)
                                    return typeof total === "number" && Number.isFinite(total) ? total.toFixed(2) : "-"
                                  })()}
                                </td>
                                <td className="px-3 py-2">
                                  <Badge variant="default">{result.finalGrade}</Badge>
                                </td>
                                <td className="px-3 py-2 text-foreground">
                                  {(() => {
                                    const total = getTotalFromRow(result as unknown as Record<string, unknown>)
                                    return typeof total === "number" && Number.isFinite(total)
                                      ? calculateGrade(total).gpa.toFixed(2)
                                      : "-"
                                  })()}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                                No courses found for this semester
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </StudentLayout>
    </ProtectedRoute>
  )
}

// Add custom CSS for animations
const styles = `
  @keyframes fade-in {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .animate-fade-in {
    animation: fade-in 0.5s ease-out;
  }
`

// Inject styles into the head
if (typeof document !== "undefined") {
  const styleElement = document.createElement("style")
  styleElement.innerHTML = styles
  document.head.appendChild(styleElement)
}
