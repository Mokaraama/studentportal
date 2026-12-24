import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { PrismaClient, DegreeType } from "@prisma/client";
import { resolveSemesterFee } from "@/lib/fees-config";
import { verifyStudentPaymentPin } from "@/lib/payments/pin";

const prisma = new PrismaClient();

type CreateIntentBody = {
  amount: number | string;
  studentCode: string;
  studentName: string;
  method: string;
  semester?: number;
  idempotencyKey?: string;
  pin?: string;
}

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  return new Stripe(key);
}

export async function POST(req: NextRequest) {
  try {
    const { amount, studentCode, studentName, method, semester, idempotencyKey, pin } = await req.json() as CreateIntentBody;

    if (!amount || Number(amount) <= 0) {
      return NextResponse.json({ isSuccess: false, message: "Amount must be positive" }, { status: 400 });
    }

    const amountCents = Math.round(Number(amount) * 100)

    // Require a valid permanent PIN before creating payment intent
    if (!pin || !studentCode) {
      return NextResponse.json({ isSuccess: false, message: "Payment PIN is required" }, { status: 400 });
    }

    const pinCheck = await verifyStudentPaymentPin(studentCode, pin)
    if (!pinCheck.ok) {
      return NextResponse.json(
        { isSuccess: false, message: pinCheck.message },
        { status: 400 },
      );
    }
    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: "usd",
      payment_method_types: ["card"],
      metadata: {
        studentCode,
        studentName,
        semester: typeof semester === 'number' ? String(semester) : null,
      }
    }, idempotencyKey ? { idempotencyKey } : undefined);

    const student = await prisma.student.findUnique({ where: { studentCode } })
    const degreeType = student?.degreeType || DegreeType.BACHELOR
    const existingSuccess = await prisma.payment.findMany({ where: { studentCode, status: "success" } })
    const paidForSemester = existingSuccess.reduce((sum, p) => {
      const md = (p.metadata as { semester?: number } | null) || null
      return md?.semester === semester ? sum + (p.amount || 0) : sum
    }, 0)
    const fac = student ? await prisma.faculty.findUnique({ where: { id: student.facultyId }, select: { name: true } }) : null
    const semesterFee = resolveSemesterFee(student?.degreeType || DegreeType.BACHELOR, fac?.name || "", Number(semester || (student?.currentSemester || 1)))
    const remainingBefore = Math.max(0, semesterFee - paidForSemester)
    if (Number(amount) > remainingBefore) {
      return NextResponse.json({ isSuccess: false, message: "Amount exceeds remaining semester fee" }, { status: 400 })
    }
    const payment = await prisma.payment.create({
      data: {
        amount: Number(amount),
        amountCents: amountCents,
        balance: remainingBefore,
        currency: "usd",
        method: method ?? "card",
        stripePaymentIntentId: paymentIntent.id,
        status: "pending",
        studentCode,
        studentName,
        metadata: { semester: semester ?? null, degreeType, txnRef: `TRX-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Math.random().toString(36).slice(2,10)}` },
      },
    });

    return NextResponse.json({ isSuccess: true, payment, clientSecret: paymentIntent.client_secret }, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal error"
    console.error(err);
    return NextResponse.json({ isSuccess: false, message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const payments = await prisma.payment.findMany();

    return NextResponse.json({ isSuccess: true, payments });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal error"
    console.error(err);
    return NextResponse.json({ isSuccess: false, message }, { status: 500 });
  }
}
