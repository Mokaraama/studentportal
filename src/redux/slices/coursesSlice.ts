import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
// Faculty field is now a string ID instead of FacultyCode enum

interface Course {
  id: string
  courseCode: string
  name: string
  credits: number
  semesterOffered: number
  faculty: string
  departmentId?: string
  isActive: boolean
}

interface CoursesState {
  courses: Course[]
  selectedCourse: Course | null
  loading: boolean
  filters: {
    faculty?: string
    department?: string
    semester?: number
  }
}

const initialState: CoursesState = {
  courses: [],
  selectedCourse: null,
  loading: false,
  filters: {},
}

const coursesSlice = createSlice({
  name: "courses",
  initialState,
  reducers: {
    setCourses: (state, action: PayloadAction<Course[]>) => {
      state.courses = action.payload
    },
    addCourse: (state, action: PayloadAction<Course>) => {
      state.courses.push(action.payload)
    },
    updateCourse: (state, action: PayloadAction<Course>) => {
      const index = state.courses.findIndex((c) => c.courseCode === action.payload.courseCode)
      if (index !== -1) {
        state.courses[index] = action.payload
      }
    },
    removeCourse: (state, action: PayloadAction<string>) => {
      state.courses = state.courses.filter((c) => c.courseCode !== action.payload)
    },
    setSelectedCourse: (state, action: PayloadAction<Course | null>) => {
      state.selectedCourse = action.payload
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    setFilters: (state, action: PayloadAction<CoursesState["filters"]>) => {
      state.filters = { ...state.filters, ...action.payload }
    },
    clearFilters: (state) => {
      state.filters = {}
    },
  },
})

export const {
  setCourses,
  addCourse,
  updateCourse,
  removeCourse,
  setSelectedCourse,
  setLoading,
  setFilters,
  clearFilters,
} = coursesSlice.actions

export default coursesSlice.reducer
