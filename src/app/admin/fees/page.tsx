"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { toast } from "sonner"
import { useEffect, useMemo, useState, useCallback } from "react"
import { apiClient } from "@/lib/api/client"
import type { DegreeType } from "@prisma/client"
import { DollarSign, Settings2, Trash2, Save, Building, GraduationCap } from "lucide-react"

type Faculty = { id: string; code: string; name: string; displayName: string; degreeType?: DegreeType }
type FeeEntry = { id: string; degreeType: DegreeType; faculty?: string | null; semester: number; amountCents: number }

export default function AdminFeesPage() {
  const [degree, setDegree] = useState<DegreeType>("BACHELOR")
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [faculty, setFaculty] = useState<string>("")
  const semesters = useMemo(() => degree === "BACHELOR" ? Array.from({ length: 9 }, (_, i) => i + 1) : Array.from({ length: 4 }, (_, i) => i + 1), [degree])
  const [semester, setSemester] = useState<number>(1)
  const [amountUSD, setAmountUSD] = useState<string>("500")
  const [fees, setFees] = useState<FeeEntry[]>([])

  const loadFaculties = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/admin/faculties?degree=${degree}`)
      if (res.success && res.data) {
        setFaculties(res.data as Faculty[])
        if (!faculty && (res.data as Faculty[]).length > 0) setFaculty((res.data as Faculty[])[0].code)
      }
    } catch {
      toast.error("Failed to load faculties")
    }
  }, [degree, faculty])

  const loadFees = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/admin/semester-fees`)
      if (res.success && res.data) setFees(res.data as FeeEntry[])
    } catch {
      toast.error("Failed to load fees")
    }
  }, [])

  const saveFee = async () => {
    const cents = Math.round(Number(amountUSD) * 100)
    if (!cents || cents <= 0) { toast.error("Enter a valid amount") ; return }
    try {
      const res = await apiClient.post(`/api/admin/semester-fees`, { degreeType: degree, faculty: faculty || null, semester, amountCents: cents })
      if (res.success && res.data) {
        toast.success("Fee saved")
        await loadFees()
      } else {
        toast.error("Failed to save fee")
      }
    } catch {
      toast.error("Failed to save fee")
    }
  }

  const removeFee = async (id: string) => {
    try {
      const res = await apiClient.delete(`/api/admin/semester-fees?id=${encodeURIComponent(id)}`)
      if (res.success) { toast.success("Fee removed") ; await loadFees() } else { toast.error("Removal failed") }
    } catch { toast.error("Removal failed") }
  }

  useEffect(() => { loadFaculties() }, [loadFaculties])
  useEffect(() => { loadFees() }, [loadFees])

  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminLayout>
        <div className="p-6 space-y-6">
          <div className="flex items-center gap-3">
            <Settings2 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Semester Fee Management</h1>
          </div>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><GraduationCap className="h-5 w-5" /> Configure Fee</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium">Degree Type</label>
                <Select value={degree} onValueChange={(v) => setDegree(v as DegreeType)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BACHELOR">Bachelor</SelectItem>
                    <SelectItem value="MASTER">Master</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Faculty</label>
                <Select value={faculty} onValueChange={setFaculty}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {faculties.filter(f => f.degreeType ? f.degreeType === degree : true).map(f => (
                      <SelectItem key={f.id} value={f.code}><div className="flex items-center gap-2"><Building className="h-4 w-4" />{f.displayName}</div></SelectItem>
                    ))}
                    <SelectItem value="">All Faculties</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Semester</label>
                <Select value={String(semester)} onValueChange={(v) => setSemester(Number(v))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {semesters.map(s => (<SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Fee Amount (USD)</label>
                <div className="relative">
                  <DollarSign className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input value={amountUSD} onChange={(e) => setAmountUSD(e.target.value)} className="pl-8" />
                </div>
              </div>
              <div className="md:col-span-4">
                <Button onClick={saveFee} className="gap-2"><Save className="h-4 w-4" /> Save Fee</Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>Assigned Fees</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead>Degree</TableHead>
                      <TableHead>Faculty</TableHead>
                      <TableHead>Semester</TableHead>
                      <TableHead className="text-right">Amount (USD)</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fees.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No fees assigned</TableCell></TableRow>
                    ) : fees.map(f => (
                      <TableRow key={f.id}>
                        <TableCell>{f.degreeType}</TableCell>
                        <TableCell>{f.faculty || "All"}</TableCell>
                        <TableCell>{f.semester}</TableCell>
                        <TableCell className="text-right">${(f.amountCents/100).toFixed(2)}</TableCell>
                        <TableCell>
                          <Button variant="destructive" size="sm" className="gap-1" onClick={() => removeFee(f.id)}>
                            <Trash2 className="h-4 w-4" /> Remove
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    </ProtectedRoute>
  )
}
