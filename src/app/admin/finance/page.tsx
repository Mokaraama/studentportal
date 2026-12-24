"use client"

/* eslint-disable @typescript-eslint/no-unused-vars */

import { useEffect, useMemo, useState, useCallback } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import Pusher from "pusher-js"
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
  ChevronDown,
  ChevronRight,
  Printer,
  User,
  Calendar,
  CreditCard,
  AlertTriangle
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type DegreeType = "BACHELOR" | "MASTER"

interface PusherPaymentData {
  transactionId?: string
  studentCode: string
  amount?: number
  semester?: number
  timestamp?: string
}
type PaymentStatus = "PENDING" | "APPROVED" | "FAILED"

interface Faculty { 
  id: string; 
  name: string; 
  displayName: string; 
  degreeType?: DegreeType 
}

interface Transaction {
  id: string
  amount: number
  balance: number | null
  method: string
  status: PaymentStatus
  createdAt: string
  approvedAt: string | null
  approvedDate?: string | null
  semester: number
  paymentMethodId?: string | null
  methodType?: string | null
  methodNumber?: string | null
  methodDisplayName: string
}

interface TransactionWithStudent extends Transaction {
  studentCode: string
  studentName: string
  degreeType: DegreeType
}

interface StudentPayment {
  studentCode: string
  name: string
  faculty: string
  facultyCode: string
  department: string | null
  currentSemester: number
  degreeType: DegreeType
  transactions: Transaction[]
  semesterGroups: SemesterGroup[]
  overallSummary: {
    totalAmount: number
    pendingCount: number
    successCount: number
    failedCount: number
  }
}

