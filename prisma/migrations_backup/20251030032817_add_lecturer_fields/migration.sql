-- CreateTable
CREATE TABLE "StudentCodeSequence" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "faculty" "FacultyCode" NOT NULL,
    "shift" "Shift" NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentCodeSequence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentCodeSequence_year_faculty_shift_key" ON "StudentCodeSequence"("year", "faculty", "shift");
