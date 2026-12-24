import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Role } from "@prisma/client"

export interface AuthUser {
  id: string;
  name?: string;
  email?: string | null;
  phone?: string | null;
  studentCode?: string;
  mustChangePassword?: boolean;
}

export interface AuthState {
  isAuthenticated: boolean
  user: AuthUser | null
  role: Role | null
  token: string | null
  loading: boolean
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  role: null,
  token: null,
  loading: false,
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuth: (state, action: PayloadAction<{ user: AuthUser; role: Role; token: string }>) => {
      state.isAuthenticated = true
      state.user = action.payload.user
      state.role = action.payload.role
      state.token = action.payload.token
    },
    clearAuth: (state) => {
      state.isAuthenticated = false
      state.user = null
      state.role = null
      state.token = null
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    updateUser: (state, action: PayloadAction<Partial<AuthUser>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload }
      }
    },
  },
})

export const { setAuth, clearAuth, setLoading, updateUser } = authSlice.actions
export default authSlice.reducer
