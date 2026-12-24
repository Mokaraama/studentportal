"use client"

import { useEffect, useMemo, useState, useCallback } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { SuperadminLayout } from "@/components/superadmin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { 
  GraduationCap, 
  Building, 
  Filter, 
  Search, 
  CheckCircle,  
  DollarSign, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Download,
  Eye,
  Calendar,
  User,
  School
} from "lucide-react"

type DegreeType = "BACHELOR" | "MASTER"
type PaymentStatus = "pending" | "success" | "failed"

interface Faculty { id: string; name: string; displayName: string; degreeType?: DegreeType }
interface PaymentRow {
  studentCode: string
  name: string
  faculty: string
  department: string | null
  semester: number
  degreeType: DegreeType
  paymentStatus: PaymentStatus | null
  paymentMethod: string | null
  amount: number
  balance: number | null
  lastPaidAt: string | null
  paymentId: string | null
}
interface PaymentsResponse {
  page: number
  pageSize: number
  rows: PaymentRow[]
  summary: { totalAmount: number; pendingCount: number; successCount: number; failedCount: number }
}
interface HistoryItem { id: string; amount: number; balance: number | null; currency: string; method: string; status: PaymentStatus; date: string }
interface StudentHistory { student: { studentCode: string; name: string; faculty: string; degreeType: DegreeType; currentSemester: number }; payments: HistoryItem[]; summary: { totalAmount: number; lastPaidAt: string | null; lastStatus: PaymentStatus | null } }

function StatusBadge({ status }: { status: PaymentStatus | null }) {
  if (!status) return <Badge variant="outline" className="bg-gray-100 text-gray-700 border-gray-300">No Payments</Badge>
  
  switch (status) {
    case "success":
      return (
        <Badge className="bg-green-100 text-green-800 border-green-200 hover:bg-green-100">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Paid
        </Badge>
      )
    case "pending":
      return (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
          <Clock className="h-3 w-3 mr-1" />
          Pending
        </Badge>
      )
    case "failed":
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          <XCircle className="h-3 w-3 mr-1" />
          Failed
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

function MethodBadge({ method }: { method: string | null }) {
  if (!method) return <Badge variant="outline">—</Badge>
  
  const methodColors: Record<string, string> = {
    'stripe': 'bg-blue-100 text-blue-800 border-blue-200',
    'card': 'bg-blue-100 text-blue-800 border-blue-200',
    'zaad': 'bg-green-100 text-green-800 border-green-200',
    'edahab': 'bg-orange-100 text-orange-800 border-orange-200',
    'cash': 'bg-gray-100 text-gray-800 border-gray-200'
  }
  
  const colorClass = methodColors[method.toLowerCase()] || 'bg-gray-100 text-gray-800 border-gray-200'
  
  return (
    <Badge variant="outline" className={colorClass}>
      {method.toUpperCase()}
    </Badge>
  )
}

function formatDate(value: string | null) {
  if (!value) return "—"
  const d = new Date(value)
  return d.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  })
}

function ReceiptWindow(row: PaymentRow) {
  const w = window.open("", "_blank", "width=720,height=900")
  if (!w) return
  w.document.write(`<html><head><title>Receipt</title></head><body><pre>${JSON.stringify(row, null, 2)}</pre><script>window.print()</script></body></html>`)
  w.document.close()
}

