"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { BookOpen, ArrowLeft, GraduationCap, Mail, Phone, Building, User, CheckCircle, Clock } from "lucide-react"
import { StudentTimeTableViewer } from "@/components/student-timetable-viewer"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useSelector } from "react-redux"
import { RootState } from "@/redux/store"

interface Course {
  id: string
  code: string
  name: string
  credits: number
  semester: number
  faculty: { name: string }
  department?: { name: string }
  lecturerName: string
  lecturerEmail?: string
  lecturerPhone?: string
  courseCode: string
  _count: {
    registrations: number
  }
}

interface CourseItem {
  id: string
  status: string
  createdAt: string
  semester: number
  academicYear: number
  course: Course
}

interface StudentCoursesResponse {
  courses: CourseItem[]
  currentTerm: {
    academicYear: number
    semester: number
  }
  studentInfo: {
    faculty: string
    currentSemester: number
    studentCode: string
  }
}

export default function StudentCoursesPage() {
  const router = useRouter()
  const { user } = useSelector((state: RootState) => state.auth)
  const isUserDataReady = !!user?.studentCode
  const [courses, setCourses] = useState<CourseItem[]>([])
  const [loading, setLoading] = useState(true)
  const [currentTerm, setCurrentTerm] = useState<{ academicYear: number; semester: number } | null>(null)
  const [studentInfo, setStudentInfo] = useState<{ faculty: string; department?: string; currentSemester: number; studentCode: string } | null>(null)
  const [feeNotApproved, setFeeNotApproved] = useState(false)

  useEffect(() => {
    fetchStudentCourses()
  }, [])

  const fetchStudentCourses = async () => {
    try {
      const response = await apiClient.get<StudentCoursesResponse>("/api/courses/student-courses")
      
      // Handle response data safely
      if (response.success && response.data) {
        const data = response.data
        setCourses(data.courses || [])
        setCurrentTerm(data.currentTerm || null)
        setStudentInfo(data.studentInfo || null)
        setFeeNotApproved(false)
      } else {
        // Check if it's a fee not approved error
        if (response.error?.code === "FEE_NOT_APPROVED") {
          setFeeNotApproved(true)
          setCourses([])
        } else {
          toast.error(response.error?.message || "Failed to load courses")
        }
      }
    } catch (err: unknown) {
      console.error('Failed to load courses', err)
      // Check if the error response contains FEE_NOT_APPROVED
      const error = err as { response?: { data?: { error?: { code?: string } } } }
      if (error?.response?.data?.error?.code === "FEE_NOT_APPROVED") {
        setFeeNotApproved(true)
        setCourses([])
      } else {
        toast.error("Failed to load courses")
      }
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status: string) => {
    if (status === "REGISTERED") {
      return (
        <Badge variant="default" className="bg-green-100 text-green-800 border-green-200 font-semibold">
          <CheckCircle className="h-3 w-3 mr-1" />
          Registered
        </Badge>
      )
    }
    return (
      <Badge variant="outline" className="bg-blue-100 text-blue-700 border-blue-200">
        <Clock className="h-3 w-3 mr-1" />
        Available
      </Badge>
    )
  }

  const totalCourses = courses.length
  const registeredCourses = courses.filter(course => course.status === "REGISTERED").length
  const totalCredits = courses
    .filter(course => course.status === "REGISTERED")
    .reduce((sum, course) => sum + course.course.credits, 0)

  const isAdvancedSemester = !!studentInfo?.currentSemester && studentInfo.currentSemester >= 8 && studentInfo.currentSemester <= 9
  const facultyLabel = studentInfo?.faculty || "Faculty"
  const majorLabel = isAdvancedSemester ? (studentInfo?.department || "Major") : "General Faculty Courses"

  if (loading || !isUserDataReady) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-muted-foreground text-lg">
            {!isUserDataReady ? "Loading user data..." : "Loading your courses..."}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="container mx-auto py-8 px-4">
        {/* Header Section */}
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="outline" 
            onClick={() => router.back()}
            className="flex items-center gap-2 shadow-sm hover:shadow-md transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </Button>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl shadow-lg">
              <BookOpen className="h-6 w-6 text-white" />
            </div>
            <div>
                <h1 className="text-3xl font-bold text-slate-900">Course and Time Table</h1>
                <p className="text-slate-600 mt-1">
                  {studentInfo ? 
                    `${studentInfo.faculty}${studentInfo.department ? ` - ${studentInfo.department}` : ''} - Semester ${studentInfo.currentSemester}` : 
                    "Courses for your current semester"
                  }
                </p>
              </div>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-xl">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-blue-100 text-sm font-medium">Available Courses</p>
                  <p className="text-2xl font-bold">{totalCourses}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-xl">
                  <CheckCircle className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-green-100 text-sm font-medium">Registered Courses</p>
                  <p className="text-2xl font-bold">{registeredCourses}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-xl">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-purple-100 text-sm font-medium">Total Credits</p>
                  <p className="text-2xl font-bold">{totalCredits}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Timetable Viewer */}
        <div className="mb-8">
          <StudentTimeTableViewer />
        </div>

        {/* Courses Hierarchy: Faculty tabs → Expandable majors → Course cards */}
        <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-lg">
          <CardHeader>
            <CardTitle className="text-2xl font-bold text-slate-900">
              {isAdvancedSemester ? `${majorLabel} Courses` : `${facultyLabel} Courses`} - Semester {studentInfo?.currentSemester}
            </CardTitle>
            <CardDescription>
              {currentTerm ? 
                `All available courses for Academic Year ${currentTerm.academicYear}, Semester ${currentTerm.semester}` : 
                "Courses for your current semester"
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            {feeNotApproved ? (
              <div className="flex flex-col items-center justify-center py-16">
                <Clock className="h-16 w-16 text-amber-400 mb-4" />
                <p className="text-amber-700 text-lg font-medium mb-2">Waiting for Payment Approval</p>
                <p className="text-amber-600 text-sm text-center max-w-md mb-6">
                  Your semester fee payment is pending approval from the finance department. 
                  Once approved, you&apos;ll be able to access your courses for Semester {studentInfo?.currentSemester}.
                </p>
                <div className="flex gap-3">
                  <Button 
                    onClick={() => router.push('/student/transactions')}
                    className="bg-gradient-to-r from-blue-500 to-blue-600 text-white"
                  >
                    View Payment History
                  </Button>
                  <Button 
                    onClick={() => router.push('/student/dashboard')}
                    variant="outline"
                  >
                    Go to Dashboard
                  </Button>
                </div>
              </div>
            ) : courses.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <BookOpen className="h-16 w-16 text-slate-300 mb-4" />
                <p className="text-slate-500 text-lg font-medium">No courses available for Semester {studentInfo?.currentSemester}</p>
                <p className="text-slate-400 text-sm mt-2">
                  {isAdvancedSemester ? "Contact your department administration for course information" : "Contact your faculty administration for course information"}
                </p>
                <Button 
                  onClick={() => router.push('/student/dashboard')}
                  className="mt-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white"
                >
                  Go to Dashboard
                </Button>
              </div>
            ) : (
              <Tabs defaultValue="faculty" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="faculty">{facultyLabel}</TabsTrigger>
                </TabsList>
                <TabsContent value="faculty" className="mt-0">
                  <Accordion type="single" collapsible defaultValue="major">
                    <AccordionItem value="major" className="border rounded-md">
                      <AccordionTrigger className="px-4 py-2 text-lg font-semibold">
                        {majorLabel}
                      </AccordionTrigger>
                      <AccordionContent className="px-2 sm:px-4 pb-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                          {courses.map((courseItem) => (
                            <Card key={courseItem.id} className="border border-slate-200 shadow-sm">
                              <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <CardTitle className="text-lg">{courseItem.course.name}</CardTitle>
                                    <CardDescription className="font-mono">
                                      {courseItem.course.courseCode || courseItem.course.code}
                                    </CardDescription>
                                  </div>
                                  {getStatusBadge(courseItem.status)}
                                </div>
                              </CardHeader>
                              <CardContent className="space-y-3 pt-0">
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                  <div className="flex items-center gap-2">
                                    <BookOpen className="h-4 w-4 text-blue-500" />
                                    <span className="font-medium">Credits:</span>
                                    <span>{courseItem.course.credits}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <GraduationCap className="h-4 w-4 text-purple-500" />
                                    <span className="font-medium">Semester:</span>
                                    <span>{courseItem.course.semester}</span>
                                  </div>
                                  <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                                    <User className="h-4 w-4 text-green-500" />
                                    <span className="font-medium">Lecturer:</span>
                                    <span className="truncate">{courseItem.course.lecturerName || "—"}</span>
                                  </div>
                                  {courseItem.course.lecturerEmail && (
                                    <div className="flex items-center gap-2 col-span-2">
                                      <Mail className="h-4 w-4 text-blue-500" />
                                      <span className="font-medium">Email:</span>
                                      <span className="text-sm truncate">{courseItem.course.lecturerEmail}</span>
                                    </div>
                                  )}
                                  {courseItem.course.lecturerPhone && (
                                    <div className="flex items-center gap-2 col-span-2">
                                      <Phone className="h-4 w-4 text-purple-500" />
                                      <span className="font-medium">Phone:</span>
                                      <span className="text-sm">{courseItem.course.lecturerPhone}</span>
                                    </div>
                                  )}
                                  <div className="flex items-center gap-2 col-span-2">
                                    <Building className="h-4 w-4 text-orange-500" />
                                    <span className="font-medium">Faculty:</span>
                                    <span className="text-sm">{courseItem.course.faculty.name}</span>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
