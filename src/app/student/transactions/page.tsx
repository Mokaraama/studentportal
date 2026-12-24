"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/api/client"
import { useEffect, useState } from "react"
import { FileText, ArrowLeft } from "lucide-react"

type Payment = { id: string; amount: number; balance?: number | null; currency: string; method: string; status: string; date: string; metadata?: { semester?: number } }

export default function StudentTransactionsPage() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [page, setPage] = useState(1)
  const [pageSize] = useState(20)
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    const run = async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      const res = await apiClient.get(`/api/student/payments/history?${qs.toString()}`)
      if (res.success && res.data) {
        const d = res.data as { payments: Payment[]; totalCount: number }
        setPayments(d.payments || [])
        setTotalCount(d.totalCount || 0)
      }
    }
    void run()
  }, [page, pageSize])

  const hasNext = page * pageSize < totalCount
  const hasPrev = page > 1

  return (
    <ProtectedRoute allowedRoles={["STUDENT"]}>
      <StudentLayout>
        <div className="p-4 md:p-6 space-y-6 min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Transaction History</h1>
            <Button variant="outline" onClick={() => history.back()} className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </div>

          <Card className="border-0 shadow-lg">
            <CardHeader className="bg-slate-50 rounded-t-lg">
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Your Payments
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {payments.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <FileText className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-lg">No transactions yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0 z-10">
                        <TableHead className="font-semibold">Txn ID</TableHead>
                        <TableHead className="font-semibold">Date & Time</TableHead>
                        <TableHead className="font-semibold">Semester</TableHead>
                        <TableHead className="font-semibold">Method</TableHead>
                        <TableHead className="font-semibold">Amount</TableHead>
                        <TableHead className="font-semibold">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map(p => (
                        <TableRow key={p.id} className="hover:bg-slate-50/50">
                          <TableCell className="font-mono text-xs">{p.id.slice(0,8)}…</TableCell>
                          <TableCell className="font-medium">
                            {new Date(p.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </TableCell>
                          <TableCell>{p.metadata?.semester ? `Semester ${p.metadata.semester}` : "—"}</TableCell>
                          <TableCell>{p.method}</TableCell>
                          <TableCell className="font-semibold text-green-600">${p.amount.toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge variant={p.status === 'success' ? 'default' : p.status === 'pending' ? 'secondary' : 'destructive'}>
                              {p.status === 'success' ? 'Approved' : p.status === 'pending' ? 'Pending' : 'Failed'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <Button disabled={!hasPrev} onClick={() => setPage(p => Math.max(1, p - 1))} variant="outline">Previous</Button>
            <div className="text-sm text-slate-600">Page {page}</div>
            <Button disabled={!hasNext} onClick={() => setPage(p => p + 1)} className="bg-blue-600 hover:bg-blue-700">Next</Button>
          </div>
        </div>
      </StudentLayout>
    </ProtectedRoute>
  )
}
