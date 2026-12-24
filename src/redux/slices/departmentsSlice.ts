import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit"
import { apiClient } from "@/lib/api/client"
import { DegreeType } from "@prisma/client"

export interface Department {
  id: string
  name: string
  facultyId: string
  degreeType: DegreeType
  createdAt: string
  updatedAt: string
  faculty: {
    id: string
    name: string
    displayName: string
  }
  _count?: {
    students: number
    courses: number
    admins: number
  }
}

export interface DepartmentState {
  departments: Department[]
  loading: boolean
  error: string | null
  currentDepartment: Department | null
}

const initialState: DepartmentState = {
  departments: [],
  loading: false,
  error: null,
  currentDepartment: null,
}

// Async thunks
export const fetchDepartments = createAsyncThunk(
  "departments/fetchDepartments",
  async (params?: { facultyId?: string; degree?: string }) => {
    const searchParams = new URLSearchParams()
    if (params?.facultyId) searchParams.append("facultyId", params.facultyId)
    if (params?.degree) searchParams.append("degree", params.degree)
    
    const response = await apiClient.get<Department[]>(`/api/department/get-all${searchParams.toString() ? `?${searchParams.toString()}` : ""}`)
    const list = Array.isArray(response.data) ? response.data : []
    return list
  }
)

export const createDepartment = createAsyncThunk(
  "departments/createDepartment",
  async (departmentData: { name: string; facultyId: string; degreeType: DegreeType }) => {
    const response = await apiClient.post<Department>("/api/department/create", departmentData)
    return response.data as Department
  }
)

export const updateDepartment = createAsyncThunk(
  "departments/updateDepartment",
  async ({ id, data }: { id: string; data: { name?: string; facultyId?: string; degreeType?: DegreeType } }) => {
    const response = await apiClient.put<Department>(`/api/department/update/${id}`, data)
    return response.data as Department
  }
)

export const deleteDepartment = createAsyncThunk(
  "departments/deleteDepartment",
  async (id: string) => {
    await apiClient.delete(`/api/department/delete/${id}`)
    return id
  }
)

const departmentsSlice = createSlice({
  name: "departments",
  initialState,
  reducers: {
    setCurrentDepartment: (state, action: PayloadAction<Department | null>) => {
      state.currentDepartment = action.payload
    },
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    // Fetch departments
    builder
      .addCase(fetchDepartments.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchDepartments.fulfilled, (state, action: PayloadAction<Department[]>) => {
        state.loading = false
        state.departments = action.payload
      })
      .addCase(fetchDepartments.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to fetch departments"
      })

    // Create department
    builder
      .addCase(createDepartment.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(createDepartment.fulfilled, (state, action: PayloadAction<Department>) => {
        state.loading = false
        state.departments.push(action.payload)
      })
      .addCase(createDepartment.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to create department"
      })

    // Update department
    builder
      .addCase(updateDepartment.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(updateDepartment.fulfilled, (state, action: PayloadAction<Department>) => {
        state.loading = false
        const index = state.departments.findIndex(d => d.id === action.payload.id)
        if (index !== -1) {
          state.departments[index] = action.payload
        }
        if (state.currentDepartment?.id === action.payload.id) {
          state.currentDepartment = action.payload
        }
      })
      .addCase(updateDepartment.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to update department"
      })

    // Delete department
    builder
      .addCase(deleteDepartment.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(deleteDepartment.fulfilled, (state, action: PayloadAction<string>) => {
        state.loading = false
        state.departments = state.departments.filter(d => d.id !== action.payload)
        if (state.currentDepartment?.id === action.payload) {
          state.currentDepartment = null
        }
      })
      .addCase(deleteDepartment.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || "Failed to delete department"
      })
  },
})

export const { setCurrentDepartment, clearError } = departmentsSlice.actions

// Selectors
export const selectAllDepartments = (state: { departments: DepartmentState }) => state.departments.departments
export const selectDepartmentsLoading = (state: { departments: DepartmentState }) => state.departments.loading
export const selectDepartmentsError = (state: { departments: DepartmentState }) => state.departments.error
export const selectCurrentDepartment = (state: { departments: DepartmentState }) => state.departments.currentDepartment

export default departmentsSlice.reducer
