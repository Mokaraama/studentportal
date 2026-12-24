"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, Download, ArrowLeft, BookOpen, Award, Clock } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"
import { useAppSelector } from "@/redux/hooks"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"

interface AcademicRecord {
  id: string
  semester: number
  year: number
  gpa: number
  credits: number
  status: string
  remarks?: string
  createdAt: string
}

interface ResultItem {
  id: string
  courseCode: string
  courseName: string
  credits?: number | null
  semester: number
  academicYear: number
  examScore: number
  courseworkScore: number
  finalGrade: string
  createdAt: string
  totalScore?: number
}

interface AcademicRecordsResponse {
  success: boolean
  data?: AcademicRecord[]
  error?: string | { message?: string }
}

interface SemesterGroup {
  academicYear: number
  semester: number
  courses: ResultItem[]
}

interface ResultsPayload {
  results: SemesterGroup[]
  cumulativeGPA?: number
  lastUpdated?: string | null
}

export default function AcademicRecordsPage() {
  const [records, setRecords] = useState<AcademicRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [semesterGroups, setSemesterGroups] = useState<SemesterGroup[]>([])
  const [cumulativeGPA, setCumulativeGPA] = useState<number>(0)
  const [totalCourses, setTotalCourses] = useState<number>(0)
  const [totalCredits, setTotalCredits] = useState<number>(0)
  const { user } = useAppSelector((state) => state.auth)
  const [selectedSemesterNum, setSelectedSemesterNum] = useState<string>("all")

  // Add safety check for user data during prerendering
  const isUserDataReady = user?.studentCode && user?.id

  const fetchRecords = useCallback(async () => {
    setLoading(true)
    
    try {
      const response = await apiClient.get<AcademicRecordsResponse>("/api/student/academic-records")

      if (response.success && Array.isArray(response.data)) {
        setRecords(response.data)
      } else {
        setRecords([])
        const errorMsg = response.error?.message || "Failed to load academic records"
        console.error('Academic records API error:', response.error)
        toast.error(errorMsg)
      }
    } catch (err) {
      console.error('Failed to load academic records', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to load academic records'
      
      // Show user-friendly error message for timeouts
      if (errorMessage.includes('timeout') || errorMessage.includes('timed out')) {
        toast.error("Request timed out. Please refresh the page and try again.")
      } else {
        toast.error(errorMessage)
      }
      setRecords([])
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchResults = useCallback(async () => {
    try {
      if (!user?.studentCode) {
        console.log('No student code available, skipping results fetch')
        return
      }
      
      const response = await apiClient.get<ResultsPayload>(`/api/students/${encodeURIComponent(user.studentCode)}/results`)
      
      if (response.success && response.data) {
        const groups = Array.isArray(response.data.results) ? response.data.results : []
        setSemesterGroups(groups.sort((a, b) => {
          if (a.academicYear !== b.academicYear) return b.academicYear - a.academicYear
          return b.semester - a.semester
        }))
        
        // Calculate total courses and credits from groups
        let totalCoursesCount = 0
        const totalCreditsEarned = groups.reduce((sum, group) => {
          totalCoursesCount += group.courses.length
          return sum + group.courses.reduce((groupSum, course) => {
            return groupSum + (Number(course.credits) || 0)
          }, 0)
        }, 0)
        
        setTotalCourses(totalCoursesCount)
        setTotalCredits(totalCreditsEarned)
        
        if (typeof response.data.cumulativeGPA === 'number') {
          setCumulativeGPA(parseFloat(response.data.cumulativeGPA.toFixed(2)))
        }
      } else {
        console.error('Results API error:', response.error)
        toast.error("Failed to load semester results")
        setSemesterGroups([])
      }
    } catch (err) {
      console.error('Failed to load results', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to load semester results'
      
      // Show user-friendly error message for timeouts
      if (errorMessage.includes('timeout') || errorMessage.includes('timed out')) {
        toast.error("Request timed out. Please refresh the page and try again.")
      } else {
        toast.error(errorMessage)
      }
      setSemesterGroups([])
    }
  }, [user?.studentCode])

  useEffect(() => {
    let mounted = true
    let timer1: NodeJS.Timeout
    let timer2: NodeJS.Timeout

    // Only fetch data if user is authenticated and has student code
    if (mounted && isUserDataReady) {
      timer1 = setTimeout(() => {
        fetchRecords()
      }, 100)
      
      timer2 = setTimeout(() => {
        fetchResults()
      }, 500)
    }
    
    return () => {
      mounted = false
      clearTimeout(timer1)
      clearTimeout(timer2)
    }
  }, [fetchRecords, fetchResults, isUserDataReady])

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      COMPLETED: 'default',
      IN_PROGRESS: 'secondary',
      FAILED: 'destructive',
    }
    return <Badge variant={variants[status] || 'default'}>{status}</Badge>
  }

  const getGPAColor = (gpa: number) => {
    if (gpa >= 3.5) return "text-green-600"
    if (gpa >= 3.0) return "text-blue-600"
    if (gpa >= 2.5) return "text-yellow-600"
    return "text-red-600"
  }

  const getGradeColor = (grade: string) => {
    if (grade === 'A' || grade === 'A+') return "bg-green-100 text-green-800 border-green-200"
    if (grade === 'B' || grade === 'B+') return "bg-blue-100 text-blue-800 border-blue-200"
    if (grade === 'C' || grade === 'C+') return "bg-yellow-100 text-yellow-800 border-yellow-200"
    if (grade === 'D' || grade === 'D+') return "bg-orange-100 text-orange-800 border-orange-200"
    return "bg-red-100 text-red-800 border-red-200"
  }

  const getGradePoints = useCallback((grade: string): number => {
    const map: Record<string, number> = {
      "A+": 5.0,
      "A": 4.7,
      "B+": 4.3,
      "B": 4.0,
      "C+": 3.7,
      "C": 3.4,
      "D+": 3.2,
      "D": 3.0,
      "F": 0.0,
    }
    return map[grade] ?? 0.0
  }, [])

  const computeGroupGPA = useCallback((courses: ResultItem[]) => {
    if (courses.length === 0) return 0
    
    let totalCredits = 0
    let weighted = 0
    
    // Process in chunks to avoid blocking
    const chunkSize = 50
    for (let i = 0; i < courses.length; i += chunkSize) {
      const chunk = courses.slice(i, i + chunkSize)
      for (const c of chunk) {
        const credits = Number(c.credits ?? 0)
        if (credits > 0) {
          const gp = getGradePoints(c.finalGrade)
          totalCredits += credits
          weighted += gp * credits
        }
      }
    }
    
    return totalCredits > 0 ? Number((weighted / totalCredits).toFixed(2)) : 0
  }, [getGradePoints])

  const getExportRows = useCallback((): SemesterGroup[] => {
    let groups = semesterGroups
    
    if (selectedSemesterNum !== "all") {
      const sem = Number(selectedSemesterNum);
      groups = groups.filter((g) => g.semester === sem);
    }

    return groups;
  }, [selectedSemesterNum, semesterGroups]);

  const exportCSV = useCallback(() => {
    try {
      const groups = getExportRows();
      
      if (groups.length === 0) {
        toast.error("No data available to export");
        return;
      }

      const csvContent: string[] = [];
      
      // Add header
      csvContent.push("ACADEMIC TRANSCRIPT");
      csvContent.push(`Generated on: ${new Date().toLocaleDateString()}`);
      csvContent.push(`Student: ${user?.name || 'N/A'} (${user?.studentCode || 'N/A'})`);
      csvContent.push(`Cumulative GPA: ${cumulativeGPA.toFixed(2)}`);
      csvContent.push("");

      // Process each semester group
      groups.forEach((group, groupIndex) => {
        const semesterGPA = computeGroupGPA(group.courses);
        
        // Semester header
        csvContent.push(`SEMESTER ${group.semester} - ACADEMIC YEAR ${group.academicYear}`);
        csvContent.push(`Semester GPA: ${semesterGPA.toFixed(2)}`);
        csvContent.push("");

        // Course Results Table
        csvContent.push("COURSE RESULTS");
        csvContent.push("Course Code,Course Name,Total Score,Final Grade");
        
        group.courses.forEach(course => {
          const totalScore = course.totalScore || (Number(course.examScore) + Number(course.courseworkScore));
          const row = [
            course.courseCode,
            `"${course.courseName.replace(/"/g, '""')}"`, // Escape quotes in course names
            totalScore,
            course.finalGrade
          ].join(",");
          csvContent.push(row);
        });
        
        csvContent.push("");

        // Course Reference Table
        csvContent.push("COURSE REFERENCE");
        csvContent.push("Course Code,Course Name");
        
        group.courses.forEach(course => {
          const row = [
            course.courseCode,
            `"${course.courseName.replace(/"/g, '""')}"` // Escape quotes in course names
          ].join(",");
          csvContent.push(row);
        });

        // Add separation between semesters (except for the last one)
        if (groupIndex < groups.length - 1) {
          csvContent.push("");
          csvContent.push("".padEnd(50, "-"));
          csvContent.push("");
        }
      });

      // Summary section
      csvContent.push("");
      csvContent.push("".padEnd(50, "="));
      csvContent.push("SUMMARY");
      csvContent.push(`Total Semesters: ${groups.length}`);
      csvContent.push(`Total Courses: ${totalCourses}`);
      csvContent.push(`Total Credits: ${totalCredits}`);
      csvContent.push(`Cumulative GPA: ${cumulativeGPA.toFixed(2)}`);

      const csvString = csvContent.join("\n");
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      
      const fileSuffix = "all-semesters";
      link.setAttribute('download', `academic-transcript-${fileSuffix}-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast.success("Academic transcript exported successfully");
    } catch (error) {
      console.error('Export failed:', error);
      toast.error("Failed to export academic transcript");
    }
  }, [getExportRows, user, cumulativeGPA, totalCourses, totalCredits, computeGroupGPA]);

  const exportPDF = () => {
    try {
      const groups = getExportRows();
      
      if (groups.length === 0) {
        toast.error("No data available to export");
        return;
      }

      const doc = window.open("", "_blank")
      if (!doc) {
        toast.error("Please allow popups to generate PDF");
        return;
      }

      const style = `
        <style>
          body { 
            font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; 
            padding: 24px; 
            color: #111; 
            line-height: 1.4;
          }
          h1 { margin: 0 0 4px; font-size: 20px; }
          .header { margin-bottom: 20px; padding-bottom: 15px; border-bottom: 2px solid #333; }
          .student-info { margin: 10px 0; font-size: 14px; color: #555; }
          p { margin: 0 0 16px; color: #555; }
          h2 { font-size: 16px; margin: 24px 0 8px; color: #333; }
          h3 { font-size: 14px; margin: 20px 0 6px; color: #444; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
          th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
          thead { background: #f6f6f6; }
          .semester-section { 
            margin: 30px 0; 
            padding: 15px; 
            border: 1px solid #e0e0e0; 
            border-radius: 8px;
            page-break-inside: avoid;
          }
          .semester-header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 12px 15px;
            margin: -15px -15px 15px -15px;
            border-radius: 6px 6px 0 0;
          }
          .summary-section {
            margin-top: 30px;
            padding: 15px;
            background: #f8f9fa;
            border-radius: 8px;
            border: 1px solid #dee2e6;
          }
          .muted { color: #666; font-size: 12px; }
          .text-center { text-align: center; }
          .badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: 600;
          }
          .grade-A { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
          .grade-B { background: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; }
          .grade-C { background: #fef9c3; color: #854d0e; border: 1px solid #fef08a; }
          .grade-D { background: #ffedd5; color: #9a3412; border: 1px solid #fed7aa; }
          .grade-F { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
          @media print {
            .semester-section { page-break-inside: avoid; }
            body { padding: 15px; }
          }
        </style>
      `;

      const header = `
        <div class="header">
          <h1>Academic Transcript</h1>
          <div class="student-info">
            <strong>Student:</strong> ${user?.name || 'N/A'} | 
            <strong>Student Code:</strong> ${user?.studentCode || 'N/A'} | 
            <strong>Generated:</strong> ${new Date().toLocaleString()}
          </div>
        </div>
      `;

      const semesterSections = groups.map((group) => {
        const semesterGPA = computeGroupGPA(group.courses);
        
        const courseResults = group.courses.map(course => {
          const totalScore = course.totalScore || (Number(course.examScore) + Number(course.courseworkScore));
          const gradeClass = `grade-${course.finalGrade.charAt(0)}`;
          return `
            <tr>
              <td>${course.courseCode}</td>
              <td>${course.courseName}</td>
              <td class="text-center">${totalScore}</td>
              <td class="text-center"><span class="badge ${gradeClass}">${course.finalGrade}</span></td>
            </tr>
          `;
        }).join('');

        const courseReference = group.courses.map(course => `
          <tr>
            <td>${course.courseCode}</td>
            <td>${course.courseName}</td>
          </tr>
        `).join('');

        return `
          <div class="semester-section">
            <div class="semester-header">
              <h2>Semester ${group.semester} • Academic Year ${group.academicYear}</h2>
              <div style="font-size: 13px; opacity: 0.9;">Semester GPA: <strong>${semesterGPA.toFixed(2)}</strong></div>
            </div>
            
            <h3>Course Results</h3>
            <table>
              <thead>
                <tr>
                  <th>Course Code</th>
                  <th>Course Name</th>
                  <th width="100">Total Score</th>
                  <th width="100">Final Grade</th>
                </tr>
              </thead>
              <tbody>
                ${courseResults}
              </tbody>
            </table>

            <h3>Course Reference</h3>
            <table>
              <thead>
                <tr>
                  <th>Course Code</th>
                  <th>Course Name</th>
                </tr>
              </thead>
              <tbody>
                ${courseReference}
              </tbody>
            </table>
          </div>
        `;
      }).join('');

      const summarySection = `
        <div class="summary-section">
          <h2>Academic Summary</h2>
          <table style="background: white;">
            <tr>
              <td><strong>Total Semesters:</strong></td>
              <td>${groups.length}</td>
              <td><strong>Total Courses:</strong></td>
              <td>${totalCourses}</td>
            </tr>
            <tr>
              <td><strong>Total Credits:</strong></td>
              <td>${totalCredits}</td>
              <td><strong>Cumulative GPA:</strong></td>
              <td>${cumulativeGPA.toFixed(2)} / 5.00</td>
            </tr>
          </table>
        </div>
      `;

      const content = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8"/>
            <title>Academic Transcript - ${user?.name || 'Student'}</title>
            ${style}
          </head>
          <body>
            ${header}
            ${semesterSections}
            ${summarySection}
          </body>
        </html>
      `;

      doc.document.write(content);
      doc.document.close();
      doc.focus();
      
      // Give the content time to render before printing
      setTimeout(() => {
        doc.print();
      }, 500);
      
    } catch (error) {
      console.error('PDF export failed:', error);
      toast.error("Failed to generate PDF");
    }
  }

  // Show loading state if user data is not ready or if we're loading records
  if (loading || !isUserDataReady) {
    return (
      <ProtectedRoute allowedRoles={["STUDENT"]}>
        <StudentLayout>
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                {!isUserDataReady ? "Loading user data..." : "Loading academic records..."}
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
        <div className="space-y-6 pb-8">
          {/* Sticky Header */}
          <div className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b pb-6 pt-4">
            {/* Responsive header - stack on mobile */}
            <div className="flex flex-col gap-4 lg:gap-0 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
                <Button 
                  variant="outline" 
                  onClick={() => window.history.back()}
                  className="flex items-center gap-2 shadow-sm hover:shadow-md transition-all w-fit"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Go Back
                </Button>
                <div>
                  <h1 className="text-2xl lg:text-3xl font-bold text-balance bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                    Academic Records
                  </h1>
                  <p className="text-xs lg:text-sm text-muted-foreground mt-1 lg:mt-2">Your complete academic history and performance</p>
                </div>
              </div>
              
              {/* Responsive button group */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:gap-3">
                <Select value={selectedSemesterNum} onValueChange={(v) => setSelectedSemesterNum(v)}>
                  <SelectTrigger className="w-full sm:w-40 lg:w-40 bg-white/80 backdrop-blur border-primary/20">
                    <SelectValue placeholder="Semester" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Semesters</SelectItem>
                    {[1,2,3,4,5,6,7,8,9].map((s) => (
                      <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                <Button variant="outline" onClick={exportCSV} className="flex items-center justify-center gap-2 shadow-sm hover:shadow-md transition-all w-full sm:w-auto">
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Export CSV</span>
                  <span className="sm:hidden">CSV</span>
                </Button>
                
                <Button variant="outline" onClick={exportPDF} className="flex items-center justify-center gap-2 shadow-sm hover:shadow-md transition-all w-full sm:w-auto">
                  <FileText className="h-4 w-4" />
                  <span className="hidden sm:inline">Export PDF</span>
                  <span className="sm:hidden">PDF</span>
                </Button>
              </div>
            </div>

            {/* Responsive summary cards - 2 cols on mobile, 3+ on desktop */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-6 mt-6">
              <div className="rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 p-3 lg:p-4 flex items-center gap-3 lg:gap-4 text-white shadow-lg">
                <Award className="h-6 lg:h-8 w-6 lg:w-8 flex-shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs opacity-90">Cumulative GPA</span>
                  <div className="text-xl lg:text-2xl font-bold">{typeof cumulativeGPA === 'number' ? cumulativeGPA.toFixed(2) : '0.00'} / 5.00</div>
                </div>
              </div>
              
              <div className="rounded-xl bg-gradient-to-r from-green-500 to-green-600 p-3 lg:p-4 flex items-center gap-3 lg:gap-4 text-white shadow-lg">
                <BookOpen className="h-6 lg:h-8 w-6 lg:w-8 flex-shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs opacity-90">Total Courses</span>
                  <div className="text-xl lg:text-2xl font-bold">{totalCourses}</div>
                </div>
              </div>
              
              <div className="rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 p-3 lg:p-4 flex items-center gap-3 lg:gap-4 text-white shadow-lg sm:col-span-2 lg:col-span-1">
                <Clock className="h-6 lg:h-8 w-6 lg:w-8 flex-shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs opacity-90">Credits Earned</span>
                  <div className="text-xl lg:text-2xl font-bold">{totalCredits}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="pt-4">
            {records.length === 0 && semesterGroups.length === 0 ? (
              <Card className="border-2 border-dashed border-muted-foreground/20">
                <CardContent className="flex flex-col items-center justify-center py-12 lg:py-16">
                  <FileText className="h-12 lg:h-16 w-12 lg:w-16 text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground text-base lg:text-lg">No academic records available</p>
                  <p className="text-muted-foreground/70 text-xs lg:text-sm mt-2">Your academic records will appear here once available</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6 lg:space-y-8">
                {((() => {
                  let groups = semesterGroups
                  if (selectedSemesterNum !== "all") {
                    const sem = Number(selectedSemesterNum)
                    groups = groups.filter((g) => g.semester === sem)
                  }
                  return groups
                })()).map((group) => {
                  const key = `${group.academicYear}-${group.semester}`
                  const matchingRecord = records.find((r) => r.year === group.academicYear && r.semester === group.semester)
                  const gpa = matchingRecord?.gpa
                  const computedGPA = computeGroupGPA(group.courses)
                  const displayGPA = gpa && gpa > 0 ? gpa : computedGPA
                  const credits = matchingRecord?.credits
                  const status = matchingRecord?.status
                  const remarks = matchingRecord?.remarks
                  
                  return (
                    <Card key={key} className="hover:shadow-xl transition-all duration-300 border-2 border-primary/10 overflow-hidden">
                      {/* Semester Header */}
                      <div className="bg-gradient-to-r from-primary/10 to-purple-100 dark:from-primary/20 dark:to-purple-900/20 px-4 lg:px-6 py-3 lg:py-4 border-b">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                          <div className="flex items-center gap-3 lg:gap-4">
                            <div className="bg-primary text-primary-foreground rounded-lg p-2">
                              <BookOpen className="h-4 lg:h-5 w-4 lg:w-5" />
                            </div>
                            <div>
                              <h2 className="text-lg lg:text-xl font-bold text-foreground">Semester {group.semester}</h2>
                              <p className="text-xs lg:text-sm text-muted-foreground">Academic Year {group.academicYear}</p>
                            </div>
                          </div>
                          {status && (
                            <div className="text-left sm:text-right">
                              {getStatusBadge(status)}
                              {matchingRecord && (
                                <p className="text-xs text-muted-foreground mt-1">
                                  Updated: {new Date(matchingRecord.createdAt).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <CardContent className="p-4 lg:p-6 space-y-4 lg:space-y-6">
                        {/* Performance metrics - 2 cols on mobile, 4 on desktop */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-4">
                          <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/20 rounded-xl p-3 lg:p-4 text-center border border-blue-200 dark:border-blue-800">
                            <div className="text-xs lg:text-sm text-blue-600 dark:text-blue-400 font-medium mb-1">Semester GPA</div>
                            <div className={`text-xl lg:text-2xl font-bold ${getGPAColor(displayGPA)}`}>{displayGPA.toFixed(2)}</div>
                          </div>
                          
                          <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/30 dark:to-green-900/20 rounded-xl p-3 lg:p-4 text-center border border-green-200 dark:border-green-800">
                            <div className="text-xs lg:text-sm text-green-600 dark:text-green-400 font-medium mb-1">Credits</div>
                            <div className="text-xl lg:text-2xl font-bold text-foreground">
                              {credits ?? group.courses.reduce((sum, c) => sum + (Number(c.credits) || 0), 0)}
                            </div>
                          </div>
                          
                          <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/30 dark:to-purple-900/20 rounded-xl p-3 lg:p-4 text-center border border-purple-200 dark:border-purple-800">
                            <div className="text-xs lg:text-sm text-purple-600 dark:text-purple-400 font-medium mb-1">Courses</div>
                            <div className="text-xl lg:text-2xl font-bold text-foreground">{group.courses.length}</div>
                          </div>
                          
                          <div className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/30 dark:to-orange-900/20 rounded-xl p-3 lg:p-4 text-center border border-orange-200 dark:border-orange-800">
                            <div className="text-xs lg:text-sm text-orange-600 dark:text-orange-400 font-medium mb-1">Status</div>
                            <div className="text-base lg:text-lg font-semibold text-foreground">{status ?? "COMPLETED"}</div>
                          </div>
                        </div>

                        {/* Remarks */}
                        {remarks && (
                          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3 lg:p-4">
                            <p className="text-xs lg:text-sm font-medium text-blue-900 dark:text-blue-300 mb-1">Academic Remarks</p>
                            <p className="text-xs lg:text-sm text-blue-700 dark:text-blue-400 text-pretty">{remarks}</p>
                          </div>
                        )}

                        {/* Results Table */}
                        <div className="space-y-4 lg:space-y-6">
                          {/* Main Results Table */}
                          <div className="rounded-xl border border-border overflow-hidden shadow-sm">
                            <div className="bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 px-3 lg:px-4 py-2 lg:py-3 border-b">
                              <h3 className="font-semibold text-sm lg:text-base text-foreground flex items-center gap-2">
                                <Award className="h-4 w-4 text-primary" />
                                Course Results
                              </h3>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs lg:text-sm">
                                <thead className="bg-muted/50">
                                  <tr>
                                    <th className="px-2 lg:px-4 py-2 lg:py-3 text-left font-semibold text-foreground border-r">Code</th>
                                    <th className="px-2 lg:px-4 py-2 lg:py-3 text-left font-semibold text-foreground border-r hidden sm:table-cell">Course Name</th>
                                    <th className="px-2 lg:px-4 py-2 lg:py-3 text-left font-semibold text-foreground border-r">Score</th>
                                    <th className="px-2 lg:px-4 py-2 lg:py-3 text-left font-semibold text-foreground">Grade</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                  {group.courses.map((c) => (
                                    <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                                      <td className="px-2 lg:px-4 py-2 lg:py-3 font-mono font-semibold text-foreground border-r text-xs lg:text-sm">
                                        {c.courseCode}
                                      </td>
                                      <td className="px-2 lg:px-4 py-2 lg:py-3 text-foreground border-r hidden sm:table-cell text-xs lg:text-sm">
                                        {c.courseName}
                                      </td>
                                      <td className="px-2 lg:px-4 py-2 lg:py-3 font-semibold text-foreground border-r text-xs lg:text-sm">
                                        <div className="flex flex-col lg:flex-row lg:items-center gap-0.5 lg:gap-2">
                                          <span>{c.totalScore || (Number(c.examScore) + Number(c.courseworkScore))}</span>
                                          <span className="text-xs text-muted-foreground hidden lg:inline">
                                            ({c.courseworkScore} + {c.examScore})
                                          </span>
                                        </div>
                                      </td>
                                      <td className="px-2 lg:px-4 py-2 lg:py-3 text-xs lg:text-sm">
                                        <Badge 
                                          className={`${getGradeColor(c.finalGrade)} border font-semibold text-xs lg:text-sm`}
                                        >
                                          {c.finalGrade}
                                        </Badge>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Compact Course Mapping Table */}
                          <div className="rounded-xl border border-border overflow-hidden shadow-sm">
                            <div className="bg-gradient-to-r from-emerald-50 to-emerald-100 dark:from-emerald-950/30 dark:to-emerald-900/20 px-3 lg:px-4 py-2 lg:py-3 border-b">
                              <h3 className="font-medium text-xs lg:text-sm text-foreground flex items-center gap-2">
                                <BookOpen className="h-3 w-3 text-emerald-600" />
                                Course Reference
                              </h3>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs">
                                <thead className="bg-emerald-50 dark:bg-emerald-950/20">
                                  <tr>
                                    <th className="px-2 lg:px-3 py-2 text-left font-medium text-emerald-900 dark:text-emerald-300 border-r">Code</th>
                                    <th className="px-2 lg:px-3 py-2 text-left font-medium text-emerald-900 dark:text-emerald-300">Course Name</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-100 dark:divide-emerald-800/30">
                                  {group.courses.map((c, index) => (
                                    <tr 
                                      key={c.id} 
                                      className={`
                                        hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors
                                        ${index % 2 === 0 ? 'bg-white dark:bg-background' : 'bg-emerald-25/50 dark:bg-emerald-950/10'}
                                      `}
                                    >
                                      <td className="px-2 lg:px-3 py-2 font-mono font-semibold text-emerald-900 dark:text-emerald-300 border-r text-xs">
                                        {c.courseCode}
                                      </td>
                                      <td className="px-2 lg:px-3 py-2 text-emerald-800 dark:text-emerald-400 text-xs">
                                        {c.courseName}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </StudentLayout>
    </ProtectedRoute>
  );
}
