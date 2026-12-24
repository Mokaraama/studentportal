"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { useMemo, useState, useEffect } from "react"
import { apiClient } from "@/lib/api/client"
import { Wallet, FileText, CreditCard, Smartphone, Banknote, CheckCircle, ArrowRight, Calendar, DollarSign, Shield, Hash, AlertTriangle, Info } from "lucide-react"
import { loadStripe } from "@stripe/stripe-js"
import { Elements } from "@stripe/react-stripe-js"
import {
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js"
import { useDispatch } from "react-redux"
import { payBillByStripe, reset } from "@/redux/slices/paymentSlice"
import { AppDispatch } from "@/redux/store"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { useRef } from "react"

// Initialize Stripe outside of component to avoid recreating on every render
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

type InitData = {
  student: { code: string; name: string; degreeType: string }
  phoneNumber: string | null
  currentBalance: number
  semesters: { semester: number; paidAmount: number; remaining: number; isFullyPaid: boolean }[]
  isPinSet: boolean
}
type PaymentIntentResponse = { clientSecret: string }
type HistoryItem = { id: string; amount: number; balance?: number | null; currency: string; method: string; status: string; date: string; metadata?: { semester?: number; txnRef?: string } }
type OfficialPaymentNumber = {
  id: string
  type: "ZAAD" | "E_DAHAB" | "ACCOUNT"
  number: string
  displayName: string
  receiverName: string
  description?: string
}

// Student payment page - no finance team access control needed
// This page is for students to pay their semester fees

// Create the StripePaymentForm component
function StripePaymentForm({ 
  amount, 
  studentCode, 
  studentName, 
  semester,
  pin,
  onSuccess 
}: {
  amount: number
  studentCode: string
  studentName: string
  semester: number
  pin: string
  onSuccess: () => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const dispatch = useDispatch<AppDispatch>()
  const [processing, setProcessing] = useState(false)

  const handleSubmit = async () => {
    // Validate fields
    if (!amount || amount <= 0) {
      toast.error("Please enter a valid payment amount")
      return
    }

    if (!stripe || !elements) {
      toast.error("Payment system not ready")
      return
    }

    if (!pin || !/^[0-9]{4}$/.test(pin.trim())) {
      toast.error("Payment PIN is required")
      return
    }

    setProcessing(true)
    
    try {
      const res = await dispatch(payBillByStripe({
        amount: amount.toString(),
        studentCode,
        studentName,
        method: "card",
        semester,
        pin: pin,
      })) 

      const data = res.payload as PaymentIntentResponse

      if (data?.clientSecret) {
        const cardNumber = elements.getElement(CardNumberElement)
        if (!cardNumber) { 
          toast.error("Card element not found") 
          setProcessing(false)
          return 
        }

        const { error, paymentIntent } = await stripe.confirmCardPayment(data.clientSecret, { 
          payment_method: { card: cardNumber } 
        })

        if (error) {
          toast.error(error.message || "Payment failed")
        } else if (paymentIntent?.status === "succeeded") {
          toast.success("Payment successful! You will receive a confirmation notification shortly.")
          dispatch(reset())
          onSuccess()
        }
      } else {
        toast.error("Failed to create card payment")
      }
    } catch (error) {
      toast.error("Payment failed")
      console.error("Stripe payment error:", error)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 px-4">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-slate-900 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-3">
          Semester Fee Payment
        </h1>
        <p className="text-slate-600 text-lg">Complete your semester fee payment securely and conveniently</p>
      </div>
    
      {/* Payment Summary Card */}
      <Card className="border-0 shadow-lg bg-gradient-to-r from-blue-50 to-purple-50/30">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-3 text-xl">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Wallet className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <div className="text-slate-900 font-semibold">Payment Summary</div>
              <div className="text-sm text-slate-500">Complete your payment securely</div>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-4 rounded-xl border border-blue-100">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Amount:</span>
                <span className="font-semibold text-lg text-blue-600">${amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Semester:</span>
                <span className="font-semibold text-slate-800">Semester {semester}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Student:</span>
                <span className="font-semibold text-slate-800 truncate max-w-[200px]">{studentName}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    
      {/* Card Details Section */}
      <Card className="border-0 shadow-lg bg-white">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-3 text-xl">
            <div className="p-2 bg-green-100 rounded-lg">
              <CreditCard className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <div className="text-slate-900 font-semibold">Card Details</div>
              <div className="text-sm text-slate-500">Enter your card information securely</div>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <label className="text-sm font-medium text-slate-700">
              <CreditCard className="h-4 w-4 text-blue-600" />
              Card Number
            </label>
            <div className="border-2 border-slate-200 rounded-xl p-4 transition-all hover:border-blue-300 focus-within:border-blue-500 bg-white shadow-sm">
              <CardNumberElement className="w-full outline-none text-slate-800 text-lg" />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <label className="text-sm font-medium text-slate-700">Expiry Date</label>
              <div className="border-2 border-slate-200 rounded-xl p-4 transition-all hover:border-blue-300 focus-within:border-blue-500 bg-white shadow-sm">
                <CardExpiryElement className="w-full outline-none text-slate-800 text-lg" />
              </div>
            </div>
            <div className="space-y-4">
              <label className="text-sm font-medium text-slate-700">CVC</label>
              <div className="border-2 border-slate-200 rounded-xl p-4 transition-all hover:border-blue-300 focus-within:border-blue-500 bg-white shadow-sm">
                <CardCvcElement className="w-full outline-none text-slate-800 text-lg" />
              </div>
            </div>
          </div>

          <Button 
            onClick={handleSubmit} 
            disabled={processing}
            className="w-full py-6 text-lg font-semibold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-lg hover-shadow-xl"
            size="lg"
          >
            {processing ? (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing Payment...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                Pay ${amount.toFixed(2)}
              </div>
            )}
          </Button>
          
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            <Shield className="h-3 w-3" />
            Your payment is secure and encrypted
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// PIN Setup Modal Component
function PinSetupModal({ 
  open, 
  onOpenChange, 
  onSetPin,
  isProcessing 
}: { 
  open: boolean, 
  onOpenChange: (open: boolean) => void,
  onSetPin: (pin: string, confirmPin: string) => void,
  isProcessing: boolean 
}) {
  const [pin, setPin] = useState(["", "", "", ""])
  const [confirmPin, setConfirmPin] = useState(["", "", "", ""])
  const [pinError, setPinError] = useState("")
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const confirmPinInputRefs = useRef<(HTMLInputElement | null)[]>([])

  const handlePinChange = (value: string, index: number, isConfirm: boolean) => {
    if (!/^\d*$/.test(value)) return
    
    if (isConfirm) {
      const newPin = [...confirmPin]
      newPin[index] = value
      setConfirmPin(newPin)
      if (value && index < 3) {
        confirmPinInputRefs.current[index + 1]?.focus()
      }
    } else {
      const newPin = [...pin]
      newPin[index] = value
      setPin(newPin)
      if (value && index < 3) {
        pinInputRefs.current[index + 1]?.focus()
      }
    }
    setPinError("")
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number, isConfirm: boolean) => {
    if (e.key === 'Backspace') {
      if (isConfirm) {
        if (!confirmPin[index] && index > 0) {
          const newPin = [...confirmPin]
          newPin[index - 1] = ""
          setConfirmPin(newPin)
          confirmPinInputRefs.current[index - 1]?.focus()
        }
      } else {
        if (!pin[index] && index > 0) {
          const newPin = [...pin]
          newPin[index - 1] = ""
          setPin(newPin)
          pinInputRefs.current[index - 1]?.focus()
        }
      }
    }
  }

  const handleSubmit = () => {
    const pinString = pin.join("")
    const confirmPinString = confirmPin.join("")
    
    if (pinString.length !== 4 || confirmPinString.length !== 4) {
      setPinError("Please enter complete 4-digit PINs")
      return
    }
    
    if (pinString !== confirmPinString) {
      setPinError("PINs do not match")
      return
    }
    
    onSetPin(pinString, confirmPinString)
  }

  useEffect(() => {
    if (open) {
      setPin(["", "", "", ""])
      setConfirmPin(["", "", "", ""])
      setPinError("")
      setTimeout(() => pinInputRefs.current[0]?.focus(), 100)
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Set Payment PIN</DialogTitle>
          <DialogDescription>
            Create a 4-digit PIN to secure your payments. You&apos;ll need this PIN for every payment.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Enter PIN</label>
            <div className="flex gap-2 justify-center">
              {pin.map((digit, index) => (
                <Input
                  key={index}
                  ref={(el) => { pinInputRefs.current[index] = el }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handlePinChange(e.target.value, index, false)}
                  onKeyDown={(e) => handleKeyDown(e, index, false)}
                  className="w-12 h-12 text-center text-xl font-semibold"
                  disabled={isProcessing}
                />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Confirm PIN</label>
            <div className="flex gap-2 justify-center">
              {confirmPin.map((digit, index) => (
                <Input
                  key={index}
                  ref={(el) => { confirmPinInputRefs.current[index] = el }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handlePinChange(e.target.value, index, true)}
                  onKeyDown={(e) => handleKeyDown(e, index, true)}
                  className="w-12 h-12 text-center text-xl font-semibold"
                  disabled={isProcessing}
                />
              ))}
            </div>
          </div>
          {pinError && (
            <p className="text-sm text-red-600 text-center">{pinError}</p>
          )}
          <Button
            onClick={handleSubmit}
            disabled={isProcessing || pin.join("").length !== 4 || confirmPin.join("").length !== 4}
            className="w-full"
          >
            {isProcessing ? "Setting PIN..." : "Set PIN"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Phone Setup Modal Component
function PhoneSetupModal({ 
  open,
  onOpenChange,
  defaultPhone,
  onConfirm,
  isProcessing
}: {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  defaultPhone: string,
  onConfirm: (phone: string) => void,
  isProcessing: boolean
}) {
  const [phone, setPhone] = useState(defaultPhone || "")

  useEffect(() => {
    if (open) {
      setPhone(defaultPhone || "")
    }
  }, [open, defaultPhone])

  const handleSubmit = () => {
    onConfirm(phone)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Confirm Phone Number</DialogTitle>
          <DialogDescription>
            Please confirm your phone number used for login. This will be linked to your payments.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Phone Number</label>
            <Input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={isProcessing}
            />
          </div>
          <Button
            onClick={handleSubmit}
            disabled={isProcessing || !phone.trim()}
            className="w-full"
          >
            {isProcessing ? "Saving..." : "Confirm Phone"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// PIN Verification Modal Component
function PinVerificationModal({ 
  open, 
  onOpenChange, 
  onVerify,
  isProcessing 
}: { 
  open: boolean, 
  onOpenChange: (open: boolean) => void,
  onVerify: (pin: string) => void,
  isProcessing: boolean 
}) {
  const [pin, setPin] = useState(["", "", "", ""])
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([])

  const handlePinChange = (value: string, index: number) => {
    if (!/^\d*$/.test(value)) return
    
    const newPin = [...pin]
    newPin[index] = value
    setPin(newPin)
    
    if (value && index < 3) {
      pinInputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      const newPin = [...pin]
      newPin[index - 1] = ""
      setPin(newPin)
      pinInputRefs.current[index - 1]?.focus()
    }
  }

  const handleSubmit = () => {
    const pinString = pin.join("")
    if (pinString.length === 4) {
      onVerify(pinString)
    }
  }

  useEffect(() => {
    if (open) {
      setPin(["", "", "", ""])
      setTimeout(() => pinInputRefs.current[0]?.focus(), 100)
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enter Payment PIN</DialogTitle>
          <DialogDescription>
            Please enter your 4-digit payment PIN to confirm this transaction.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex gap-2 justify-center">
            {pin.map((digit, index) => (
              <Input
                key={index}
                ref={(el) => { pinInputRefs.current[index] = el }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handlePinChange(e.target.value, index)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                className="w-12 h-12 text-center text-xl font-semibold"
                disabled={isProcessing}
              />
            ))}
          </div>
          <Button
            onClick={handleSubmit}
            disabled={isProcessing || pin.join("").length !== 4}
            className="w-full"
          >
            {isProcessing ? "Verifying..." : "Verify PIN"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Main Payment Content Component
function PaymentContent() {
  const [isProcessing, setIsProcessing] = useState(false)
  const [validated, setValidated] = useState(false)
  const [selectedPaymentNumber, setSelectedPaymentNumber] = useState<string>("")
  const [pendingPaymentPin, setPendingPaymentPin] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [showStripeForm, setShowStripeForm] = useState(false)
  const [showConfirmationModal, setShowConfirmationModal] = useState(false)
  const [showPinModal, setShowPinModal] = useState(false)
  const [showPinSetupModal, setShowPinSetupModal] = useState(false)
  const [showPhoneModal, setShowPhoneModal] = useState(false)
  const [loginPhone, setLoginPhone] = useState<string | null>(null)
  const [isPinSet, setIsPinSet] = useState<boolean | null>(null) // null = checking, true = set, false = not set
  const [semester, setSemester] = useState<string>("")
  const [amount, setAmount] = useState<string>("")
  const [method, setMethod] = useState<string>("")
  const [officialPaymentNumbers, setOfficialPaymentNumbers] = useState<OfficialPaymentNumber[]>([])
  const [initData, setInitData] = useState<InitData | null>(null)

  // Process payment after PIN verification
  const processPayment = async (pin: string) => {
    if (!semester || !amount || !method) {
      toast.error("Invalid payment details")
      return
    }

    if (!initData?.student.code) {
      toast.error("Student information not available")
      return   
    }

    try {
      if (method === 'stripe') {
        // For Stripe, the PIN is already verified, proceed to payment
        setShowConfirmationModal(false)
        setShowStripeForm(true)
        return
      }

      // For manual payments, verify PIN and submit payment
      if (!selectedPaymentNumber) {
        toast.error("Please select a payment number")
        return
      }

      const selectedNumber = officialPaymentNumbers.find(n => n.id === selectedPaymentNumber)
      if (!selectedNumber) {
        toast.error("Invalid payment number selected")
        return
      }

      const methodType = method === 'zaad' ? 'zaad' : method === 'edahab' ? 'edahab' : 'account'
      
      const response = await apiClient.post('/api/student/payments/pay', {
        amount: Number(amount),
        semester: Number(semester),
        method: methodType,
        paymentMethodId: selectedPaymentNumber,
        methodType: selectedNumber.type,
        pin: pin
      })

      if (!response.success) {
        const errorCode = response.error?.code
        if (errorCode === 'PIN_NOT_SET') {
          setIsPinSet(false)
          setShowPinModal(false)
          setShowPinSetupModal(true)
          throw new Error('Payment PIN not set. Please set your PIN first.')
        }
        throw new Error(response.error?.message || 'Payment failed')
      }

      toast.success("Payment submitted successfully! You will receive a notification once it's verified by administration.")
      
      // Refresh payment data
      await fetchPaymentData()
      
      // Reset form
      setSemester("")
      setAmount("")
      setMethod("")
      setSelectedPaymentNumber("")
      setShowConfirmationModal(false)
      
    } catch (error) {
      console.error('Payment processing failed:', error)
      const errorMessage = error instanceof Error ? error.message : 'Payment failed. Please try again.'
      throw new Error(errorMessage)
    }
  }

  // Check if PIN is set (non-blocking)
  const checkPinStatus = async () => {
    // PIN status will be determined when user tries to make payment
    // We'll show setup modal if payment fails with PIN_NOT_SET
    setIsPinSet(true) // Assume set initially, will be corrected on payment attempt
  }

  // Load or refresh payment data (non-blocking - never blocks page render)
  const fetchPaymentData = async () => {
    try {
      setLoading(true)
      type HistoryPayment = {
        id: string
        amount: number
        balance: number | null
        method: string | null
        status: 'success' | 'pending' | 'failed'
        date: string
        metadata?: { semester?: number | null }
      }
      type HistoryResponse = {
        student: { studentCode: string; name: string }
        currentBalance: number
        payments: HistoryPayment[]
        summary: { totalAmount: number; lastPaidAt: string | null; lastStatus: string | null }
        page: number
        pageSize: number
        totalCount: number
      }

      const [initRes, historyRes] = await Promise.all([
        apiClient.get<InitData>('/api/student/payments/init'),
        apiClient.get<HistoryResponse>('/api/student/payments/history?pageSize=50')
      ])

      if (initRes.success && initRes.data) {
        setInitData(initRes.data)
        setIsPinSet(initRes.data.isPinSet)
        if (!initRes.data.phoneNumber) {
          try {
            const profRes = await apiClient.get<{ user?: { phone?: string } }>(
              '/api/student/profile'
            )
            if (profRes.success && profRes.data?.user?.phone) {
              setLoginPhone(profRes.data.user.phone)
            }
          } catch {}
          setShowPhoneModal(true)
        } else if (!initRes.data.isPinSet) {
          setShowPinSetupModal(true)
        }
        setValidated(true)
      } else {
        setValidated(true)
        try {
          const profRes = await apiClient.get<{ currentSemester?: number; user?: { phone?: string }; name?: string; studentCode?: string; }>(
            '/api/student/profile'
          )
          if (profRes.success && profRes.data) {
            const prof = profRes.data
            const degTypeRes = await apiClient.get<InitData>('/api/student/payments/init')
            const degreeType = degTypeRes.success && degTypeRes.data ? degTypeRes.data.student.degreeType : 'BACHELOR'
            const max = degreeType === 'MASTER' ? 5 : 9
            const semesters = Array.from({ length: max }, (_, i) => ({ semester: i + 1, paidAmount: 0, remaining: 500, isFullyPaid: false }))
            setInitData({
              student: { code: prof.studentCode || '', name: prof.name || '', degreeType: degreeType },
              phoneNumber: prof.user?.phone || null,
              currentBalance: 0,
              semesters,
              isPinSet: false,
            })
            setIsPinSet(false)
            setShowPinSetupModal(true)
          }
        } catch {
          // ignore
        }
      }
      
      if (historyRes.success && historyRes.data?.payments) {
        const payments = historyRes.data.payments
        setHistory(payments.map((p: HistoryPayment) => ({
          id: p.id,
          amount: p.amount,
          balance: p.balance,
          currency: 'USD',
          method: p.method || 'Unknown',
          status: p.status,
          date: p.date,
          metadata: { semester: p.metadata?.semester ?? undefined }
        })))
      }
    } catch (error) {
      console.error('Failed to fetch payment data:', error)
      // Don't show error toast - just continue with empty state
      setValidated(true) // Always allow page to render
    } finally {
      setLoading(false)
    }
  }

  // Fetch official payment numbers when method changes
  useEffect(() => {
    const fetchPaymentNumbers = async () => {
      if (!method || method === 'stripe') {
        setOfficialPaymentNumbers([])
        return
      }
      
      try {
        const methodType = method === 'zaad' ? 'ZAAD' : method === 'edahab' ? 'E_DAHAB' : 'ACCOUNT'
        const res = await apiClient.get<OfficialPaymentNumber[]>(`/api/student/payment-numbers?type=${methodType}`)
        if (res.success && res.data) {
          setOfficialPaymentNumbers(res.data)
          if (!selectedPaymentNumber && res.data.length > 0) {
            setSelectedPaymentNumber(res.data[0].id)
          }
        }
      } catch (error) {
        console.error('Failed to fetch payment numbers:', error)
        setOfficialPaymentNumbers([])
      }
    }
    
    fetchPaymentNumbers()
  }, [method, selectedPaymentNumber])

  const getMethodIcon = (m: string) => {
    switch (m) {
      case 'stripe':
        return <CreditCard className="h-5 w-5" />
      case 'zaad':
      case 'e_dahab':
      case 'edahab':
        return <Smartphone className="h-5 w-5" />
      case 'cash':
      default:
        return <Banknote className="h-5 w-5" />
    }
  }

  const handleStripePayment = async () => {
    setShowConfirmationModal(true)
  }

  const handleManualPayment = async () => {
    setShowConfirmationModal(true)
  }

  const confirmPayment = async () => {
    if (!amount || !semester || !method) {
      toast.error('Please fill all payment details')
      return
    }

    // Validate manual payment requirements
    if (method !== 'stripe' && !selectedPaymentNumber) {
      toast.error('Please select a payment number')
      return
    }

    // Always show PIN modal first for all payment types
    setShowConfirmationModal(false)
    setShowPinModal(true)
  }

  // Verify PIN and process payment
  const verifyPin = async (enteredPin: string) => {
    if (enteredPin.length !== 4) {
      toast.error("Please enter a 4-digit PIN")
      return
    }
    
    setIsProcessing(true)
    
    try {
      if (method === 'stripe') {
        // For Stripe, store PIN and proceed to Stripe form
        setPendingPaymentPin(enteredPin)
        setShowPinModal(false)
        setShowStripeForm(true)
      } else {
        // For manual payments, process immediately with PIN
        await processPayment(enteredPin)
        setShowPinModal(false)
      }
    } catch (error) {
      console.error('Payment processing failed:', error)
      const errorMessage = error instanceof Error ? error.message : 'Payment failed. Please try again.'
      toast.error(errorMessage)
    } finally {
      setIsProcessing(false)
    }
  }

  const semesters = useMemo(() => {
    if (!initData) return []
    return initData.semesters.map(s => s.semester)
  }, [initData])

  // Handle phone setup
  const handleSetPhone = async (phone: string) => {
    const normalized = phone.replace(/[+\s\-()]/g, "")
    if (!normalized) {
      toast.error("Phone number is required")
      return
    }
    setIsProcessing(true)
    try {
      const res = await apiClient.post('/api/student/payments/setup-phone', { phoneNumber: normalized })
      if (res.success) {
        toast.success("Phone number confirmed")
        setInitData(prev => prev ? { ...prev, phoneNumber: normalized } : prev)
        setShowPhoneModal(false)
        if (isPinSet === false) setShowPinSetupModal(true)
      } else {
        toast.error(res.error?.message || 'Failed to save phone number')
      }
    } catch (error) {
      console.error('Failed to set phone:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to set phone number. Please try again.'
      toast.error(errorMessage)
    } finally {
      setIsProcessing(false)
    }
  }

  // Handle PIN setup
  const handleSetPin = async (pin: string, confirmPin: string) => {
    if (pin !== confirmPin) {
      toast.error("PINs do not match")
      return
    }

    if (!/^\d{4}$/.test(pin) || !/^\d{4}$/.test(confirmPin)) {
      toast.error("PIN must be exactly 4 digits")
      return
    }

    setIsProcessing(true)
    try {
      const response = await apiClient.post('/api/student/payment-pin/set', {
        pin,
        confirmPin
      })

      if (response.success) {
        toast.success("Payment PIN set successfully!")
        setIsPinSet(true)
        setShowPinSetupModal(false)
      } else {
        throw new Error(response.error?.message || 'Failed to set PIN')
      }
    } catch (error) {
      console.error('Failed to set PIN:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to set PIN. Please try again.'
      toast.error(errorMessage)
    } finally {
      setIsProcessing(false)
    }
  }

  // Check PIN status on mount and when payment fails
  useEffect(() => {
    // Load data immediately without blocking
    fetchPaymentData()
    
    // Check PIN status (non-blocking)
    checkPinStatus()
  }, [])

  if (showStripeForm && semester && amount) {
    return (
      <ProtectedRoute allowedRoles={["STUDENT"]}>
        <StudentLayout>
          <StripePaymentForm
            amount={Number(amount)}
            studentCode={initData?.student.code || ""}
            studentName={initData?.student.name || ""}
            semester={Number(semester)}
            pin={pendingPaymentPin}
            onSuccess={() => {
              setShowStripeForm(false)
              setSemester("")
              setAmount("")
              setMethod("")
              setPendingPaymentPin("")
              fetchPaymentData()
            }}
          />
        </StudentLayout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["STUDENT"]}>
      <StudentLayout>
        <div className="max-w-6xl mx-auto space-y-8 px-4 py-8">
          <Card className="border-0 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-t-lg">
              <CardTitle className="flex items-center gap-3 text-2xl">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Wallet className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <div className="text-slate-900 font-bold">Semester Fee Payment</div>
                  <div className="text-sm text-slate-500 font-normal">Pay your semester fees securely</div>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              {loading && !initData ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-slate-600">Loading payment data...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Balance Display */}
                  {initData ? (
                    <div className="bg-gradient-to-r from-green-50 to-blue-50 p-4 rounded-xl border border-green-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-5 w-5 text-green-600" />
                          <span className="font-semibold text-slate-700">Your Balance:</span>
                        </div>
                        <Badge variant="secondary" className="text-lg font-bold">
                          {`$${initData.currentBalance.toFixed(2)}`}
                        </Badge>
                      </div>
                      {initData.phoneNumber && (
                        <p className="text-sm text-slate-600 mt-1">Phone: {initData.phoneNumber}</p>
                      )}
                      <p className="text-sm text-slate-600 mt-1">Available for semester payments</p>
                    </div>
                  ) : (
                    <div className="bg-gradient-to-r from-slate-50 to-slate-100 p-4 rounded-xl border border-slate-200">
                      <p className="text-slate-600 text-sm">Payment information will appear here once loaded.</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Semester Selection */}
                    <div className="space-y-3">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-blue-600" />
                        Select Semester
                      </label>
                      <Select value={semester} onValueChange={setSemester}>
                        <SelectTrigger className="h-12 border-2 border-slate-200 focus:border-blue-500">
                          <SelectValue placeholder="Choose semester" />
                        </SelectTrigger>
                        <SelectContent>
                          {semesters.length > 0 ? (
                            semesters.map((s) => (
                              <SelectItem key={s} value={String(s)} className="py-3">
                                <div className="flex items-center justify-between w-full">
                                  <span>Semester {s}</span>
                                  {initData?.semesters.find((x) => String(x.semester) === String(s))?.isFullyPaid && (
                                    <Badge variant="default" className="ml-2">
                                      Paid
                                    </Badge>
                                  )}
                                </div>
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="loading" disabled>
                              No semesters available
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      {semester && initData && (() => {
                        const d = initData.semesters.find(x => String(x.semester) === String(semester))
                        if (!d) return null
                        const progress = (d.paidAmount / (d.paidAmount + d.remaining)) * 100
                        return (
                          <div className="space-y-2 mt-3">
                            <div className="flex justify-between text-sm">
                              <span className="text-slate-600">Payment Progress</span>
                              <span className="font-semibold">{progress.toFixed(0)}%</span>
                            </div>
                            <Progress value={progress} className="h-2" />
                            <div className="flex justify-between text-xs text-slate-500">
                              <span>Paid: ${d.paidAmount.toFixed(2)}</span>
                              <span>Remaining: ${d.remaining.toFixed(2)}</span>
                            </div>
                          </div>
                        )
                      })()}
                    </div>

                    {/* Amount Input */}
                    <div className="space-y-3">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-green-600" />
                        Payment Amount
                      </label>
                      <Input 
                        value={amount} 
                        onChange={(e) => setAmount(e.target.value)} 
                        placeholder="e.g. 300" 
                        className="h-12 text-lg border-2 border-slate-200 focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="space-y-4">
                    <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-blue-600" />
                      Payment Method
                    </label>
                    <Select value={method} onValueChange={setMethod}>
                      <SelectTrigger className="h-14 border-2 border-slate-200 focus:border-blue-500 bg-white shadow-sm hover:shadow-md transition-all">
                        <SelectValue placeholder="Choose your preferred payment method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="stripe" className="py-4 px-3 hover:bg-blue-50 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="p-2 bg-blue-100 rounded-lg">
                              <CreditCard className="h-6 w-6 text-blue-600" />
                            </div>
                            <div className="flex-1">
                              <div className="font-semibold text-slate-900">Credit/Debit Card</div>
                              <div className="text-sm text-slate-600">Secure online payment with instant processing</div>
                            </div>
                          </div>
                        </SelectItem>
                        <SelectItem value="zaad" className="py-4 px-3 hover:bg-green-50 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="p-2 bg-green-100 rounded-lg">
                              <Smartphone className="h-6 w-6 text-green-600" />
                            </div>
                            <div className="flex-1">
                              <div className="font-semibold text-slate-900">Zaad Mobile Money</div>
                              <div className="text-sm text-slate-600">Pay using your Zaad mobile wallet</div>
                            </div>
                          </div>
                        </SelectItem>
                        <SelectItem value="edahab" className="py-4 px-3 hover:bg-orange-50 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="p-2 bg-orange-100 rounded-lg">
                              <Smartphone className="h-6 w-6 text-orange-600" />
                            </div>
                            <div className="flex-1">
                              <div className="font-semibold text-slate-900">eDahab Mobile Money</div>
                              <div className="text-sm text-slate-600">Pay using your eDahab mobile wallet</div>
                            </div>
                          </div>
                        </SelectItem>
                        <SelectItem value="cash" className="py-4 px-3 hover:bg-emerald-50 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="p-2 bg-emerald-100 rounded-lg">
                              <Banknote className="h-6 w-6 text-emerald-600" />
                            </div>
                            <div className="flex-1">
                              <div className="font-semibold text-slate-900">Bank Transfer</div>
                              <div className="text-sm text-slate-600">Pay using bank account or cash deposit</div>
                            </div>
                          </div>
                        </SelectItem>

                      </SelectContent>
                    </Select>
                  </div>

                  {/* Official Payment Numbers Selection */}
                  {method && method !== "stripe" && (
                    <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                        <Hash className="h-4 w-4 text-blue-600" />
                        Official Payment Number
                      </label>
                      {officialPaymentNumbers.length === 0 ? (
                        <div className="p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl">
                          <div className="flex items-center gap-3">
                            <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0" />
                            <div>
                              <p className="text-yellow-800 text-sm font-medium">No payment numbers available</p>
                              <p className="text-yellow-700 text-xs mt-1">
                                {(() => {
                                  const methodLabel = method ? (method === "cash" ? "account" : method) : "this method"
                                  return `No official payment numbers available for ${methodLabel}. Please contact administration or try a different payment method.`
                                })()}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="space-y-3 max-h-[400px] overflow-y-auto">
                            {officialPaymentNumbers.map((number) => (
                              <div 
                                key={number.id} 
                                onClick={() => setSelectedPaymentNumber(number.id)}
                                className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                                  selectedPaymentNumber === number.id 
                                    ? 'border-blue-500 bg-blue-50 shadow-md' 
                                    : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/30'
                                }`}
                              >
                                <div className="space-y-3">
                                  {/* Payment Type Badge and Display Name */}
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      {number.type === "ZAAD" && <Smartphone className="h-5 w-5 text-green-600" />}
                                      {number.type === "E_DAHAB" && <Smartphone className="h-5 w-5 text-orange-600" />}
                                      {number.type === "ACCOUNT" && <Banknote className="h-5 w-5 text-blue-600" />}
                                      <span className="font-semibold text-slate-900">{number.displayName}</span>
                                    </div>
                                    <Badge variant={selectedPaymentNumber === number.id ? "default" : "outline"} className="text-xs">
                                      {number.type === "ZAAD" ? "Zaad" : number.type === "E_DAHAB" ? "eDahab" : "Account"}
                                    </Badge>
                                  </div>

                                  {/* Payment Number */}
                                  <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-600">Payment Number</label>
                                    <div className="bg-white border border-slate-300 rounded-md p-3 font-mono font-bold text-lg text-slate-800 text-center">
                                      {number.number}
                                    </div>
                                  </div>

                                  {/* Receiver Name */}
                                  <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-600">Receiver</label>
                                    <div className="bg-slate-50 rounded-md p-3 text-slate-800 font-medium">
                                      {number.receiverName}
                                    </div>
                                  </div>

                                  {/* Description if available */}
                                  {number.description && (
                                    <div className="bg-blue-50 border border-blue-100 rounded-md p-2">
                                      <p className="text-xs text-blue-800">{number.description}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                          
                          <div className="text-xs text-slate-500 bg-blue-50 border border-blue-100 rounded-lg p-4 mt-4">
                            <div className="flex items-start gap-3">
                              <Info className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                              <span className="leading-relaxed">Choose an official payment number above. Your payment will be verified by administration.</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}


                  {/* Submit Button */}
                  <div className="pt-4">
                    <Button 
                      disabled={loading || !validated} 
                      onClick={method === "stripe" ? handleStripePayment : handleManualPayment}
                      className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 transition-all duration-200 shadow-lg hover:shadow-xl"
                      size="lg"
                    >
                      <div className="flex items-center gap-3">
                        {getMethodIcon(method)}
                        <FileText className="h-5 w-5" />
                        {method === "stripe" ? "Proceed to Secure Payment" : "Submit Payment"}
                        <ArrowRight className="h-5 w-5" />
                      </div>
                    </Button>
                  </div>

                  {/* Security Note */}
                  <div className="flex items-center justify-center gap-2 text-sm text-slate-500 bg-blue-50 p-3 rounded-lg border border-blue-200">
                    <Shield className="h-4 w-4 text-blue-600" />
                    All payments are secure and encrypted. Manual payments require admin verification.
                  </div>

                  {/* Transaction History */}
                  <div className="mt-8">
                    <Card>
                      <CardHeader className="bg-slate-50 rounded-t-lg">
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          Transaction History
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        {history.length === 0 ? (
                          <div className="text-center py-12 text-slate-500">
                            <FileText className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                            <p className="text-lg">No transactions yet</p>
                            <p className="text-sm">Your payment history will appear here</p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0 z-10">
                                  <TableHead className="font-semibold">Txn ID</TableHead>
                                  <TableHead className="font-semibold">Date</TableHead>
                                  <TableHead className="font-semibold">Method</TableHead>
                                  <TableHead className="font-semibold">Amount</TableHead>
                                  <TableHead className="font-semibold">Status</TableHead>
                                  <TableHead className="font-semibold">Semester</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {history.map((p) => (
                                  <TableRow key={p.id} className="hover:bg-slate-50/50 transition-colors">
                                    <TableCell className="font-mono text-xs">{p.metadata?.txnRef ? p.metadata.txnRef : p.id.slice(0,8)+"…"}</TableCell>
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
                                      <div className="flex items-center gap-2">
                                        {getMethodIcon(p.method.toLowerCase())}
                                        {p.method}
                                      </div>
                                    </TableCell>
                                    <TableCell className="font-semibold text-green-600">
                                      ${p.amount?.toFixed(2)}
                                    </TableCell>
                                    <TableCell>
                                      <Badge 
                                        variant={
                                          p.status === 'success' ? 'default' : 
                                          p.status === 'pending' ? 'secondary' : 'destructive'
                                        }
                                      >
                                        {p.status === 'success' ? 'Approved' : p.status === 'pending' ? 'Pending' : 'Failed'}
                                      </Badge>
                                    </TableCell>
                                    <TableCell>
                                      {p.metadata?.semester ? `Semester ${p.metadata.semester}` : "—"}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Confirmation Modal */}
        {showConfirmationModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-slate-200">
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle className="h-6 w-6 text-blue-600" />
                  Confirm Payment
                </h3>
                <p className="text-slate-600 mt-1">Please review your payment details before proceeding</p>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Amount:</span>
                    <span className="font-semibold text-green-600">${Number(amount).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Semester:</span>
                    <span className="font-semibold">Semester {semester}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Payment Method:</span>
                    <span className="font-semibold capitalize">{method}</span>
                  </div>
                  {method !== "stripe" && selectedPaymentNumber && (
                    <>
                      {(() => {
                        const selectedNumber = officialPaymentNumbers.find(n => n.id === selectedPaymentNumber)
                        return selectedNumber ? (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-600">Payment Number:</span>
                              <span className="font-semibold font-mono">{selectedNumber.number}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-600">Receiver:</span>
                              <span className="font-semibold">{selectedNumber.receiverName}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-600">Display Name:</span>
                              <span className="font-semibold">{selectedNumber.displayName}</span>
                            </div>
                          </>
                        ) : null
                      })()}
                    </>
                  )}
                </div>
                
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start gap-2">
                    <Shield className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div className="text-sm text-blue-800">
                      <p className="font-medium">Important:</p>
                      <p>Please ensure you are paying to the correct official number. Payments to unofficial numbers will be rejected.</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="p-6 border-t border-slate-200 flex gap-3">
                <Button
                  onClick={() => setShowConfirmationModal(false)}
                  variant="outline"
                  className="flex-1"
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  onClick={confirmPayment}
                  className="flex-1 bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Confirm Payment
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        <PhoneSetupModal
          open={showPhoneModal}
          onOpenChange={setShowPhoneModal}
          defaultPhone={loginPhone || initData?.phoneNumber || ""}
          onConfirm={handleSetPhone}
          isProcessing={isProcessing}
        />

        <PinVerificationModal
          open={showPinModal}
          onOpenChange={setShowPinModal}
          onVerify={verifyPin}
          isProcessing={isProcessing}
        />

        <PinSetupModal
          open={showPinSetupModal}
          onOpenChange={(open) => {
            setShowPinSetupModal(open)
          }}
          onSetPin={handleSetPin}
          isProcessing={isProcessing}
        />
      </StudentLayout>
    </ProtectedRoute>
  )
}

// Main page component with Stripe Elements provider
export default function StudentPaymentsPage() {
  return (
    <Elements stripe={stripePromise}>
      <PaymentContent />
    </Elements>
  )
}