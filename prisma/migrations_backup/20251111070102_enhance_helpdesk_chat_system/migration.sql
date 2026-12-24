/*
  Warnings:

  - You are about to drop the column `closingRemark` on the `HelpdeskConversation` table. All the data in the column will be lost.
  - You are about to drop the column `readByAdmin` on the `HelpdeskMessage` table. All the data in the column will be lost.
  - Added the required column `departmentType` to the `HelpdeskConversation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requestType` to the `HelpdeskConversation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `HelpdeskMessage` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DepartmentType" AS ENUM ('IT', 'FINANCE', 'ACADEMIC', 'ADMINISTRATION', 'REGISTRY', 'LIBRARY', 'STUDENT_AFFAIRS', 'EXAMINATION', 'ADMISSION', 'HOSTEL', 'SPORTS', 'MEDICAL', 'SECURITY', 'TRANSPORT', 'CAFETERIA', 'MAINTENANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "RequestType" AS ENUM ('LOST_ID', 'TRANSCRIPT_REQUEST', 'COURSE_REGISTRATION', 'FEE_ISSUE', 'GRADE_ISSUE', 'SCHEDULE_CONFLICT', 'WITHDRAWAL_REQUEST', 'TRANSFER_REQUEST', 'COMPLAINT', 'SUGGESTION', 'INFORMATION_REQUEST', 'TECHNICAL_SUPPORT', 'LIBRARY_ISSUE', 'HOSTEL_ISSUE', 'OTHER');

-- AlterTable
ALTER TABLE "HelpdeskConversation" DROP COLUMN "closingRemark",
ADD COLUMN     "departmentType" "DepartmentType" NOT NULL,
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

-- CreateIndex
CREATE INDEX "HelpdeskConversation_departmentType_idx" ON "HelpdeskConversation"("departmentType");

-- CreateIndex
CREATE INDEX "HelpdeskConversation_isActive_idx" ON "HelpdeskConversation"("isActive");

-- CreateIndex
CREATE INDEX "HelpdeskConversation_lastMessageAt_idx" ON "HelpdeskConversation"("lastMessageAt");

-- CreateIndex
CREATE INDEX "HelpdeskMessage_status_idx" ON "HelpdeskMessage"("status");
