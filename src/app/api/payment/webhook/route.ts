import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { DegreeType } from "@prisma/client";
import { resolveSemesterFee } from "@/lib/fees-config";
import { sendInfobipSms } from "@/lib/sms/infobip";

export async function POST(req: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeSecretKey || !endpointSecret) {
    return NextResponse.json(
      { error: "Stripe webhook environment variables are not configured" },
      { status: 500 }
    );
  }
  const stripe = new Stripe(stripeSecretKey);

  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, sig, endpointSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Invalid signature"
    return NextResponse.json(
      { error: `Webhook Error: ${message}` },
      { status: 400 }
    );
  }

  if (event.type === "payment_intent.succeeded") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const payment = await prisma.payment.findFirst({ where: { stripePaymentIntentId: paymentIntent.id } })
    if (payment) {
      const md = (payment.metadata as { semester?: number } | null) || null
      const semester = md?.semester
      const existingSuccess = await prisma.payment.findMany({ where: { studentCode: payment.studentCode, status: "success" } })
      const student = await prisma.student.findUnique({ where: { studentCode: payment.studentCode }, include: { user: { select: { phone: true } } } })
      const fac = student ? await prisma.faculty.findUnique({ where: { id: student.facultyId }, select: { name: true } }) : null
      const semesterFee = resolveSemesterFee(student?.degreeType || DegreeType.BACHELOR, fac?.name || "", Number(semester || (student?.currentSemester || 1)))
      const paidForSemester = existingSuccess.reduce((sum, p) => {
        const m = (p.metadata as { semester?: number } | null) || null
        return m?.semester === semester ? sum + (p.amount || 0) : sum
      }, 0)
      const remainingAfter = Math.max(0, semesterFee - (paidForSemester + (payment.amount || 0)))
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "success", balance: remainingAfter },
      })

      const sc = String(paymentIntent.metadata?.studentCode || "")
      const name = String(paymentIntent.metadata?.studentName || "")
      if (sc) {
        await prisma.notification.create({
          data: {
            recipientStudentCode: sc,
            type: "FEE",
            title: "Payment Successful",
            message: `Your payment${semester ? ` for semester ${semester}` : ""} was confirmed. Thank you, ${name}.`,
          },
        })

        // Generate 6-digit PIN and send via InfoBip SMS
        const pin = Math.floor(100000 + Math.random() * 900000).toString()
        const phone = student?.user?.phone
        if (phone) {
          const text = `Your semester fee payment PIN is: ${pin}`
          try {
            await sendInfobipSms(phone, text)
          } catch (err) {
            console.error("Failed to send InfoBip SMS:", err)
          }
        }
      }
    }
  }

  if (event.type === "payment_intent.payment_failed") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    await prisma.payment.updateMany({
      where: { stripePaymentIntentId: paymentIntent.id },
      data: { status: "failed" },
    });

    const sc = String(paymentIntent.metadata?.studentCode || "")
    if (sc) {
      await prisma.notification.create({
        data: {
          recipientStudentCode: sc,
          type: "FEE",
          title: "Payment Failed",
          message: "Your card payment attempt failed. Please try again or use an alternative method.",
        },
      })
    }
  }

  return NextResponse.json({ received: true });
}
