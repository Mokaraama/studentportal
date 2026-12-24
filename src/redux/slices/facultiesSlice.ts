import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit"
import { apiClient } from "@/lib/api/client"
import { DegreeType } from "@prisma/client"

export interface Faculty {
  id: string
  name: string
  displayName: string
  degreeType: DegreeType
  createdAt: string
  updatedAt: string
  _count?: {
    departments: number
    students: number
    courses: number
  }
}

export interface FacultyState {
  faculties: Faculty[]
  loading: boolean
  error: string | null
  currentFaculty: Faculty | null
}

const initialState: FacultyState = {
  faculties: [],
  loading: false,
  error: null,
  currentFaculty: null,
}

// Async thunks
export const fetchFaculties = createAsyncThunk(
  "faculties/fetchFaculties",
  async (degree?: string) => {
    const response = await apiClient.get(`/api/faculty/get-all${degree ? `?degree=${degree}` : ""}`)
    const json = response as { data?: { data?: unknown } }
    const list = Array.isArray(json.data?.data) ? (json.data?.data as Faculty[]) : []
    return list
  }
)

export const createFaculty = createAsyncThunk(
  "faculties/createFaculty",
  async (facultyData: { name: string; displayName?: string; degreeType: DegreeType; departments?: string[] }) => {
    const response = await apiClient.post("/api/faculty/create", facultyData)
    const json = response as { data?: { data?: unknown } }
    const item = (json.data?.data || null) as Faculty | null
    return item as Faculty
  }
)

export const updateFaculty = createAsyncThunk(
  "faculties/updateFaculty",
  async ({ id, data }: { id: string; data: { name?: string; displayName?: string; degreeType?: DegreeType } }) => {
    const response = await apiClient.put(`/api/faculty/update/${id}`, data)
    const json = response as { data?: { data?: unknown } }
    const item = (json.data?.data || null) as Faculty | null
    return item as Faculty
  }
)

export const deleteFaculty = createAsyncThunk(
  "faculties/deleteFaculty",
  async (id: string) => {
    await apiClient.delete(`/api/faculty/delete/${id}`)
    return id
  }
)

const facultiesSlice = createSlice({
  name: "faculties",
  initialState,
  reducers: {
    setCurrentFaculty: (state, action: PayloadAction<Faculty | null>) => {
      state.currentFaculty = action.payload
    },
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    // Fetch faculties
    builder
      .addCase(fetchFaculties.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchFaculties.fulfilled, (state, action: PayloadAction<Faculty[]>) => {
        state.loading = false
        state.faculties = action.payload
      })
      .addCase(fetchFaculties.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to fetch faculties"
      })

    // Create faculty
    builder
      .addCase(createFaculty.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(createFaculty.fulfilled, (state, action: PayloadAction<Faculty>) => {
        state.loading = false
        state.faculties.push(action.payload)
      })
      .addCase(createFaculty.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to create faculty"
      })

    // Update faculty
    builder
      .addCase(updateFaculty.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(updateFaculty.fulfilled, (state, action: PayloadAction<Faculty>) => {
        state.loading = false
        const index = state.faculties.findIndex(f => f.id === action.payload.id)
        if (index !== -1) {
          state.faculties[index] = action.payload
        }
        if (state.currentFaculty?.id === action.payload.id) {
          state.currentFaculty = action.payload
        }
      })
      .addCase(updateFaculty.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to update faculty"
      })

    // Delete faculty
    builder
      .addCase(deleteFaculty.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(deleteFaculty.fulfilled, (state, action: PayloadAction<string>) => {
        state.loading = false
        state.faculties = state.faculties.filter(f => f.id !== action.payload)
        if (state.currentFaculty?.id === action.payload) {
          state.currentFaculty = null
        }
      })
      .addCase(deleteFaculty.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to delete faculty"
      })
  },
})

export const { setCurrentFaculty, clearError } = facultiesSlice.actions

// Selectors
export const selectAllFaculties = (state: { faculties: FacultyState }) => state.faculties.faculties
export const selectFacultiesLoading = (state: { faculties: FacultyState }) => state.faculties.loading
export const selectFacultiesError = (state: { faculties: FacultyState }) => state.faculties.error
export const selectCurrentFaculty = (state: { faculties: FacultyState }) => state.faculties.currentFaculty

export default facultiesSlice.reducer