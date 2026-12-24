import { createSlice, type PayloadAction } from "@reduxjs/toolkit"

interface Result {
  id: string
  studentCode: string
  courseCode: string
  courseName: string
  // credits may be a number or string depending on
  credits?: number | string
  // semester and academicYear can be numbers or strings in some API shapes
  semester: number | string
  academicYear: number | string
  // exam/coursework/total may be missing or null when not provided by API
  examScore?: number | string | null
  courseworkScore?: number | string | null
  totalScore?: number | null
  finalGrade: string
  createdAt: string
}

interface ResultsState {
  results: Result[]
  loading: boolean
  filters: {
    semester?: number
    academicYear?: number
    courseCode?: string
  }
}

const initialState: ResultsState = {
  results: [],
  loading: false,
  filters: {},
}

const resultsSlice = createSlice({
  name: "results",
  initialState,
  reducers: {
    setResults: (state, action: PayloadAction<Result[]>) => {
      state.results = action.payload
    },
    addResult: (state, action: PayloadAction<Result>) => {
      state.results.push(action.payload)
    },
    updateResult: (state, action: PayloadAction<Result>) => {
      const index = state.results.findIndex((r) => r.id === action.payload.id)
      if (index !== -1) {
        state.results[index] = action.payload
      }
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    setFilters: (state, action: PayloadAction<ResultsState["filters"]>) => {
      state.filters = { ...state.filters, ...action.payload }
    },
    clearFilters: (state) => {
      state.filters = {}
    },
  },
})

export const { setResults, addResult, updateResult, setLoading, setFilters, clearFilters } = resultsSlice.actions

export default resultsSlice.reducer
