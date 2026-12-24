"use client"
import {
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useFormik } from "formik";
import * as yup from "yup";
import { useDispatch } from "react-redux";
import { payBillByStripe, reset } from "@/redux/slices/paymentSlice";
import { AppDispatch } from "@/redux/store";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";

interface FormValues {
  amount: string;
  studentCode: string;
  studentName: string;
  method: string;
  semester: string;
  pin: string;
}

type StudentLite = { studentCode: string; studentName: string }

type PaymentResponse = { clientSecret?: string; payment?: unknown; isSuccess?: boolean; message?: string }

export default function PayBillByCredit() {
  const stripe = useStripe();
  const elements = useElements();
  const dispatch = useDispatch<AppDispatch>();

  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [Students, setStudents] = useState<StudentLite[]>([]);

  useEffect(() => {
    fetch("/api/admin/students")
      .then((res) => res.json())
      .then((data) => {
        const arr: unknown = data?.data
        const mapped = Array.isArray(arr)
          ? (arr as Array<{ studentCode: string; name: string }>).map((s) => ({ studentCode: s.studentCode, studentName: s.name }))
          : []
        setStudents(mapped)
      })
      .catch(() => toast.error("Failed to load customers"));
  }, []);

  const formik = useFormik<FormValues>({
    initialValues: {
      amount: "",
      studentCode: "",
      studentName: "",
      method: "card",
      semester: "1",
      pin: "",
    },
    validationSchema: yup.object({
      amount: yup
        .string()
        .matches(/^\d+$/, "Amount must be a valid digit")
        .required("Required"),
      studentCode: yup.string().required("Required"),
      studentName: yup.string().required("Required"),
      semester: yup
        .string()
        .matches(/^\d+$/, "Semester must be a number")
        .required("Required"),
      pin: yup
        .string()
        .length(6, "PIN must be 6 digits")
        .required("Required"),
    }),
    onSubmit: async (values) => {
      if (!stripe || !elements) {
        toast.error("Stripe has not loaded yet");
        return;
      }

      try {
        const res = await dispatch(
          payBillByStripe({
            amount: values.amount,
            studentCode: values.studentCode,
            studentName: values.studentName,
            method: values.method,
            semester: Number(values.semester),
            pin: values.pin,
          })
        );
        const data = res.payload as PaymentResponse;

        if (!data?.clientSecret) {
          toast.error("Failed to create payment");
          return;
        }

        const cardNumber = elements.getElement(CardNumberElement);
        if (!cardNumber) {
          toast.error("Card element not found");
          return;
        }

        const { error, paymentIntent } = await stripe.confirmCardPayment(
          data.clientSecret,
          { payment_method: { card: cardNumber } }
        );

        if (error) toast.error(error.message);
        else if (paymentIntent?.status === "succeeded") {
          toast.success("Payment successful!");
          dispatch(reset());
          formik.resetForm();
          setPaymentSuccess(true);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Payment failed"
        toast.error(message);
      }
    },
  });

  if (paymentSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg w-full max-w-sm text-center border border-gray-200 dark:border-gray-700">
          <CheckCircle2 className="mx-auto text-green-500 w-12 h-12 mb-4" />
          <h2 className="text-2xl font-semibold mb-2 text-gray-800 dark:text-gray-100">
            Payment Completed
          </h2>
          <p className="mb-6 text-gray-600 dark:text-gray-300">
            Your payment has been successfully processed.
          </p>
          <Button
            onClick={() => setPaymentSuccess(false)}
            className="w-full flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            Make Another Payment
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={formik.handleSubmit}
      className="flex flex-wrap gap-6 max-w-6xl mx-auto p-6"
    >
      {/* Card Details */}
      <div className="flex-1 min-w-[300px] space-y-4">
        <Label>Card Number</Label>
        <div className="border rounded-md p-2">
          <CardNumberElement className="w-full p-2 outline-none" />
        </div>
        <div className="flex gap-4">
          <div className="flex-1">
            <Label>Expiry Date</Label>
            <div className="border rounded-md p-2 mt-1">
              <CardExpiryElement className="w-full p-2 outline-none" />
            </div>
          </div>
          <div className="flex-1">
            <Label>CVC</Label>
            <div className="border rounded-md p-2 mt-1">
              <CardCvcElement className="w-full p-2 outline-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Billing Info */}
      <div className="flex-1 min-w-[300px] space-y-4">
        <div>
          <Label>Amount</Label>
          <Input
            name="amount"
            placeholder="Amount"
            onChange={formik.handleChange}
            value={formik.values.amount}
            className="mt-1"
          />
        </div>

        {/* Customer Select using ShadCN UI */}
        <div>
          <Label>Student</Label>
          <Select
            value={formik.values.studentName}
            onValueChange={(val) => {
              const selected = Students.find((s) => s.studentName === val);
              formik.setFieldValue("studentName", val);
              formik.setFieldValue("studentCode", selected?.studentCode || "");
            }}
          >
            <SelectTrigger className="w-full mt-1">
              <SelectValue placeholder="Select Customer" />
            </SelectTrigger>
            <SelectContent>
              {Students.map((s) => (
                <SelectItem key={s.studentCode} value={s.studentName}>
                  {s.studentName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Semester</Label>
          <Input
            name="semester"
            placeholder="Semester number"
            onChange={formik.handleChange}
            value={formik.values.semester}
            className="mt-1"
          />
        </div>

        <div>
          <Label>Payment PIN</Label>
          <Input
            name="pin"
            placeholder="6-digit PIN"
            onChange={formik.handleChange}
            value={formik.values.pin}
            className="mt-1"
          />
        </div>
      </div>

      {/* Submit Button */}
      <div className="w-full mt-4">
        <Button
          type="submit"
          className="w-full flex items-center justify-center gap-2"
          disabled={false}
        >
          Pay
        </Button>
      </div>
    </form>
  );
}
