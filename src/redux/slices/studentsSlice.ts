import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Shift, DegreeType } from "@prisma/client"

export interface Student {
  studentCode: string
  name: string
  phone?: string
  faculty: string
  facultyId?: string
  degreeType: DegreeType
  departmentId?: string
  year: number
  shift: Shift
  currentSemester: number
  isActive: boolean
  isScholarship: boolean
}

interface StudentsState {
  students: Student[]
  selectedStudent: Student | null
  loading: boolean
  filters: {
    faculty?: string
    department?: string
    shift?: Shift
    semester?: number
    search?: string
    degreeType?: DegreeType
  }
  pagination: {
    page: number
    pageSize: number
    total: number
  }
}

const initialState: StudentsState = {
  students: [],
  selectedStudent: null,
  loading: false,
  filters: {},
  pagination: {
    page: 1,
    pageSize: 20,
    total: 0,
  },
}

const studentsSlice = createSlice({
  name: "students",
  initialState,
  reducers: {
    setStudents: (state, action: PayloadAction<Student[]>) => {
      state.students = action.payload
    },
    addStudent: (state, action: PayloadAction<Student>) => {
      state.students.push(action.payload)
    },
    updateStudent: (state, action: PayloadAction<Student>) => {
      const index = state.students.findIndex((s) => s.studentCode === action.payload.studentCode)
      if (index !== -1) {
        state.students[index] = action.payload
      }
    },
    removeStudent: (state, action: PayloadAction<string>) => {
      state.students = state.students.filter((s) => s.studentCode !== action.payload)
    },
    setSelectedStudent: (state, action: PayloadAction<Student | null>) => {
      state.selectedStudent = action.payload
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    setFilters: (state, action: PayloadAction<StudentsState["filters"]>) => {
      state.filters = { ...state.filters, ...action.payload }
    },
    clearFilters: (state) => {
      state.filters = {}
    },
    setPagination: (state, action: PayloadAction<Partial<StudentsState["pagination"]>>) => {
      state.pagination = { ...state.pagination, ...action.payload }
    },
  },
})

export const {
  setStudents,
  addStudent,
  updateStudent,
  removeStudent,
  setSelectedStudent,
  setLoading,
  setFilters,
  clearFilters,
  setPagination,
} = studentsSlice.actions

export default studentsSlice.reducer
