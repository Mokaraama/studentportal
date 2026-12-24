import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"

export async function verifyStudentPaymentPin(studentCode: string, pin: string) {
  if (!pin || !/^[0-9]{4}$/.test(pin)) {
    return { ok: false, code: "INVALID_FORMAT", message: "PIN must be 4 digits" }
  }

  // Use a raw query to avoid TypeScript errors if the field isn't in the schema yet
  const result = await prisma.$queryRaw<Array<{ paymentPinHash?: string }>>`
    SELECT "paymentPinHash" FROM "Student" WHERE "studentCode" = ${studentCode} LIMIT 1
  `
  const paymentPinHash = result[0]?.paymentPinHash

  if (!paymentPinHash) {
    return { ok: false, code: "PIN_NOT_SET", message: "Payment PIN not set" }
  }

  const match = await bcrypt.compare(pin, paymentPinHash)
  if (!match) {
    return { ok: false, code: "INVALID_PIN", message: "Invalid PIN" }
  }

  return { ok: true as const }
}
