/*
  Warnings:

  - You are about to drop the column `faculty` on the `StudentCodeSequence` table. All the data in the column will be lost.
  - You are about to drop the column `shift` on the `StudentCodeSequence` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[year,degreeType]` on the table `StudentCodeSequence` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `degreeType` to the `StudentCodeSequence` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DegreeType" AS ENUM ('BACHELOR', 'MASTER');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('card', 'Stripe', 'cash');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'success', 'feiled');

-- DropIndex
DROP INDEX "StudentCodeSequence_year_faculty_shift_key";

-- AlterTable
ALTER TABLE "Department" ADD COLUMN     "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR';

-- AlterTable
ALTER TABLE "Faculty" ADD COLUMN     "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR';

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "degreeType" "DegreeType" NOT NULL DEFAULT 'BACHELOR';

-- AlterTable
ALTER TABLE "StudentCodeSequence" DROP COLUMN "faculty",
DROP COLUMN "shift",
ADD COLUMN     "degreeType" "DegreeType" NOT NULL;

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "studentCode" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'usd',
    "method" "PaymentMethod" NOT NULL DEFAULT 'card',
    "stripePaymentIntentId" TEXT,
    "stripeChargeId" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripePaymentIntentId_key" ON "Payment"("stripePaymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripeChargeId_key" ON "Payment"("stripeChargeId");

-- CreateIndex
CREATE INDEX "Department_degreeType_idx" ON "Department"("degreeType");

-- CreateIndex
CREATE INDEX "Faculty_degreeType_idx" ON "Faculty"("degreeType");

-- CreateIndex
CREATE UNIQUE INDEX "StudentCodeSequence_year_degreeType_key" ON "StudentCodeSequence"("year", "degreeType");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
