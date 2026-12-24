import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Shift, DegreeType } from "@prisma/client"
import { apiClient } from "@/lib/api/client"

export interface TimetableEntryDTO {
  id: string
  degreeType: DegreeType
  semester: number
  facultyId: string
  course: { id: string; courseCode: string; name: string; credits: number }
  days: string[]
  session: number
  shift?: Shift | null
  lectureHall: string
  startTime: string
  endTime: string
  notes?: string | null
}

export interface CreateRow {
  degreeType: DegreeType
  semester: number
  facultyId: string
  courseId: string
  day: string
  session: number
  shift?: Shift | null
  lectureHall: string
  startTime: string
  endTime: string
  notes?: string | null
}

interface TimetableState {
  entries: TimetableEntryDTO[]
  loading: boolean
  error?: string | null
  filters: {
    degreeType?: DegreeType
    semester?: number
    facultyId?: string
  }
}

const initialState: TimetableState = {
  entries: [],
  loading: false,
  error: null,
  filters: {},
}

const timetableSlice = createSlice({
  name: "timetable",
  initialState,
  reducers: {
    setEntries: (state, action: PayloadAction<TimetableEntryDTO[]>) => {
      state.entries = action.payload
    },
    addEntry: (state, action: PayloadAction<TimetableEntryDTO>) => {
      state.entries.push(action.payload)
    },
    updateEntry: (state, action: PayloadAction<TimetableEntryDTO>) => {
      const idx = state.entries.findIndex(e => e.id === action.payload.id)
      if (idx !== -1) state.entries[idx] = action.payload
    },
    removeEntry: (state, action: PayloadAction<string>) => {
      state.entries = state.entries.filter(e => e.id !== action.payload)
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload
    },
    setFilters: (state, action: PayloadAction<TimetableState["filters"]>) => {
      state.filters = { ...state.filters, ...action.payload }
    },
    clearFilters: (state) => {
      state.filters = {}
    },
  },
})

export const {
  setEntries,
  addEntry,
  updateEntry,
  removeEntry,
  setLoading,
  setError,
  setFilters,
  clearFilters,
} = timetableSlice.actions

export default timetableSlice.reducer

export async function fetchTimetable(params: { degreeType?: DegreeType; semester?: number; facultyId?: string }) {
  const query = new URLSearchParams()
  if (params.degreeType) query.set("degreeType", params.degreeType)
  if (typeof params.semester === "number") query.set("semester", String(params.semester))
  if (params.facultyId) query.set("facultyId", params.facultyId)
  const res = await apiClient.get<TimetableEntryDTO[]>(`/api/timetable?${query.toString()}`)
  return res
}

export async function createTimetableRows(rows: CreateRow[]) {
  const res = await apiClient.post(`/api/timetable`, { rows })
  return res
}

export async function updateTimetableEntry(id: string, data: Partial<CreateRow>) {
  const res = await apiClient.put<TimetableEntryDTO>(`/api/timetable/${id}`, data)
  return res
}

export async function deleteTimetableEntry(id: string) {
  const res = await apiClient.delete(`/api/timetable/${id}`)
  return res
}

export async function deleteTimetableForScope(params: { degreeType: DegreeType; semester: number; facultyId: string }) {
  const query = new URLSearchParams()
  query.set("degreeType", params.degreeType)
  query.set("semester", String(params.semester))
  query.set("facultyId", params.facultyId)
  const res = await apiClient.delete(`/api/timetable?${query.toString()}`)
  return res
}

export async function deleteTimetableForDay(params: { degreeType: DegreeType; semester: number; facultyId: string; day: string }) {
  const query = new URLSearchParams()
  query.set("degreeType", params.degreeType)
  query.set("semester", String(params.semester))
  query.set("facultyId", params.facultyId)
  query.set("day", params.day)
  const res = await apiClient.delete(`/api/timetable?${query.toString()}`)
  return res
}
