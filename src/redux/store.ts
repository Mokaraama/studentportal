import { configureStore } from "@reduxjs/toolkit"
import authReducer from "./slices/authSlice"
import studentsReducer from "./slices/studentsSlice"
import resultsReducer from "./slices/resultsSlice"
import notificationsReducer from "./slices/notificationsSlice"
import coursesReducer from "./slices/coursesSlice"
import adminSuperadminChatReducer from "./slices/adminSuperadminChatSlice"
import facultiesReducer from "./slices/facultiesSlice"
import departmentsReducer from "./slices/departmentsSlice"
import timetableReducer from "./slices/timetableSlice"

export const store = configureStore({
  reducer: {
    auth: authReducer,
    students: studentsReducer,
    results: resultsReducer,
    notifications: notificationsReducer,
    courses: coursesReducer,
    adminSuperadminChat: adminSuperadminChatReducer,
    faculties: facultiesReducer,
    departments: departmentsReducer,
    timetable: timetableReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