function SuperadminPaymentsInner() {
  const router = useRouter()
  const [degree, setDegree] = useState<DegreeType>("BACHELOR")
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [faculty, setFaculty] = useState<string>("")
  const [semester, setSemester] = useState<number>(1)
  const [status, setStatus] = useState<string>("all")
  const [search, setSearch] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<PaymentRow[]>([])
  const [summary, setSummary] = useState<PaymentsResponse["summary"]>({ totalAmount: 0, pendingCount: 0, successCount: 0, failedCount: 0 })
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyStudentCode, setHistoryStudentCode] = useState<string>("")
  const [historyData, setHistoryData] = useState<StudentHistory | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize] = useState(20)
  const [activeTab, setActiveTab] = useState<'pending' | 'approved'>("pending")
  const [authorized, setAuthorized] = useState<boolean>(false)

  const semesters = useMemo(() => degree === "BACHELOR" ? Array.from({ length: 9 }, (_, i) => i + 1) : Array.from({ length: 5 }, (_, i) => i + 1), [degree])

  const loadFaculties = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/admin/faculties?degree=${degree}`)
      if (res.success && res.data) {
        const list = res.data as Faculty[]
        setFaculties(list)
        if (!faculty && list.length > 0) setFaculty(list[0].id)
      }
    } catch {
      toast.error("Failed to load faculties")
    }
  }, [degree, faculty])

  const loadPayments = useCallback(async () => {
    if (!faculty) return
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      qs.set("degree", degree)
      qs.set("faculty", faculty)
      qs.set("semester", String(semester))
      const tabStatus = activeTab === 'pending' ? 'pending' : 'paid'
      qs.set("status", tabStatus)
      if (search.trim()) qs.set("search", search.trim())
      qs.set("page", String(page))
      qs.set("pageSize", String(pageSize))
      const res = await apiClient.get(`/api/payments?${qs.toString()}`)
      if (res.success && res.data) {
        const data = res.data as PaymentsResponse
        setRows(data.rows)
        setSummary(data.summary)
      }
    } catch {
      toast.error("Failed to load payments")
    } finally {
      setLoading(false)
    }
  }, [degree, faculty, semester, search, page, pageSize, activeTab])

  // Frontend authorization: allow SUPERADMIN or ADMIN with Finance section
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await apiClient.get('/api/auth/me')
        if (active && res.success && res.data) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const d = res.data as any
          const role = d.role as string
          const section = d.profile?.section as string | null
          const ok = role === 'SUPERADMIN' || (role === 'ADMIN' && section && section.toLowerCase() === 'finance')
          setAuthorized(Boolean(ok))
          if (!ok) {
            toast.error("You do not have permission to access the Finance panel.")
            router.push('/admin/dashboard')
          }
        }
      } catch {
        // ignore
      }
    })()
    return () => { active = false }
  }, [router])

  const openHistory = async (code: string) => {
    setHistoryOpen(true)
    setHistoryStudentCode(code)
    try {
      const res = await apiClient.get(`/api/payments/history/${encodeURIComponent(code)}`)
      if (res.success && res.data) setHistoryData(res.data as StudentHistory)
    } catch {
      toast.error("Failed to load transaction history")
    }
  }

  const verifyPayment = async (paymentId: string) => {
    try {
      const res = await apiClient.patch(`/api/payments/${paymentId}/verify`, { note: "Manual verification" })
      if (res.success) {
        toast.success("Payment verified")
        await loadPayments()
        if (historyStudentCode) await openHistory(historyStudentCode)
      } else {
        toast.error("Verification failed")
      }
    } catch {
      toast.error("Verification failed")
    }
  }

  useEffect(() => { loadFaculties() }, [loadFaculties])
  useEffect(() => { if (authorized) loadPayments() }, [authorized, loadPayments])

  return (
    <SuperadminLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-slate-900 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Payments Management
            </h1>
            <p className="text-slate-600 text-lg">Monitor and manage student payments across all faculties</p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-700 mb-1">Total Collected</p>
                  <p className="text-2xl font-bold text-blue-900">${summary.totalAmount.toFixed(2)}</p>
                </div>
                <div className="p-3 bg-blue-600 rounded-full">
                  <DollarSign className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-amber-700 mb-1">Pending Review</p>
                  <p className="text-2xl font-bold text-amber-900">{summary.pendingCount}</p>
                </div>
                <div className="p-3 bg-amber-600 rounded-full">
                  <Clock className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-700 mb-1">Successful</p>
                  <p className="text-2xl font-bold text-green-900">{summary.successCount}</p>
                </div>
                <div className="p-3 bg-green-600 rounded-full">
                  <CheckCircle2 className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-red-700 mb-1">Failed</p>
                  <p className="text-2xl font-bold text-red-900">{summary.failedCount}</p>
                </div>
                <div className="p-3 bg-red-600 rounded-full">
                  <XCircle className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters Card */}
        <Card className="border-0 shadow-lg bg-gradient-to-br from-white to-slate-50/50">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Filter className="h-5 w-5 text-blue-600" />
              </div>
              Filter Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Degree Type</label>
                <Select value={degree} onValueChange={(v) => setDegree(v as DegreeType)}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="Select degree"/>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BACHELOR">Bachelor</SelectItem>
                    <SelectItem value="MASTER">Master</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Faculty</label>
                <Select value={faculty} onValueChange={setFaculty}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="Select faculty"/>
                  </SelectTrigger>
                  <SelectContent>
                    {faculties.filter(f => f.degreeType ? f.degreeType === degree : true).map((f) => (
                      <SelectItem key={f.id} value={f.id}>{f.displayName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Semester</label>
                <Select value={String(semester)} onValueChange={(v) => setSemester(Number(v))}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="Select semester"/>
                  </SelectTrigger>
                  <SelectContent>
                    {semesters.map((s) => (<SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Status</label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="All"/>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Search</label>
                <div className="flex gap-2">
                  <Input 
                    value={search} 
                    onChange={(e) => setSearch(e.target.value)} 
                    placeholder="Student code, name..." 
                    className="border-slate-300 focus:border-blue-500"
                  />
                  <Button 
                    onClick={loadPayments} 
                    className="bg-blue-600 hover:bg-blue-700"
                    size="icon"
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payments Table */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="bg-slate-50 rounded-t-lg border-b">
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Building className="h-5 w-5 text-blue-600" />
              </div>
              Student Payments
              <Badge variant="secondary" className="ml-2 bg-blue-100 text-blue-700">
                {rows.length} students
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'pending' | 'approved')}>
              <TabsList className="m-4">
                <TabsTrigger value="pending">Pending Payments</TabsTrigger>
                <TabsTrigger value="approved">Approved Payments</TabsTrigger>
              </TabsList>
              <TabsContent value="pending">
                {loading ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-slate-600 mt-2">Loading payments...</p>
                  </div>
                ) : rows.length === 0 ? (
                  <div className="text-center py-12">
                    <GraduationCap className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                    <p className="text-slate-600 text-lg">No payment records found</p>
                    <p className="text-slate-500 text-sm">Try adjusting your filters</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0 z-10">
                          <TableHead className="font-semibold text-slate-700">Student</TableHead>
                          <TableHead className="font-semibold text-slate-700">Faculty</TableHead>
                          <TableHead className="font-semibold text-slate-700">Semester</TableHead>
                          <TableHead className="font-semibold text-slate-700">Status</TableHead>
                          <TableHead className="font-semibold text-slate-700">Method</TableHead>
                          <TableHead className="font-semibold text-slate-700 text-right">Amount</TableHead>
                          <TableHead className="font-semibold text-slate-700">Last Payment</TableHead>
                          <TableHead className="font-semibold text-slate-700 text-center">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={row.studentCode} className="hover:bg-slate-50/50 transition-colors">
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-semibold text-slate-900">{row.name}</div>
                                <div className="text-sm text-slate-500 font-mono">{row.studentCode}</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-medium text-slate-700">{row.faculty}</div>
                                {row.department && (
                                  <div className="text-sm text-slate-500">{row.department}</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-slate-100 text-slate-700">
                                Sem {row.semester}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={row.paymentStatus} />
                            </TableCell>
                            <TableCell>
                              <MethodBadge method={row.paymentMethod} />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="font-bold text-green-600">${row.amount?.toFixed(2)}</div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2 text-slate-600">
                                <Calendar className="h-4 w-4" />
                                {formatDate(row.lastPaidAt)}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-center gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  onClick={() => openHistory(row.studentCode)}
                                  className="flex items-center gap-1"
                                >
                                  <Eye className="h-3 w-3" />
                                  View
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  onClick={() => ReceiptWindow(row)}
                                  className="flex items-center gap-1"
                                >
                                  <Download className="h-3 w-3" />
                                  Receipt
                                </Button>
                                {row.paymentId && row.paymentStatus === "pending" && (
                                  <>
                                    <Button 
                                      size="sm" 
                                      onClick={() => verifyPayment(row.paymentId!)}
                                      className="bg-green-600 hover:bg-green-700 flex items-center gap-1"
                                    >
                                      <CheckCircle className="h-3 w-3" />
                                      Approve
                                    </Button>
                                    <Button 
                                      size="sm" 
                                      variant="destructive"
                                      onClick={async () => {
                                        const res = await apiClient.patch(`/api/payments/${row.paymentId}/reject`, { note: "Manual rejection" })
                                        if (res.success) { toast.success("Payment rejected"); await loadPayments(); }
                                        else { toast.error("Rejection failed") }
                                      }}
                                      className="flex items-center gap-1"
                                    >
                                      <XCircle className="h-3 w-3" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <div className="flex items-center justify-between p-4 border-t">
                  <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>Previous</Button>
                  <div className="text-sm text-slate-600">Page {page}</div>
                  <Button onClick={() => setPage(p => p + 1)} className="bg-blue-600 hover:bg-blue-700">Next</Button>
                </div>
              </TabsContent>
              <TabsContent value="approved">
                {loading ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-slate-600 mt-2">Loading payments...</p>
                  </div>
                ) : rows.length === 0 ? (
                  <div className="text-center py-12">
                    <GraduationCap className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                    <p className="text-slate-600 text-lg">No payment records found</p>
                    <p className="text-slate-500 text-sm">Try adjusting your filters</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0 z-10">
                          <TableHead className="font-semibold text-slate-700">Student</TableHead>
                          <TableHead className="font-semibold text-slate-700">Faculty</TableHead>
                          <TableHead className="font-semibold text-slate-700">Semester</TableHead>
                          <TableHead className="font-semibold text-slate-700">Status</TableHead>
                          <TableHead className="font-semibold text-slate-700">Method</TableHead>
                          <TableHead className="font-semibold text-slate-700 text-right">Amount</TableHead>
                          <TableHead className="font-semibold text-slate-700">Last Payment</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={row.studentCode} className="hover:bg-slate-50/50 transition-colors">
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-semibold text-slate-900">{row.name}</div>
                                <div className="text-sm text-slate-500 font-mono">{row.studentCode}</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-medium text-slate-700">{row.faculty}</div>
                                {row.department && (
                                  <div className="text-sm text-slate-500">{row.department}</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-slate-100 text-slate-700">
                                Sem {row.semester}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={row.paymentStatus} />
                            </TableCell>
                            <TableCell>
                              <MethodBadge method={row.paymentMethod} />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="font-bold text-green-600">${row.amount?.toFixed(2)}</div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2 text-slate-600">
                                <Calendar className="h-4 w-4" />
                                {formatDate(row.lastPaidAt)}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <div className="flex items-center justify-between p-4 border-t">
                  <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>Previous</Button>
                  <div className="text-sm text-slate-600">Page {page}</div>
                  <Button onClick={() => setPage(p => p + 1)} className="bg-blue-600 hover:bg-blue-700">Next</Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* History Dialog */}
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Transaction History
              </DialogTitle>
            </DialogHeader>
            {!historyData ? (
              <div className="py-12 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-slate-600 mt-2">Loading history...</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Student Info */}
                <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
                  <CardContent className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                      <div className="space-y-1">
                        <div className="text-slate-600 font-medium">Student Code</div>
                        <div className="font-mono font-semibold">{historyData.student.studentCode}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-slate-600 font-medium">Name</div>
                        <div className="font-semibold">{historyData.student.name}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-slate-600 font-medium">Faculty</div>
                        <div className="font-semibold">{historyData.student.faculty}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-slate-600 font-medium">Current Semester</div>
                        <div className="font-semibold">{historyData.student.currentSemester}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Transactions */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    <School className="h-5 w-5" />
                    Payment Transactions
                  </h3>
                  {historyData.payments.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      No transaction history found
                    </div>
                  ) : (
                    <div className="border rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Method</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {historyData.payments.map((p) => (
                            <TableRow key={p.id}>
                              <TableCell className="font-medium">
                                {new Date(p.date).toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </TableCell>
                              <TableCell>
                                <MethodBadge method={p.method} />
                              </TableCell>
                              <TableCell className="text-right font-semibold text-green-600">
                                ${p.amount.toFixed(2)}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={p.status} />
                              </TableCell>
                              <TableCell>
                                {p.status === "pending" && (
                                  <Button 
                                    size="sm" 
                                    onClick={() => verifyPayment(p.id)}
                                    className="bg-green-600 hover:bg-green-700"
                                  >
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                    Approve
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </SuperadminLayout>
  )
}

export default function SuperadminPaymentsPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN", "ADMIN"]}>
      <SuperadminPaymentsInner />
    </ProtectedRoute>
  )
}