interface PaymentsResponse {
  page: number
  pageSize: number
  rows: StudentPayment[]
  summary: { totalAmount: number; pendingCount: number; successCount: number; failedCount: number }
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  switch (status) {
    case "APPROVED":
      return (
        <Badge className="bg-green-100 text-green-800 border-green-200 hover:bg-green-100">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Approved
        </Badge>
      )
    case "PENDING":
      return (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
          <Clock className="h-3 w-3 mr-1" />
          Pending
        </Badge>
      )
    case "FAILED":
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          <XCircle className="h-3 w-3 mr-1" />
          Rejected
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

function MethodBadge({ method }: { method: string }) {
  const methodColors: Record<string, string> = {
    'ACCOUNT': 'bg-blue-100 text-blue-800 border-blue-200',
    'ZAAD': 'bg-green-100 text-green-800 border-green-200',
    'E_DAHAB': 'bg-orange-100 text-orange-800 border-orange-200',
    'MERCHANT': 'bg-purple-100 text-purple-800 border-purple-200',
    'stripe': 'bg-blue-100 text-blue-800 border-blue-200',
    'card': 'bg-blue-100 text-blue-800 border-blue-200',
    'cash': 'bg-gray-100 text-gray-800 border-gray-200'
  }
  
  const displayNames: Record<string, string> = {
    'ACCOUNT': 'Account',
    'ZAAD': 'Zaad',
    'E_DAHAB': 'E-Dahab',
    'MERCHANT': 'Merchant',
    'stripe': 'Stripe',
    'card': 'Card',
    'cash': 'Cash'
  }
  
  const colorClass = methodColors[method.toUpperCase()] || methodColors[method.toLowerCase()] || 'bg-gray-100 text-gray-800 border-gray-200'
  const displayName = displayNames[method.toUpperCase()] || displayNames[method.toLowerCase()] || method
  
  return (
    <Badge variant="outline" className={colorClass}>
      {displayName}
    </Badge>
  )
}

function formatDate(value: string | null) {
  if (!value) return "—"
  try {
    const d = new Date(value)
    return d.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return "Invalid Date"
  }
}

function formatApprovalDate(value: string | null): string {
  if (!value) return "—"
  try {
    const date = new Date(value)
    const day = date.getDate()
    const month = date.toLocaleString('default', { month: 'long' })
    const year = date.getFullYear()
    return `${day} ${month} ${year}`
  } catch {
    return "Invalid Date"
  }
}

interface FacultyGroup {
  facultyCode: string
  facultyName: string
  semesters: SemesterGroup[]
}

interface SemesterGroup {
  semester: number
  transactions: TransactionWithStudent[]
  studentContext?: {
    studentCode: string
    studentName: string
    degreeType: DegreeType
  }
  summary: {
    totalAmount: number
    pendingCount: number
    successCount: number
    failedCount: number
    lastPaymentAt: string | null
  }
}

function FacultySemesterTables({ 
  facultyGroups, 
  expandedFaculties,
  onToggleFaculty,
  onApproveClick,
  onRejectClick,
  printReceipt
}: { 
  facultyGroups: FacultyGroup[], 
  expandedFaculties: Set<string>
  onToggleFaculty: (facultyCode: string) => void
  onApproveClick: (transaction: TransactionWithStudent) => void
  onRejectClick: (transaction: TransactionWithStudent) => void
  printReceipt: (transaction: TransactionWithStudent) => void
}) {
  if (!facultyGroups || facultyGroups.length === 0) {
    return (
      <div className="text-center py-12">
        <GraduationCap className="h-12 w-12 text-slate-300 mx-auto mb-4" />
        <p className="text-slate-600 text-lg">No faculties found</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {facultyGroups.map((facultyGroup) => (
        <Card key={facultyGroup.facultyCode} className="border-0 shadow-lg">
          <CardHeader 
            className="bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors" 
            onClick={() => onToggleFaculty(facultyGroup.facultyCode)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {expandedFaculties.has(facultyGroup.facultyCode) ? (
                  <ChevronDown className="h-5 w-5 text-slate-600" />
                ) : (
                  <ChevronRight className="h-5 w-5 text-slate-600" />
                )}
                <Building className="h-5 w-5 text-blue-600" />
                <CardTitle className="text-xl">{facultyGroup.facultyName}</CardTitle>
                <Badge variant="secondary" className="ml-2">
                  {facultyGroup.semesters?.length || 0} semesters
                </Badge>
              </div>
              <div className="text-right">
                <div className="text-sm text-slate-600">Total Payments</div>
                <div className="text-lg font-bold text-blue-600">
                  {facultyGroup.semesters?.reduce((total, sem) => total + (sem.transactions?.length || 0), 0) || 0}
                </div>
              </div>
            </div>
          </CardHeader>
          
          {expandedFaculties.has(facultyGroup.facultyCode) && (
            <CardContent className="p-0">
              <div className="space-y-8 p-6">
                {facultyGroup.semesters?.map((semesterGroup) => (
                  <div key={semesterGroup.semester} className="space-y-4">
                    {renderSemesterTables(semesterGroup, onApproveClick, onRejectClick, printReceipt)}
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  )
}

function renderSemesterTables(semesterGroup: SemesterGroup, onApproveClick: (transaction: TransactionWithStudent) => void, onRejectClick: (transaction: TransactionWithStudent) => void, printReceipt: (transaction: TransactionWithStudent) => void) {
  const pendingTransactions = semesterGroup.transactions.filter(t => t.status === "PENDING")
  const approvedTransactions = semesterGroup.transactions.filter(t => t.status === "APPROVED")
  const rejectedTransactions = semesterGroup.transactions.filter(t => t.status === "FAILED")

  return (
    <div className="space-y-6">
      {/* Semester Summary */}
      <div className="bg-blue-50 px-4 py-3 rounded-lg border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h4 className="font-semibold text-blue-800">Semester {semesterGroup.semester} Summary</h4>
            <Badge variant="secondary" className="bg-blue-100 text-blue-700">
              {semesterGroup.transactions.length} payments
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-green-600 font-medium">${semesterGroup.summary.totalAmount.toFixed(2)} total</span>
            <span className="text-amber-600">{semesterGroup.summary.pendingCount} pending</span>
            <span className="text-green-600">{semesterGroup.summary.successCount} approved</span>
            <span className="text-red-600">{semesterGroup.summary.failedCount} rejected</span>
          </div>
        </div>
      </div>

      {/* Pending Payments Table */}
      {pendingTransactions.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <div className="bg-amber-50 px-4 py-2 border-b">
            <h4 className="font-semibold text-amber-800 flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Pending Payments ({pendingTransactions.length})
            </h4>
          </div>
          <Table className="w-full">
            <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0">
                  <TableHead className="font-semibold w-32">Student Code</TableHead>
                  <TableHead className="font-semibold min-w-48">Student Name</TableHead>
                  <TableHead className="font-semibold w-24">Degree</TableHead>
                  <TableHead className="font-semibold w-32">Payment Method</TableHead>
                  <TableHead className="font-semibold w-24">Amount</TableHead>
                  <TableHead className="font-semibold w-32">Date</TableHead>
                  <TableHead className="font-semibold w-32">Actions</TableHead>
                </TableRow>
              </TableHeader>
            <TableBody>
              {pendingTransactions.map((transaction) => (
                <TableRow key={transaction.id} className="hover:bg-slate-50/50">
                  <TableCell className="font-mono font-medium">
                    {transaction.studentCode}
                  </TableCell>
                  <TableCell className="font-medium">
                    {transaction.studentName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-slate-100 text-slate-700">
                      {transaction.degreeType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <MethodBadge method={transaction.method} />
                  </TableCell>
                  <TableCell className="font-semibold text-green-600">
                    ${transaction.amount?.toFixed(2) || '0.00'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {formatDate(transaction.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        onClick={() => onApproveClick(transaction)}
                        className="bg-green-600 hover:bg-green-700 h-8"
                      >
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Approve
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => onRejectClick(transaction)}
                        className="h-8"
                      >
                        <XCircle className="h-3 w-3 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Approved Payments Table */}
      {approvedTransactions.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <div className="bg-green-50 px-4 py-2 border-b">
            <h4 className="font-semibold text-green-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Approved Payments ({approvedTransactions.length})
            </h4>
          </div>
          <Table className="w-full">
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0">
                <TableHead className="font-semibold w-32">Student Code</TableHead>
                <TableHead className="font-semibold min-w-48">Student Name</TableHead>
                <TableHead className="font-semibold w-24">Degree</TableHead>
                <TableHead className="font-semibold w-32">Payment Method</TableHead>
                <TableHead className="font-semibold w-24">Amount</TableHead>
                <TableHead className="font-semibold w-32">Date</TableHead>
                <TableHead className="font-semibold w-40">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {approvedTransactions.map((transaction) => (
                <TableRow key={transaction.id} className="hover:bg-slate-50/50">
                  <TableCell className="font-mono font-medium">
                    {transaction.studentCode}
                  </TableCell>
                  <TableCell className="font-medium">
                    {transaction.studentName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-slate-100 text-slate-700">
                      {transaction.degreeType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <MethodBadge method={transaction.method} />
                  </TableCell>
                  <TableCell className="font-semibold text-green-600">
                    ${transaction.amount?.toFixed(2) || '0.00'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {formatDate(transaction.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={transaction.status} />
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => printReceipt(transaction)}
                        className="h-8"
                      >
                        <Printer className="h-3 w-3 mr-1" />
                        Print Receipt
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Rejected Payments Table */}
      {rejectedTransactions.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <div className="bg-red-50 px-4 py-2 border-b">
            <h4 className="font-semibold text-red-800 flex items-center gap-2">
              <XCircle className="h-4 w-4" />
              Rejected Payments ({rejectedTransactions.length})
            </h4>
          </div>
          <Table className="w-full">
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0">
                <TableHead className="font-semibold w-32">Student Code</TableHead>
                <TableHead className="font-semibold min-w-48">Student Name</TableHead>
                <TableHead className="font-semibold w-24">Degree</TableHead>
                <TableHead className="font-semibold w-32">Payment Method</TableHead>
                <TableHead className="font-semibold w-24">Amount</TableHead>
                <TableHead className="font-semibold w-32">Date</TableHead>
                <TableHead className="font-semibold w-32">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rejectedTransactions.map((transaction) => (
                <TableRow key={transaction.id} className="hover:bg-slate-50/50">
                  <TableCell className="font-mono font-medium">
                    {transaction.studentCode}
                  </TableCell>
                  <TableCell className="font-medium">
                    {transaction.studentName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-slate-100 text-slate-700">
                      {transaction.degreeType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <MethodBadge method={transaction.method} />
                  </TableCell>
                  <TableCell className="font-semibold text-green-600">
                    ${transaction.amount?.toFixed(2) || '0.00'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {formatDate(transaction.createdAt)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={transaction.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* No transactions message */}
      {semesterGroup.transactions.length === 0 && (
        <div className="text-center py-8 border rounded-lg bg-slate-50">
          <GraduationCap className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500">No payment records found for this semester</p>
        </div>
      )}
    </div>
  )
}

function SuperadminPaymentsInner() {
  const router = useRouter()
  const [degree, setDegree] = useState<DegreeType | "all">("all")
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [faculty, setFaculty] = useState<string>("all")
  const [semester, setSemester] = useState<string>("all")
  const [status, setStatus] = useState<string>("all")
  const [search, setSearch] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<StudentPayment[]>([])
  const [summary, setSummary] = useState<PaymentsResponse["summary"]>({ 
    totalAmount: 0, 
    pendingCount: 0, 
    successCount: 0, 
    failedCount: 0 
  })
  const [page] = useState(1)
  const [pageSize] = useState(50)
  const [authorized, setAuthorized] = useState<boolean>(false)
  const [expandedFaculties, setExpandedFaculties] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string>("")

  // Modal states
  const [showApproveModal, setShowApproveModal] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithStudent | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const semesters = useMemo(() => {
    if (degree === "all") {
      // Show all possible semesters when no degree filter
      return ["all", "1", "2", "3", "4", "5", "6", "7", "8", "9"]
    }
    const baseSemesters = degree === "BACHELOR" ? 
      Array.from({ length: 9 }, (_, i) => i + 1) : 
      Array.from({ length: 5 }, (_, i) => i + 1)
    return ["all", ...baseSemesters.map(s => String(s))]
  }, [degree])

  // Group data by faculty and semester for organized display
  const facultyGroups = useMemo((): FacultyGroup[] => {
    if (!rows || !Array.isArray(rows)) {
      return []
    }

    const facultyMap = new Map<string, FacultyGroup>()

    rows.forEach(student => {
      if (!student || !student.faculty) {
        console.warn('Invalid student data:', student)
        return
      }

      const facultyKey = student.facultyCode || student.faculty
      if (!facultyMap.has(facultyKey)) {
        facultyMap.set(facultyKey, {
          facultyCode: facultyKey,
          facultyName: student.faculty,
          semesters: []
        })
      }

      const facultyGroup = facultyMap.get(facultyKey)!
      
      // Process student's semester groups
      student.semesterGroups?.forEach(semesterGroup => {
        if (!semesterGroup || !semesterGroup.transactions) return

        // Filter transactions based on selected filters
        const filteredTransactions = semesterGroup.transactions.filter(transaction => {
          if (!transaction) return false
          
          // Filter by selected semester
          if (semester !== "all" && semesterGroup.semester !== Number(semester)) return false
          
          // Filter by selected status
          if (status !== "all") {
            const statusMap: Record<string, PaymentStatus> = {
              'pending': 'PENDING',
              'approved': 'APPROVED', 
              'failed': 'FAILED'
            }
            if (transaction.status !== statusMap[status]) return false
          }
          
          return true
        })

        if (filteredTransactions.length === 0) return

        // Find or create semester group in faculty
        let existingSemester = facultyGroup.semesters.find(s => s.semester === semesterGroup.semester)
        if (!existingSemester) {
          existingSemester = {
            semester: semesterGroup.semester,
            transactions: [],
            studentContext: {
              studentCode: student.studentCode,
              studentName: student.name,
              degreeType: student.degreeType
            },
            summary: {
              totalAmount: 0,
              pendingCount: 0,
              successCount: 0,
              failedCount: 0,
              lastPaymentAt: null
            }
          }
          facultyGroup.semesters.push(existingSemester)
        }

        // Add filtered transactions
        existingSemester.transactions.push(...filteredTransactions.map(transaction => ({
          ...transaction,
          studentCode: student.studentCode,
          studentName: student.name,
          degreeType: student.degreeType
        })))
      })
    })

    // Calculate semester summaries and sort
    facultyMap.forEach(facultyGroup => {
      facultyGroup.semesters.forEach(semester => {
        const summary = semester.summary
        semester.transactions.forEach(transaction => {
          summary.totalAmount += transaction.amount || 0
          if (transaction.status === 'PENDING') summary.pendingCount++
          else if (transaction.status === 'APPROVED') summary.successCount++
          else if (transaction.status === 'FAILED') summary.failedCount++
          
          if (!summary.lastPaymentAt || new Date(transaction.createdAt) > new Date(summary.lastPaymentAt)) {
            summary.lastPaymentAt = transaction.createdAt
          }
        })
      })
      
      // Sort semesters within faculty - latest semester at top
      facultyGroup.semesters.sort((a, b) => b.semester - a.semester)
    })

    // Filter out faculties with no payments and sort
    return Array.from(facultyMap.values())
      .filter(facultyGroup => facultyGroup.semesters.length > 0 && 
        facultyGroup.semesters.some(semester => semester.transactions.length > 0))
      .sort((a, b) => a.facultyName.localeCompare(b.facultyName))
  }, [rows, semester, status])

  const loadFaculties = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/admin/faculties?degree=${degree}`)
      if (res.success && res.data) {
        const list = res.data as Faculty[]
        setFaculties(list || [])
      } else {
        setFaculties([])
      }
    } catch (err) {
      console.error('Failed to load faculties:', err)
      toast.error("Failed to load faculties")
      setFaculties([])
    }
  }, [degree])

  const loadPayments = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const qs = new URLSearchParams()
      qs.set("degree", degree)
      if (faculty && faculty !== "all") qs.set("faculty", faculty)
      if (semester !== "all") qs.set("semester", semester)
      if (status !== "all") qs.set("status", status)
      if (search.trim()) qs.set("search", search.trim())
      qs.set("page", String(page))
      qs.set("pageSize", String(pageSize))
      
      const res = await apiClient.get(`/api/finance/payments?${qs.toString()}`)
      if (res.success && res.data) {
        const data = res.data as PaymentsResponse
        setRows(data.rows || [])
        setSummary(data.summary || { totalAmount: 0, pendingCount: 0, successCount: 0, failedCount: 0 })
        
        // Auto-expand faculties when data loads
        if (data.rows && data.rows.length > 0) {
          const facultyCodes = Array.from(new Set(data.rows.map(row => row.facultyCode).filter(Boolean)))
          setExpandedFaculties(new Set(facultyCodes))
        }
      } else {
        setRows([])
        setSummary({ totalAmount: 0, pendingCount: 0, successCount: 0, failedCount: 0 })
        toast.error("Failed to load payments data")
      }
    } catch (err) {
      console.error('Failed to load payments:', err)
      setError("Failed to load payments data. Please try again.")
      toast.error("Failed to load payments")
      setRows([])
      setSummary({ totalAmount: 0, pendingCount: 0, successCount: 0, failedCount: 0 })
    } finally {
      setLoading(false)
    }
  }, [degree, faculty, semester, status, search, page, pageSize])

  const handleApproveClick = (transaction: TransactionWithStudent) => {
    setSelectedTransaction(transaction)
    setShowApproveModal(true)
  }

  const handleRejectClick = (transaction: TransactionWithStudent) => {
    setSelectedTransaction(transaction)
    setShowRejectModal(true)
  }

  const confirmApprove = async () => {
    if (!selectedTransaction) return
    
    setIsProcessing(true)
    try {
      const res = await apiClient.patch(`/api/finance/payments/${selectedTransaction.id}/approve`, { 
        note: "Approved by finance admin" 
      })
      if (res.success) {
        toast.success("Payment approved successfully")
        setShowApproveModal(false)
        setSelectedTransaction(null)
        await loadPayments()
      } else {
        toast.error("Approval failed")
      }
    } catch (err) {
      console.error('Approval failed:', err)
      toast.error("Approval failed")
    } finally {
      setIsProcessing(false)
    }
  }

  const confirmReject = async () => {
    if (!selectedTransaction) return
    
    setIsProcessing(true)
    try {
      const res = await apiClient.patch(`/api/finance/payments/${selectedTransaction.id}/reject`, { 
        note: "Rejected by finance admin" 
      })
      if (res.success) {
        toast.success("Payment rejected successfully")
        setShowRejectModal(false)
        setSelectedTransaction(null)
        await loadPayments()
      } else {
        toast.error("Rejection failed")
      }
    } catch (err) {
      console.error('Rejection failed:', err)
      toast.error("Rejection failed")
    } finally {
      setIsProcessing(false)
    }
  }

  const printReceipt = (transaction: TransactionWithStudent) => {
    const printWindow = window.open('', '_blank', 'width=800,height=600')
    if (!printWindow) {
      toast.error('Could not open print window')
      return
    }

    const receiptHTML = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Payment Receipt - ${transaction.studentCode}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .receipt { max-width: 600px; margin: 0 auto; border: 1px solid #ccc; padding: 20px; }
            .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 10px; }
            .header h1 { margin: 0; color: #333; }
            .header p { margin: 5px 0; color: #666; }
            .details { margin-bottom: 20px; }
            .details table { width: 100%; border-collapse: collapse; }
            .details td { padding: 8px; border-bottom: 1px solid #eee; }
            .details td:first-child { font-weight: bold; width: 40%; }
            .amount { font-size: 18px; font-weight: bold; color: #28a745; }
            .footer { margin-top: 20px; text-align: center; font-size: 12px; color: #666; }
            .status { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
            .status.approved { background-color: #d4edda; color: #155724; }
            .status.rejected { background-color: #f8d7da; color: #721c24; }
            .status.pending { background-color: #fff3cd; color: #856404; }
            @media print { body { margin: 0; } .receipt { border: none; } }
          </style>
        </head>
        <body>
          <div class="receipt">
            <div class="header">
              <h1>Unity University</h1>
              <p>Payment Receipt</p>
              <p>Date: ${new Date().toLocaleDateString()}</p>
            </div>
            
            <div class="details">
              <table>
                <tr>
                  <td>Student Code:</td>
                  <td>${transaction.studentCode}</td>
                </tr>
                <tr>
                  <td>Student Name:</td>
                  <td>${transaction.studentName}</td>
                </tr>
                <tr>
                  <td>Degree Type:</td>
                  <td>${transaction.degreeType}</td>
                </tr>
                <tr>
                  <td>Semester:</td>
                  <td>${transaction.semester}</td>
                </tr>
                <tr>
                  <td>Payment Method:</td>
                  <td>${transaction.method}</td>
                </tr>
                <tr>
                  <td>Amount:</td>
                  <td class="amount">$${transaction.amount?.toFixed(2) || '0.00'}</td>
                </tr>
                <tr>
                  <td>Status:</td>
                  <td><span class="status ${transaction.status.toLowerCase()}">${transaction.status}</span></td>
                </tr>
              </table>
            </div>
            
            <div class="footer">
              <p>This is an official payment receipt from Unity University.</p>
              <p>Please keep this receipt for your records.</p>
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `

    printWindow.document.write(receiptHTML)
    printWindow.document.close()
  }

  const toggleFaculty = (facultyCode: string) => {
    setExpandedFaculties(prev => {
      const newSet = new Set(prev)
      if (newSet.has(facultyCode)) {
        newSet.delete(facultyCode)
      } else {
        newSet.add(facultyCode)
      }
      return newSet
    })
  }

  // Frontend authorization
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
      } catch (err) {
        console.error('Authorization check failed:', err)
        setAuthorized(false)
      }
    })()
    return () => { active = false }
  }, [router])

  // Real-time payment updates via Pusher
  useEffect(() => {
    if (!authorized) return

    const key = process.env.NEXT_PUBLIC_PUSHER_KEY
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER
    
    if (!key || !cluster) {
      console.warn("Pusher env not configured; skipping realtime for finance dashboard.")
      return
    }

    const pusherClient = new Pusher(key, { cluster })
    const channel = pusherClient.subscribe('finance-payments')
    
    const handlePaymentUpdate = (data: PusherPaymentData) => {
      toast.success('Payment status updated', {
        description: `Student ${data.studentCode} payment was ${data.transactionId ? 'updated' : 'processed'}`,
      })
      // Reload payments data when a payment is updated
      loadPayments()
    }

    const handlePaymentCreated = (data: PusherPaymentData) => {
      toast.success('New payment received', {
        description: `Student ${data.studentCode} made a payment of $${data.amount}`,
      })
      // Reload payments data when a new payment is created
      loadPayments()
    }

    channel.bind('payment-approved', handlePaymentUpdate)
    channel.bind('payment-rejected', handlePaymentUpdate)
    channel.bind('payment-created', handlePaymentCreated)

    return () => {
      channel.unbind('payment-approved', handlePaymentUpdate)
      channel.unbind('payment-rejected', handlePaymentUpdate)
      channel.unbind('payment-created', handlePaymentCreated)
      pusherClient.unsubscribe('finance-payments')
      pusherClient.disconnect()
    }
  }, [authorized, loadPayments])

  useEffect(() => { 
    loadFaculties() 
  }, [loadFaculties])

  useEffect(() => { 
    if (authorized) loadPayments() 
  }, [authorized, loadPayments])

  if (!authorized) {
    return (
      <AdminLayout>
        <div className="p-6 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Checking authorization...</p>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-slate-900 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Finance Dashboard
            </h1>
            <p className="text-slate-600 text-lg">Manage student payments and financial transactions</p>
          </div>
        </div>

        {/* Pending Approvals Alert */}
        {summary.pendingCount > 0 && (
          <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 shadow-lg">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 rounded-full">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-amber-900">
                      {summary.pendingCount} Payment{summary.pendingCount > 1 ? 's' : ''} Pending Review
                    </h3>
                    <p className="text-sm text-amber-700">
                      Students are waiting for payment approval to access their courses and semester materials.
                    </p>
                  </div>
                </div>
                <Button 
                  onClick={() => setStatus("PENDING")}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  View Pending Payments
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3 text-red-700">
                <XCircle className="h-5 w-5" />
                <div>
                  <p className="font-medium">{error}</p>
                  <p className="text-sm">Please check your connection and try again.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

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
                  <p className="text-sm font-medium text-green-700 mb-1">Approved</p>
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
                  <p className="text-sm font-medium text-red-700 mb-1">Rejected</p>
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
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Degree Type</label>
                <Select value={degree} onValueChange={(v) => setDegree(v as DegreeType | "all")}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="Select degree" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Degrees</SelectItem>
                    <SelectItem value="BACHELOR">Bachelor</SelectItem>
                    <SelectItem value="MASTER">Master</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Faculty</label>
                <Select value={faculty} onValueChange={setFaculty}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500 w-full">
                    <SelectValue placeholder="Select faculty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Faculties</SelectItem>
                    {faculties.filter(f => !f.degreeType || f.degreeType === degree).map((f) => (
                      <SelectItem key={f.id} value={f.id} className="truncate">
                        {f.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Semester</label>
                <Select value={semester} onValueChange={setSemester}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="Select semester" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Semesters</SelectItem>
                    {semesters.filter(s => s !== "all").map((s) => (
                      <SelectItem key={s} value={s}>Semester {s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Status</label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="border-slate-300 focus:border-blue-500">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="failed">Rejected</SelectItem>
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

            <div className="flex justify-between items-center mt-4 pt-4 border-t">
              <Button 
                onClick={loadPayments} 
                className="bg-green-600 hover:bg-green-700"
                disabled={loading}
              >
                {loading ? "Loading..." : "Refresh Data"}
              </Button>
              <div className="text-sm text-slate-600">
                Showing {rows.length} students
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payments Tables */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="bg-slate-50 rounded-t-lg border-b">
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Building className="h-5 w-5 text-blue-600" />
              </div>
              Student Payments by Faculty & Semester
              <Badge variant="secondary" className="ml-2 bg-blue-100 text-blue-700">
                {facultyGroups.length} faculties
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-slate-600 mt-2">Loading payments...</p>
              </div>
            ) : facultyGroups.length === 0 ? (
              <div className="text-center py-12">
                <GraduationCap className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-600 text-lg">No payment records found</p>
                <p className="text-slate-500 text-sm">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="p-6">
                <FacultySemesterTables 
                  facultyGroups={facultyGroups}
                  expandedFaculties={expandedFaculties}
                  onToggleFaculty={toggleFaculty}
                  onApproveClick={handleApproveClick}
                  onRejectClick={handleRejectClick}
                  printReceipt={printReceipt}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Approval Confirmation Modal */}
      <Dialog open={showApproveModal} onOpenChange={setShowApproveModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <CheckCircle className="h-6 w-6 text-green-600" />
              Confirm Payment Approval
            </DialogTitle>
            <DialogDescription>
              Please review the payment details before approving this transaction.
            </DialogDescription>
          </DialogHeader>
          
          {selectedTransaction && (
            <div className="space-y-6 py-4">
              {/* Student Information */}
              <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <User className="h-5 w-5 text-blue-600" />
                  Student Information
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-600">Student Code</label>
                    <p className="font-mono font-semibold">{selectedTransaction.studentCode}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-600">Student Name</label>
                    <p className="font-semibold">{selectedTransaction.studentName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-600">Degree Type</label>
                    <p className="font-semibold">{selectedTransaction.degreeType}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-600">Semester</label>
                    <p className="font-semibold">Semester {selectedTransaction.semester}</p>
                  </div>
                </div>
              </div>

              {/* Payment Details */}
              <div className="bg-blue-50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-blue-600" />
                  Payment Details
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-600">Payment Method</label>
                    <p className="font-semibold capitalize">{selectedTransaction.method}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-600">Amount</label>
                    <p className="font-bold text-green-600 text-lg">${selectedTransaction.amount?.toFixed(2) || '0.00'}</p>
                  </div>
                  {selectedTransaction.methodNumber && (
                    <div className="col-span-2">
                      <label className="text-sm font-medium text-slate-600">Payment Number</label>
                      <p className="font-mono font-semibold">{selectedTransaction.methodNumber}</p>
                    </div>
                  )}
                  {selectedTransaction.methodDisplayName && (
                    <div className="col-span-2">
                      <label className="text-sm font-medium text-slate-600">Display Name</label>
                      <p className="font-semibold">{selectedTransaction.methodDisplayName}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Transaction Info */}
              <div className="bg-yellow-50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-yellow-600" />
                  Transaction Information
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-600">Transaction ID</label>
                    <p className="font-mono text-sm">{selectedTransaction.id}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-600">Created Date</label>
                    <p className="font-semibold">{formatDate(selectedTransaction.createdAt)}</p>
                  </div>
                </div>
              </div>

              {/* Warning */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-800">Important Notice</p>
                    <p className="text-sm text-amber-700 mt-1">
                      Once approved, this payment will be marked as completed and the student&apos;s balance will be updated. 
                      This action cannot be undone.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => setShowApproveModal(false)}
              disabled={isProcessing}
            >
              Cancel
            </Button>
            {selectedTransaction && (
              <Button 
                variant="outline"
                onClick={() => printReceipt(selectedTransaction)}
                className="bg-blue-50 hover:bg-blue-100"
              >
                <Printer className="h-4 w-4 mr-2" />
                Print Receipt
              </Button>
            )}
            <Button 
              onClick={confirmApprove}
              disabled={isProcessing}
              className="bg-green-600 hover:bg-green-700"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Processing...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Approve Payment
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rejection Confirmation Modal */}
      <Dialog open={showRejectModal} onOpenChange={setShowRejectModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <XCircle className="h-5 w-5 text-red-600" />
              Confirm Payment Rejection
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to reject this payment? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          {selectedTransaction && (
            <div className="py-4 space-y-4">
              <div className="bg-red-50 rounded-lg p-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm font-medium text-slate-600">Student Code:</span>
                    <span className="font-mono font-semibold">{selectedTransaction.studentCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm font-medium text-slate-600">Student Name:</span>
                    <span className="font-semibold">{selectedTransaction.studentName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm font-medium text-slate-600">Amount:</span>
                    <span className="font-bold text-red-600">${selectedTransaction.amount?.toFixed(2) || '0.00'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm font-medium text-slate-600">Method:</span>
                    <span className="font-semibold capitalize">{selectedTransaction.method}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => setShowRejectModal(false)}
              disabled={isProcessing}
            >
              Cancel
            </Button>
            <Button 
              onClick={confirmReject}
              disabled={isProcessing}
              variant="destructive"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Processing...
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 mr-2" />
                  Reject Payment
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}

export default function FinancePaymentsPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN", "ADMIN"]}>
      <SuperadminPaymentsInner />
    </ProtectedRoute>
  )
}
