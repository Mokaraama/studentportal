-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('SENT', 'DELIVERED', 'SEEN');

-- AlterEnum
ALTER TYPE "FacultyCode" ADD VALUE 'FL';

-- AlterTable
ALTER TABLE "HelpdeskConversation" ADD COLUMN     "closingRemark" TEXT;
