-- AlterTable
ALTER TABLE "AcademicRecord" ADD COLUMN     "feePaid" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "lecturerEmail" TEXT,
ADD COLUMN     "lecturerName" TEXT,
ADD COLUMN     "lecturerPhone" TEXT;

-- AlterTable
ALTER TABLE "Result" ADD COLUMN     "totalScore" DOUBLE PRECISION,
ALTER COLUMN "examScore" DROP NOT NULL,
ALTER COLUMN "courseworkScore" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "isScholarship" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
