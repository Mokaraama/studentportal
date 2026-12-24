// types/academic.ts
export interface AcademicRecord {
  id: string;
  studentCode: string;
  name: string;
  faculty: string;
  shift: string;
  currentSemester: number;
  results: CourseResult[];
  academicRecords: SemesterRecord[];
}

export interface CourseResult {
  courseCode: string;
  course: {
    name: string;
  };
  totalScore: number;
  finalGrade: string;
  semester: number;
}

export interface SemesterRecord {
  semester: number;
  semesterGPA: number;
  cumulativeGPA: number;
  creditsEarned: number;
}

export default function Page() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">Student Results</h1>
    </div>
  )
}
