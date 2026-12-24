/*
  Warnings:

  - You are about to drop the column `code` on the `Department` table. All the data in the column will be lost.
  - You are about to drop the column `code` on the `Faculty` table. All the data in the column will be lost.
  - You are about to drop the column `readByAdmin` on the `HelpdeskMessage` table. All the data in the column will be lost.
  - You are about to drop the column `faculty` on the `Student` table. All the data in the column will be lost.
  - You are about to drop the column `faculty` on the `StudentCodeSequence` table. All the data in the column will be lost.
  - You are about to drop the column `shift` on the `StudentCodeSequence` table. All the data in the column will be lost.
  - You are about to drop the `_FacultyToStudent` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[name,facultyId]` on the table `Department` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[name]` on the table `Faculty` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[year,degreeType]` on the table `StudentCodeSequence` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `departmentType` to the `HelpdeskConversation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requestType` to the `HelpdeskConversation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `HelpdeskMessage` table without a default value. This is not possible if the table is not empty.
  - Added the required column `facultyId` to the `Student` table without a default value. This is not possible if the table is not empty.
  - Added the required column `degreeType` to the `StudentCodeSequence` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DegreeType" AS ENUM ('BACHELOR', 'MASTER');

-- CreateEnum
CREATE TYPE "DepartmentType" AS ENUM ('IT', 'FINANCE', 'ACADEMIC', 'ADMINISTRATION', 'REGISTRY', 'LIBRARY', 'STUDENT_AFFAIRS', 'EXAMINATION', 'ADMISSION', 'HOSTEL', 'SPORTS', 'MEDICAL', 'SECURITY', 'TRANSPORT', 'CAFETERIA', 'MAINTENANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "RequestType" AS ENUM ('LOST_ID', 'TRANSCRIPT_REQUEST', 'COURSE_REGISTRATION', 'FEE_ISSUE', 'GRADE_ISSUE', 'SCHEDULE_CONFLICT', 'WITHDRAWAL_REQUEST', 'TRANSFER_REQUEST', 'COMPLAINT', 'SUGGESTION', 'INFORMATION_REQUEST', 'TECHNICAL_SUPPORT', 'LIBRARY_ISSUE', 'HOSTEL_ISSUE', 'OTHER');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('SENT', 'DELIVERED', 'SEEN');

-- CreateEnum
CREATE TYPE "PaymentMethodType" AS ENUM ('ACCOUNT', 'ZAAD', 'E_DAHAB', 'MERCHANT');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('PAYMENT', 'BALANCE_ADJUSTMENT', 'REFUND');

-- DropForeignKey
ALTER TABLE "_FacultyToStudent" DROP CONSTRAINT "_FacultyToStudent_A_fkey";

-- DropForeignKey
ALTER TABLE "_FacultyToStudent" DROP CONSTRAINT "_FacultyToStudent_B_fkey";

-- DropIndex
DROP INDEX "Department_code_key";

-- DropIndex
DROP INDEX "Faculty_code_key";

-- DropIndex
DROP INDEX "Student_faculty_departmentId_idx";

-- DropIndex
DROP INDEX "Student_faculty_year_shift_idx";

-- DropIndex
DROP INDEX "StudentCodeSequence_year_faculty_shift_key";

-- AlterTable
ALTER TABLE "Admin" ADD COLUMN     "section" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active';

-- AlterTable
ALTER TABLE "Department" DROP COLUMN "code",
ADD COLUMN     "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR';

-- AlterTable
ALTER TABLE "Faculty" DROP COLUMN "code",
ADD COLUMN     "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR';

-- AlterTable
ALTER TABLE "HelpdeskConversation" ADD COLUMN     "departmentType" "DepartmentType" NOT NULL,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lastMessageAt" TIMESTAMP(3),
ADD COLUMN     "lastMessageText" TEXT,
ADD COLUMN     "priority" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "requestType" "RequestType" NOT NULL;

-- AlterTable
ALTER TABLE "HelpdeskMessage" DROP COLUMN "readByAdmin",
ADD COLUMN     "deliveredAt" TIMESTAMP(3),
ADD COLUMN     "isSystem" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seenAt" TIMESTAMP(3),
ADD COLUMN     "status" "MessageStatus" NOT NULL DEFAULT 'SENT',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "Student" DROP COLUMN "faculty",
ADD COLUMN     "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR',
ADD COLUMN     "facultyId" TEXT NOT NULL,
ADD COLUMN     "paymentPinHash" TEXT,
ADD COLUMN     "paymentPinUpdatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "StudentCodeSequence" DROP COLUMN "faculty",
DROP COLUMN "shift",
ADD COLUMN     "degreeType" "DegreeType" NOT NULL;

-- DropTable
DROP TABLE "_FacultyToStudent";

-- DropEnum
DROP TYPE "FacultyCode";

-- CreateTable
CREATE TABLE "AdminSuperadminConversation" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "superadminId" TEXT NOT NULL,
    "subject" TEXT,
    "status" "HelpdeskStatus" NOT NULL DEFAULT 'OPEN',
    "priority" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastMessageAt" TIMESTAMP(3),
    "lastMessageText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSuperadminConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminSuperadminMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "status" "MessageStatus" NOT NULL DEFAULT 'SENT',
    "deliveredAt" TIMESTAMP(3),
    "seenAt" TIMESTAMP(3),
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSuperadminMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentPaymentMethod" (
    "id" TEXT NOT NULL,
    "type" "PaymentMethodType" NOT NULL,
    "number" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "receiverName" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentPaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentBalance" (
    "id" TEXT NOT NULL,
    "studentCode" TEXT NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 950,
    "phoneNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SemesterFee" (
    "id" TEXT NOT NULL,
    "facultyId" TEXT NOT NULL,
    "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR',
    "semester" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SemesterFee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentTransaction" (
    "id" TEXT NOT NULL,
    "studentCode" TEXT NOT NULL,
    "semester" INTEGER NOT NULL,
    "academicYear" INTEGER NOT NULL,
    "semesterFeeId" TEXT,
    "paymentMethodId" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "type" "TransactionType" NOT NULL DEFAULT 'PAYMENT',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "methodType" "PaymentMethodType",
    "methodNumber" TEXT,
    "methodDisplayName" TEXT,
    "approvedByAdminId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "studentBalanceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentPin" (
    "id" TEXT NOT NULL,
    "studentCode" TEXT NOT NULL,
    "semester" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "isUsed" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentPin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "studentCode" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'usd',
    "method" TEXT NOT NULL DEFAULT 'card',
    "stripePaymentIntentId" TEXT,
    "stripeChargeId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "providerRef" TEXT,
    "metadata" JSONB,
    "verifiedByAdminId" TEXT,
    "createdByUserId" TEXT,
    "amountCents" INTEGER,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminSuperadminConversation_adminId_idx" ON "AdminSuperadminConversation"("adminId");

-- CreateIndex
CREATE INDEX "AdminSuperadminConversation_superadminId_idx" ON "AdminSuperadminConversation"("superadminId");

-- CreateIndex
CREATE INDEX "AdminSuperadminConversation_status_idx" ON "AdminSuperadminConversation"("status");

-- CreateIndex
CREATE INDEX "AdminSuperadminConversation_isActive_idx" ON "AdminSuperadminConversation"("isActive");

-- CreateIndex
CREATE INDEX "AdminSuperadminConversation_lastMessageAt_idx" ON "AdminSuperadminConversation"("lastMessageAt");

-- CreateIndex
CREATE INDEX "AdminSuperadminMessage_conversationId_idx" ON "AdminSuperadminMessage"("conversationId");

-- CreateIndex
CREATE INDEX "AdminSuperadminMessage_createdAt_idx" ON "AdminSuperadminMessage"("createdAt");

-- CreateIndex
CREATE INDEX "AdminSuperadminMessage_status_idx" ON "AdminSuperadminMessage"("status");

-- CreateIndex
CREATE INDEX "StudentPaymentMethod_type_idx" ON "StudentPaymentMethod"("type");

-- CreateIndex
CREATE INDEX "StudentPaymentMethod_isActive_idx" ON "StudentPaymentMethod"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPaymentMethod_type_number_key" ON "StudentPaymentMethod"("type", "number");

-- CreateIndex
CREATE UNIQUE INDEX "StudentBalance_studentCode_key" ON "StudentBalance"("studentCode");

-- CreateIndex
CREATE INDEX "StudentBalance_studentCode_idx" ON "StudentBalance"("studentCode");

-- CreateIndex
CREATE INDEX "SemesterFee_facultyId_degreeType_semester_idx" ON "SemesterFee"("facultyId", "degreeType", "semester");

-- CreateIndex
CREATE INDEX "SemesterFee_isActive_idx" ON "SemesterFee"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SemesterFee_facultyId_degreeType_semester_key" ON "SemesterFee"("facultyId", "degreeType", "semester");

-- CreateIndex
CREATE INDEX "StudentTransaction_studentCode_idx" ON "StudentTransaction"("studentCode");

-- CreateIndex
CREATE INDEX "StudentTransaction_semester_academicYear_idx" ON "StudentTransaction"("semester", "academicYear");

-- CreateIndex
CREATE INDEX "StudentTransaction_status_idx" ON "StudentTransaction"("status");

-- CreateIndex
CREATE INDEX "StudentTransaction_createdAt_idx" ON "StudentTransaction"("createdAt");

-- CreateIndex
CREATE INDEX "StudentTransaction_approvedByAdminId_idx" ON "StudentTransaction"("approvedByAdminId");

-- CreateIndex
CREATE INDEX "PaymentPin_studentCode_semester_isUsed_idx" ON "PaymentPin"("studentCode", "semester", "isUsed");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripePaymentIntentId_key" ON "Payment"("stripePaymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripeChargeId_key" ON "Payment"("stripeChargeId");

-- CreateIndex
CREATE INDEX "Payment_studentCode_idx" ON "Payment"("studentCode");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");

-- CreateIndex
CREATE INDEX "Payment_date_idx" ON "Payment"("date");

-- CreateIndex
CREATE INDEX "Department_degreeType_idx" ON "Department"("degreeType");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_facultyId_key" ON "Department"("name", "facultyId");

-- CreateIndex
CREATE UNIQUE INDEX "Faculty_name_key" ON "Faculty"("name");

-- CreateIndex
CREATE INDEX "Faculty_degreeType_idx" ON "Faculty"("degreeType");

-- CreateIndex
CREATE INDEX "HelpdeskConversation_departmentType_idx" ON "HelpdeskConversation"("departmentType");

-- CreateIndex
CREATE INDEX "HelpdeskConversation_isActive_idx" ON "HelpdeskConversation"("isActive");

-- CreateIndex
CREATE INDEX "HelpdeskConversation_lastMessageAt_idx" ON "HelpdeskConversation"("lastMessageAt");

-- CreateIndex
CREATE INDEX "HelpdeskMessage_status_idx" ON "HelpdeskMessage"("status");

-- CreateIndex
CREATE INDEX "Student_facultyId_year_shift_idx" ON "Student"("facultyId", "year", "shift");

-- CreateIndex
CREATE INDEX "Student_facultyId_departmentId_idx" ON "Student"("facultyId", "departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentCodeSequence_year_degreeType_key" ON "StudentCodeSequence"("year", "degreeType");

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminSuperadminConversation" ADD CONSTRAINT "AdminSuperadminConversation_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminSuperadminConversation" ADD CONSTRAINT "AdminSuperadminConversation_superadminId_fkey" FOREIGN KEY ("superadminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminSuperadminMessage" ADD CONSTRAINT "AdminSuperadminMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AdminSuperadminConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminSuperadminMessage" ADD CONSTRAINT "AdminSuperadminMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentBalance" ADD CONSTRAINT "StudentBalance_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student"("studentCode") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SemesterFee" ADD CONSTRAINT "SemesterFee_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentTransaction" ADD CONSTRAINT "StudentTransaction_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student"("studentCode") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentTransaction" ADD CONSTRAINT "StudentTransaction_semesterFeeId_fkey" FOREIGN KEY ("semesterFeeId") REFERENCES "SemesterFee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentTransaction" ADD CONSTRAINT "StudentTransaction_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "StudentPaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentTransaction" ADD CONSTRAINT "StudentTransaction_studentBalanceId_fkey" FOREIGN KEY ("studentBalanceId") REFERENCES "StudentBalance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentPin" ADD CONSTRAINT "PaymentPin_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student"("studentCode") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student"("studentCode") ON DELETE RESTRICT ON UPDATE CASCADE;
