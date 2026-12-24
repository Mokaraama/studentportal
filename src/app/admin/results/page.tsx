"use client"

import { useState } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Trash2, Plus } from "lucide-react"
import { toast } from "sonner"

interface CourseScore {
  courseCode: string
  score: string
}

const AVAILABLE_COURSES = [
  { code: "CS101", name: "Introduction to Programming" },
  { code: "CS102", name: "Data Structures" },
  { code: "CS103", name: "Web Development" },
  { code: "CS104", name: "Database Management" },
  { code: "CS105", name: "Software Engineering" },
]

export default function AdminResultsPage() {
  const [studentName, setStudentName] = useState("")
  const [studentCode, setStudentCode] = useState("")
  const [semester, setSemester] = useState("")
  const [loading, setLoading] = useState(false)
  const [shift, setShift] = useState("")
  const [courseScores, setCourseScores] = useState<CourseScore[]>([
    { courseCode: "", score: "" },
    { courseCode: "", score: "" },
    { courseCode: "", score: "" },
  ])
  
  const handleSemesterChange = (value: string) => {
    setSemester(value)
    const semesterNum = parseInt(value.replace('sem', ''))
    
    // Adjust course inputs based on semester
    if (semesterNum >= 8 && semesterNum <= 9) {
      // Semesters 8-9: max 3 courses
      if (courseScores.length > 3) {
        setCourseScores(courseScores.slice(0, 3))
      } else if (courseScores.length < 3) {
        const newScores = [...courseScores]
        while (newScores.length < 3) {
          newScores.push({ courseCode: "", score: "" })
        }
        setCourseScores(newScores)
      }
    } else {
      // Semesters 1-7: min 3, max 5 courses
      if (courseScores.length < 3) {
        const newScores = [...courseScores]
        while (newScores.length < 3) {
          newScores.push({ courseCode: "", score: "" })
        }
        setCourseScores(newScores)
      }
    }
  }

  const handleAddCourse = () => {
    if (courseScores.length < 5) {
      setCourseScores([...courseScores, { courseCode: "", score: "" }])
    }
  }

  const handleRemoveCourse = (index: number) => {
    if (courseScores.length > 3) {
      setCourseScores(courseScores.filter((_, i) => i !== index))
    }
  }

  const handleCourseCodeChange = (index: number, code: string) => {
    const updated = [...courseScores]               
    updated[index].courseCode = code
    setCourseScores(updated)
  }

  const handleScoreChange = (index: number, score: string) => {
    const updated = [...courseScores]
    updated[index].score = score
    setCourseScores(updated)
  }

  const handleSubmit = async () => {
    setLoading(true)
    const filledCourses = courseScores.filter((c) => c.courseCode && c.score)
    const semesterNum = parseInt(semester.replace('sem', ''))
    const minCourses = 3
    const maxCourses = (semesterNum >= 8 && semesterNum <= 9) ? 3 : 5
    
    if (filledCourses.length < minCourses) {
      toast.error(`Please fill at least ${minCourses} courses with scores`)
      setLoading(false)
      return
    }
    
    if (filledCourses.length > maxCourses) {
      toast.error(`Maximum ${maxCourses} courses allowed for semester ${semesterNum}`)
      setLoading(false)
      return
    }

    try {
      const results = filledCourses.map(course => ({
        studentCode: studentCode.trim(),
        courseCode: course.courseCode,
        score: parseInt(course.score),
        semester: semesterNum,
        academicYear: new Date().getFullYear().toString(),
        facultyCode: 'CS', // This should be dynamic based on student
        shift: shift
      }))

      const response = await fetch('/api/admin/results/manual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ results, uploadMode: 'insert' })
      })

      const data = await response.json()
      
      if (data.success) {
        toast.success(`Results submitted successfully! ${data.message || ""}`)
        // Clear form
        setStudentName("")
        setStudentCode("")
        setSemester("")
        setShift("")
        setCourseScores([
          { courseCode: "", score: "" },
          { courseCode: "", score: "" },
          { courseCode: "", score: "" },
        ])
      } else {
        toast.error(`${data?.error?.message || data.message || "Failed to submit results"}`)
      }
    } catch (error) {
      console.error('Error submitting results:', error)
      toast.error('Error submitting results. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // const getCourseName = (code: string) => {
  //   return AVAILABLE_COURSES.find((c) => c.code === code)?.name || ""
  // }

  // const usedCourses = courseScores.map((c) => c.courseCode).filter(Boolean)
  // const availableCourses = AVAILABLE_COURSES.filter((c) => !usedCourses.includes(c.code))

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <AdminLayout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-3xl font-bold text-foreground">Upload Student Results</h1>
            <p className="text-muted-foreground">Add or update student scores for courses</p>
          </div>

          {/* Student Information */}
          <Card>
            <CardHeader>
              <CardTitle>Student Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Input placeholder="Student Name" value={studentName} onChange={(e) => setStudentName(e.target.value)} />
              <Input placeholder="Student Code" value={studentCode} onChange={(e) => setStudentCode(e.target.value)} />
              <Select value={semester} onValueChange={handleSemesterChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Semester" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sem1">Semester 1</SelectItem>
                  <SelectItem value="sem2">Semester 2</SelectItem>
                  <SelectItem value="sem3">Semester 3</SelectItem>
                  <SelectItem value="sem4">Semester 4</SelectItem>
                  <SelectItem value="sem5">Semester 5</SelectItem>
                  <SelectItem value="sem6">Semester 6</SelectItem>
                  <SelectItem value="sem7">Semester 7</SelectItem>
                  <SelectItem value="sem8">Semester 8</SelectItem>
                  <SelectItem value="sem9">Semester 9</SelectItem>
                </SelectContent>
              </Select>
              <Select value={shift} onValueChange={setShift}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Shift" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="morning">Morning</SelectItem>
                  <SelectItem value="afternoon">Afternoon</SelectItem>
                  <SelectItem value="evening">Evening</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Course Scores */}
          <Card>
            <CardHeader>
              <CardTitle>Course Scores</CardTitle>
              <p className="text-sm text-muted-foreground">Add 3-5 courses with their scores</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {courseScores.map((item, index) => (
                  <div key={index} className="flex gap-3 items-end">
                    {/* Course Code Selector */}
                    <div className="flex-1 min-w-[200px]">
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Course Code</label>
                      <Select value={item.courseCode} onValueChange={(code) => handleCourseCodeChange(index, code)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select course" />
                        </SelectTrigger>
                        <SelectContent>
                          {AVAILABLE_COURSES.map((course) => (
                            <SelectItem key={course.code} value={course.code}>
                              {course.code} - {course.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Score Input */}
                    <div className="flex-1 min-w-[150px]">
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Score (0-100)</label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="Enter score"
                        value={item.score}
                        onChange={(e) => handleScoreChange(index, e.target.value)}
                      />
                    </div>

                    {/* Remove Button */}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveCourse(index)}
                      disabled={courseScores.length <= (semester && parseInt(semester.replace('sem', '')) >= 8 && parseInt(semester.replace('sem', '')) <= 9 ? 3 : 3)}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {/* Add Course Button */}
              {courseScores.length < ((parseInt(semester.replace('sem', '')) >= 8 && parseInt(semester.replace('sem', '')) <= 9) ? 3 : 5) && (
                <Button onClick={handleAddCourse} variant="outline" className="w-full mt-4 bg-transparent">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Course
                </Button>
              )}

              {/* Info Text */}
              <p className="text-xs text-muted-foreground pt-2">
                {semester ? (
                  parseInt(semester.replace('sem', '')) >= 8 && parseInt(semester.replace('sem', '')) <= 9 
                    ? "Semester 8-9: Exactly 3 courses required" 
                    : "Semester 1-7: 3-5 courses required"
                ) : "Select semester to see course requirements"}
              </p>
            </CardContent>
          </Card>

          {/* Submit Button */}
          <div className="flex gap-3">
            <Button onClick={handleSubmit} className="w-full sm:w-auto" disabled={loading}>
              {loading ? "Submitting..." : "Submit Results"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStudentName("")
                setStudentCode("")
                setSemester("")
                setShift("")
                setCourseScores([
                  { courseCode: "", score: "" },
                  { courseCode: "", score: "" },
                  { courseCode: "", score: "" },
                ])
              }}
              className="w-full sm:w-auto"
            >
              Clear Form
            </Button>
          </div>
        </div>
      </AdminLayout>
    </ProtectedRoute>
  )
}
