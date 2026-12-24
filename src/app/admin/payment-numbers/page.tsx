"use client"

import { useEffect, useState } from "react"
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
import { Plus, Edit, Trash2, Save, X, Smartphone, CreditCard, Building, Loader2 } from "lucide-react"

interface PaymentNumber {
  id: string
  type: "ZAAD" | "E_DAHAB" | "ACCOUNT"
  number: string
  displayName: string
  receiverName: string
  description?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const paymentMethodIcons = {
  "ZAAD": Smartphone,
  "E_DAHAB": Smartphone,
  "ACCOUNT": Building
} as const

const paymentMethodLabels = {
  "ZAAD": "Zaad",
  "E_DAHAB": "E-Dahab",
  "ACCOUNT": "Bank Account"
} as const

// Frontend form types
type FrontendPaymentMethodType = "zaad" | "edahab" | "account"

// Map frontend types to backend Prisma enum values
const paymentMethodTypeMap = {
  "zaad": "ZAAD",
  "edahab": "E_DAHAB", 
  "account": "ACCOUNT"
} as const

// Reverse map for UI components
const backendToFrontendTypeMap = {
  "ZAAD": "zaad",
  "E_DAHAB": "edahab", 
  "ACCOUNT": "account"
} as const

function PaymentNumbersInner() {
  const [paymentNumbers, setPaymentNumbers] = useState<PaymentNumber[]>([])
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<{
    type?: FrontendPaymentMethodType;
    number?: string;
    displayName?: string;
    receiverName?: string;
    description?: string;
    isActive?: boolean;
  }>({})
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createForm, setCreateForm] = useState({
    type: "zaad" as FrontendPaymentMethodType,
    number: "",
    displayName: "",
    receiverName: "The Unity University",
    description: "",
    isActive: true
  })
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const loadPaymentNumbers = async () => {
    setLoading(true)
    try {
      const res = await apiClient.get("/api/admin/payment-numbers")
      if (res.success && res.data) {
        setPaymentNumbers(res.data as PaymentNumber[])
      } else {
        setPaymentNumbers([])
        toast.error("Failed to load payment numbers")
      }
    } catch (error) {
      console.error("Failed to load payment numbers:", error)
      toast.error("Failed to load payment numbers")
      setPaymentNumbers([])
    } finally {
      setLoading(false)
    }
  }

  const validateForm = (form: { number?: string; displayName?: string; receiverName?: string }) => {
    if (!form.number?.trim()) {
      toast.error("Payment number is required")
      return false
    }
    if (!form.displayName?.trim()) {
      toast.error("Display name is required")
      return false
    }
    if (!form.receiverName?.trim()) {
      toast.error("Receiver name is required")
      return false
    }
    return true
  }

  const handleCreate = async () => {
    if (!validateForm(createForm)) return

    setActionLoading("create")
    try {
      const res = await apiClient.post("/api/admin/payment-numbers", {
        ...createForm,
        type: paymentMethodTypeMap[createForm.type]
      })
      if (res.success && res.data) {
        toast.success("Payment number created successfully")
        setCreateForm({
          type: "zaad",
          number: "",
          displayName: "",
          receiverName: "The Unity University",
          description: "",
          isActive: true
        })
        setShowCreateForm(false)
        loadPaymentNumbers()
      } else {
        toast.error(res.error?.message || "Failed to create payment number")
      }
    } catch (error) {
      console.error("Failed to create payment number:", error)
      toast.error("Failed to create payment number")
    } finally {
      setActionLoading(null)
    }
  }

