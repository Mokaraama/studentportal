/*
  Warnings:

  - The values [Stripe] on the enum `PaymentMethod` will be removed. If these variants are still used in the database, this will fail.
  - The values [feiled] on the enum `PaymentStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "PaymentMethod_new" AS ENUM ('card', 'stripe', 'cash', 'zaad', 'edahab');
ALTER TABLE "public"."Payment" ALTER COLUMN "method" DROP DEFAULT;
ALTER TABLE "Payment" ALTER COLUMN "method" TYPE "PaymentMethod_new" USING ("method"::text::"PaymentMethod_new");
ALTER TYPE "PaymentMethod" RENAME TO "PaymentMethod_old";
ALTER TYPE "PaymentMethod_new" RENAME TO "PaymentMethod";
DROP TYPE "public"."PaymentMethod_old";
ALTER TABLE "Payment" ALTER COLUMN "method" SET DEFAULT 'card';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "PaymentStatus_new" AS ENUM ('pending', 'success', 'failed');
ALTER TABLE "public"."Payment" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Payment" ALTER COLUMN "status" TYPE "PaymentStatus_new" USING ("status"::text::"PaymentStatus_new");
ALTER TYPE "PaymentStatus" RENAME TO "PaymentStatus_old";
ALTER TYPE "PaymentStatus_new" RENAME TO "PaymentStatus";
DROP TYPE "public"."PaymentStatus_old";
ALTER TABLE "Payment" ALTER COLUMN "status" SET DEFAULT 'pending';
COMMIT;

-- DropForeignKey
ALTER TABLE "public"."Payment" DROP CONSTRAINT "Payment_studentCode_fkey";

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "amountCents" INTEGER,
ADD COLUMN     "createdByUserId" TEXT,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "providerRef" TEXT,
ADD COLUMN     "verifiedByAdminId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_studentCode_idx" ON "Payment"("studentCode");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");

-- CreateIndex
CREATE INDEX "Payment_date_idx" ON "Payment"("date");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student"("studentCode") ON DELETE RESTRICT ON UPDATE CASCADE;