  const handleUpdate = async (id: string) => {
    if (!validateForm(editForm)) return

    setActionLoading(id)
    try {
      const res = await apiClient.patch(`/api/admin/payment-numbers/${id}`, {
        ...editForm,
        type: editForm.type ? paymentMethodTypeMap[editForm.type] : undefined
      })
      if (res.success && res.data) {
        toast.success("Payment number updated successfully")
        setEditingId(null)
        setEditForm({})
        loadPaymentNumbers()
      } else {
        toast.error(res.error?.message || "Failed to update payment number")
      }
    } catch (error) {
      console.error("Failed to update payment number:", error)
      toast.error("Failed to update payment number")
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: string) => {
    toast("Delete this payment number?", {
      description: "This action cannot be undone.",
      action: {
        label: "Delete",
        onClick: async () => {
          setActionLoading(`delete-${id}`)
          try {
            const res = await apiClient.delete(`/api/admin/payment-numbers/${id}`)
            if (res.success) {
              toast.success("Payment number deleted successfully")
              loadPaymentNumbers()
            } else {
              toast.error(res.error?.message || "Failed to delete payment number")
            }
          } catch (error) {
            console.error("Failed to delete payment number:", error)
            toast.error("Failed to delete payment number")
          } finally {
            setActionLoading(null)
          }
        }
      }
    })
  }

  const startEdit = (paymentNumber: PaymentNumber) => {
    setEditingId(paymentNumber.id)
    setEditForm({
      type: backendToFrontendTypeMap[paymentNumber.type],
      number: paymentNumber.number,
      displayName: paymentNumber.displayName,
      receiverName: paymentNumber.receiverName,
      description: paymentNumber.description,
      isActive: paymentNumber.isActive
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditForm({})
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setCreateForm({
      type: "zaad",
      number: "",
      displayName: "",
      receiverName: "The Unity University",
      description: "",
      isActive: true
    })
  }

  useEffect(() => {
    loadPaymentNumbers()
  }, [])

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Payment Numbers
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg">
            Manage official payment numbers for students
          </p>
        </div>
        <Button 
          onClick={() => setShowCreateForm(true)}
          className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
          disabled={loading}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Payment Number
        </Button>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <Card className="border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20">
          <CardHeader className="pb-4">
            <CardTitle className="text-blue-900 dark:text-blue-100 flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Create New Payment Number
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Payment Method *
                </label>
                <Select
                  value={createForm.type}
                  onValueChange={(value) => setCreateForm({ ...createForm, type: value as FrontendPaymentMethodType })}
                >
                  <SelectTrigger className="dark:border-gray-600 dark:bg-gray-800">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="dark:bg-gray-800 dark:border-gray-600">
                    <SelectItem value="zaad" className="dark:hover:bg-gray-700">Zaad</SelectItem>
                    <SelectItem value="edahab" className="dark:hover:bg-gray-700">E-Dahab</SelectItem>
                    <SelectItem value="account" className="dark:hover:bg-gray-700">Bank Account</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Number *
                </label>
                <Input
                  placeholder="0615XXXXXX"
                  value={createForm.number}
                  onChange={(e) => setCreateForm({ ...createForm, number: e.target.value })}
                  className="dark:border-gray-600 dark:bg-gray-800"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Display Name *
                </label>
                <Input
                  placeholder="University Treasury"
                  value={createForm.displayName}
                  onChange={(e) => setCreateForm({ ...createForm, displayName: e.target.value })}
                  className="dark:border-gray-600 dark:bg-gray-800"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Receiver Name *
                </label>
                <Input
                  placeholder="The Unity University"
                  value={createForm.receiverName}
                  onChange={(e) => setCreateForm({ ...createForm, receiverName: e.target.value })}
                  className="dark:border-gray-600 dark:bg-gray-800"
                />
              </div>
              <div className="md:col-span-2 space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Description (Optional)
                </label>
                <Input
                  placeholder="Main university payment number"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="dark:border-gray-600 dark:bg-gray-800"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button 
                onClick={handleCreate}
                disabled={actionLoading === "create"}
                className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
              >
                {actionLoading === "create" ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Create Payment Number
              </Button>
              <Button 
                onClick={cancelCreate}
                variant="outline"
                disabled={actionLoading === "create"}
                className="dark:border-gray-600 dark:hover:bg-gray-700"
              >
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment Numbers List */}
      <Card className="dark:border-gray-700 dark:bg-gray-900/50">
        <CardHeader>
          <CardTitle className="text-gray-900 dark:text-white">
            Official Payment Numbers
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-500 mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">Loading payment numbers...</p>
            </div>
          )}
          
          {!loading && paymentNumbers.length === 0 && (
            <div className="text-center py-12 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
              <CreditCard className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-600 dark:text-gray-400 text-lg mb-2">No payment numbers found</p>
              <p className="text-sm text-gray-500 dark:text-gray-500 mb-4">
                Get started by creating your first payment number
              </p>
              <Button 
                onClick={() => setShowCreateForm(true)}
                className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Payment Number
              </Button>
            </div>
          )}

          {!loading && paymentNumbers.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <Table>
                <TableHeader className="bg-gray-50 dark:bg-gray-800/50">
                  <TableRow className="hover:bg-transparent dark:hover:bg-transparent">
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Method</TableHead>
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Number</TableHead>
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Display Name</TableHead>
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Receiver</TableHead>
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Description</TableHead>
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Status</TableHead>
                    <TableHead className="font-semibold text-gray-900 dark:text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentNumbers.map((paymentNumber) => {
                    const Icon = paymentMethodIcons[paymentNumber.type]
                    const isEditing = editingId === paymentNumber.id
                    const isActionLoading = actionLoading === paymentNumber.id
                    const isDeleteLoading = actionLoading === `delete-${paymentNumber.id}`

                    return (
                      <TableRow 
                        key={paymentNumber.id} 
                        className="border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/30"
                      >
                        <TableCell>
                          {isEditing ? (
                            <Select
                              value={editForm.type}
                              onValueChange={(value) => setEditForm({ ...editForm, type: value as FrontendPaymentMethodType })}
                            >
                              <SelectTrigger className="w-full dark:border-gray-600 dark:bg-gray-800">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="dark:bg-gray-800 dark:border-gray-600">
                                <SelectItem value="zaad" className="dark:hover:bg-gray-700">Zaad</SelectItem>
                                <SelectItem value="edahab" className="dark:hover:bg-gray-700">E-Dahab</SelectItem>
                                <SelectItem value="account" className="dark:hover:bg-gray-700">Bank Account</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                              <span className="text-gray-900 dark:text-white">
                                {paymentMethodLabels[paymentNumber.type]}
                              </span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-mono">
                          {isEditing ? (
                            <Input
                              value={editForm.number || ""}
                              onChange={(e) => setEditForm({ ...editForm, number: e.target.value })}
                              className="font-mono dark:border-gray-600 dark:bg-gray-800"
                            />
                          ) : (
                            <span className="text-gray-900 dark:text-white">
                              {paymentNumber.number}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={editForm.displayName || ""}
                              onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                              className="dark:border-gray-600 dark:bg-gray-800"
                            />
                          ) : (
                            <span className="text-gray-900 dark:text-white">
                              {paymentNumber.displayName}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={editForm.receiverName || ""}
                              onChange={(e) => setEditForm({ ...editForm, receiverName: e.target.value })}
                              className="dark:border-gray-600 dark:bg-gray-800"
                            />
                          ) : (
                            <span className="text-gray-900 dark:text-white">
                              {paymentNumber.receiverName}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={editForm.description || ""}
                              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                              placeholder="Optional description"
                              className="dark:border-gray-600 dark:bg-gray-800"
                            />
                          ) : (
                            <span className="text-gray-600 dark:text-gray-400">
                              {paymentNumber.description || "—"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Select
                              value={editForm.isActive ? "true" : "false"}
                              onValueChange={(value) => setEditForm({ ...editForm, isActive: value === "true" })}
                            >
                              <SelectTrigger className="dark:border-gray-600 dark:bg-gray-800">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="dark:bg-gray-800 dark:border-gray-600">
                                <SelectItem value="true" className="dark:hover:bg-gray-700">Active</SelectItem>
                                <SelectItem value="false" className="dark:hover:bg-gray-700">Inactive</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge 
                              variant={paymentNumber.isActive ? "default" : "secondary"}
                              className={paymentNumber.isActive 
                                ? "bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-400" 
                                : "bg-gray-100 text-gray-800 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-400"
                              }
                            >
                              {paymentNumber.isActive ? "Active" : "Inactive"}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleUpdate(paymentNumber.id)}
                                disabled={isActionLoading}
                                className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                              >
                                {isActionLoading ? (
                                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                ) : (
                                  <Save className="h-3 w-3 mr-1" />
                                )}
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={cancelEdit}
                                disabled={isActionLoading}
                                className="dark:border-gray-600 dark:hover:bg-gray-700"
                              >
                                <X className="h-3 w-3 mr-1" />
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => startEdit(paymentNumber)}
                                disabled={isActionLoading || isDeleteLoading}
                                className="dark:border-gray-600 dark:hover:bg-gray-700 dark:text-white"
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDelete(paymentNumber.id)}
                                disabled={isActionLoading || isDeleteLoading}
                              >
                                {isDeleteLoading ? (
                                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3 mr-1" />
                                )}
                                Delete
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function PaymentNumbersPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminLayout>
        <PaymentNumbersInner />
      </AdminLayout>
    </ProtectedRoute>
  )
}
