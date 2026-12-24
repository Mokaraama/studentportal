import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit"
import { apiClient } from "@/lib/api/client"

// Types
interface AdminSuperadminMessage {
  id: string
  text: string
  senderId: string
  senderRole: "ADMIN" | "SUPERADMIN"
  senderName: string
  status: "SENT" | "DELIVERED" | "SEEN"
  deliveredAt?: string
  seenAt?: string
  isSystem: boolean
  createdAt: string
  updatedAt: string
}

interface AdminSuperadminConversation {
  id: string
  subject?: string
  status: string
  priority: string | number
  isActive: boolean
  lastMessageAt?: string
  lastMessageText?: string
  admin: {
    id: string
    name?: string
    user?: {
      email?: string
    }
  }
  superadmin: {
    id: string
    name?: string
    user?: {
      email?: string
    }
  }
  unreadCount?: number
}

interface Superadmin {
  id: string
  name?: string
  user: {
    email?: string
    createdAt?: string
  }
}

interface AdminSuperadminChatState {
  conversations: AdminSuperadminConversation[]
  activeConversation: AdminSuperadminConversation | null
  messages: AdminSuperadminMessage[]
  availableSuperadmins: Superadmin[]
  loading: boolean
  sending: boolean
  error: string | null
}

const initialState: AdminSuperadminChatState = {
  conversations: [],
  activeConversation: null,
  messages: [],
  availableSuperadmins: [],
  loading: false,
  sending: false,
  error: null,
}

// Async thunks
export const fetchAdminSuperadminConversations = createAsyncThunk(
  "adminSuperadminChat/fetchConversations",
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiClient.get<{ conversations: AdminSuperadminConversation[] }>("/api/admin-superadmin/conversations")
      if (response.success && response.data?.conversations) {
        return response.data.conversations
      } else {
        return rejectWithValue(response.error?.message || "Failed to fetch conversations")
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to fetch conversations"
      return rejectWithValue(message)
    }
  }
)

export const fetchAvailableSuperadmins = createAsyncThunk(
  "adminSuperadminChat/fetchAvailableSuperadmins",
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiClient.get<{ superadmins: Superadmin[] }>("/api/admin-superadmin/superadmins")
      if (response.success && response.data?.superadmins) {
        return response.data.superadmins
      } else {
        return rejectWithValue(response.error?.message || "Failed to fetch superadmins")
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to fetch superadmins"
      return rejectWithValue(message)
    }
  }
)

export const fetchAdminSuperadminMessages = createAsyncThunk(
  "adminSuperadminChat/fetchMessages",
  async (conversationId: string, { rejectWithValue }) => {
    try {
      const response = await apiClient.get<{ messages: AdminSuperadminMessage[] }>(`/api/admin-superadmin/conversations/${conversationId}/messages`)
      if (response.success && response.data?.messages) {
        return response.data.messages
      } else {
        return rejectWithValue(response.error?.message || "Failed to fetch messages")
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to fetch messages"
      return rejectWithValue(message)
    }
  }
)

export const sendAdminSuperadminMessage = createAsyncThunk(
  "adminSuperadminChat/sendMessage",
  async ({ conversationId, message }: { conversationId: string; message: string }, { rejectWithValue }) => {
    try {
      const response = await apiClient.post<{ message: AdminSuperadminMessage }>(`/api/admin-superadmin/conversations/${conversationId}/messages`, {
        message,
      })
      if (response.success && response.data?.message) {
        return response.data.message
      } else {
        return rejectWithValue(response.error?.message || "Failed to send message")
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to send message"
      return rejectWithValue(message)
    }
  }
)

export const createAdminSuperadminConversation = createAsyncThunk(
  "adminSuperadminChat/createConversation",
  async ({ subject, message, priority = "NORMAL", superadminId }: { 
    subject: string; 
    message: string; 
    priority?: string; 
    superadminId?: string 
  }, { rejectWithValue }) => {
    try {
      const response = await apiClient.post<{ conversation: AdminSuperadminConversation }>("/api/admin-superadmin/conversations", {
        subject,
        message,
        priority,
        superadminId,
      })
      if (response.success && response.data?.conversation) {
        return response.data.conversation
      } else {
        return rejectWithValue(response.error?.message || "Failed to create conversation")
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to create conversation"
      return rejectWithValue(message)
    }
  }
)

export const updateMessageStatus = createAsyncThunk(
  "adminSuperadminChat/updateMessageStatus",
  async ({ conversationId, messageId, status }: { conversationId: string; messageId: string; status: string }, { rejectWithValue }) => {
    try {
      const response = await apiClient.patch(`/api/admin-superadmin/conversations/${conversationId}/messages/${messageId}/status`, {
        status,
      })
      if (response.success) {
        return { messageId, status }
      } else {
        return rejectWithValue(response.error?.message || "Failed to update message status")
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to update message status"
      return rejectWithValue(message)
    }
  }
)

const adminSuperadminChatSlice = createSlice({
  name: "adminSuperadminChat",
  initialState,
  reducers: {
    setActiveConversation: (state, action: PayloadAction<AdminSuperadminConversation | null>) => {
      state.activeConversation = action.payload
    },
    updateConversationUnread: (state, action: PayloadAction<{ conversationId: string; unreadCount: number }>) => {
      const target = state.conversations.find(conv => conv.id === action.payload.conversationId)
      if (target) {
        target.unreadCount = action.payload.unreadCount
      }
      if (state.activeConversation?.id === action.payload.conversationId && state.activeConversation.unreadCount !== action.payload.unreadCount) {
        state.activeConversation = { ...state.activeConversation, unreadCount: action.payload.unreadCount }
      }
    },
    addMessage: (state, action: PayloadAction<AdminSuperadminMessage>) => {
      state.messages.push(action.payload)
      // Update last message in conversation
      if (state.activeConversation) {
        state.activeConversation.lastMessageText = action.payload.text
        state.activeConversation.lastMessageAt = action.payload.createdAt
      }
    },
    updateMessageStatusLocal: (state, action: PayloadAction<{ messageId: string; status: string }>) => {
      const message = state.messages.find(msg => msg.id === action.payload.messageId)
      if (message) {
        message.status = action.payload.status as "SENT" | "DELIVERED" | "SEEN"
      }
    },
    clearError: (state) => {
      state.error = null
    },
    resetState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // Fetch conversations
      .addCase(fetchAdminSuperadminConversations.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchAdminSuperadminConversations.fulfilled, (state, action) => {
        state.loading = false
        state.conversations = action.payload
        if (!state.activeConversation && action.payload.length > 0) {
          state.activeConversation = action.payload[0]
        }
      })
      .addCase(fetchAdminSuperadminConversations.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload as string
      })
      
      // Fetch available superadmins
      .addCase(fetchAvailableSuperadmins.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchAvailableSuperadmins.fulfilled, (state, action) => {
        state.loading = false
        state.availableSuperadmins = action.payload
      })
      .addCase(fetchAvailableSuperadmins.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload as string
      })
      
      // Fetch messages
      .addCase(fetchAdminSuperadminMessages.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchAdminSuperadminMessages.fulfilled, (state, action) => {
        state.loading = false
        state.messages = action.payload
      })
      .addCase(fetchAdminSuperadminMessages.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload as string
      })
      
      // Send message
      .addCase(sendAdminSuperadminMessage.pending, (state) => {
        state.sending = true
        state.error = null
      })
      .addCase(sendAdminSuperadminMessage.fulfilled, (state, action) => {
        state.sending = false
        state.messages.push(action.payload)
        // Update last message in conversation
        if (state.activeConversation) {
          state.activeConversation.lastMessageText = action.payload.text
          state.activeConversation.lastMessageAt = action.payload.createdAt
        }
        // Update conversation in list
        const conversationIndex = state.conversations.findIndex(c => c.id === state.activeConversation?.id)
        if (conversationIndex !== -1) {
          state.conversations[conversationIndex].lastMessageText = action.payload.text
          state.conversations[conversationIndex].lastMessageAt = action.payload.createdAt
        }
      })
      .addCase(sendAdminSuperadminMessage.rejected, (state, action) => {
        state.sending = false
        state.error = action.payload as string
      })
      
      // Create conversation
      .addCase(createAdminSuperadminConversation.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(createAdminSuperadminConversation.fulfilled, (state, action) => {
        state.loading = false
        state.conversations.unshift(action.payload)
        state.activeConversation = action.payload
      })
      .addCase(createAdminSuperadminConversation.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload as string
      })
      
      // Update message status
      .addCase(updateMessageStatus.fulfilled, (state, action) => {
        const message = state.messages.find(msg => msg.id === action.payload.messageId)
        if (message) {
          message.status = action.payload.status as "SENT" | "DELIVERED" | "SEEN"
        }
      })
  },
})

export const {
  setActiveConversation,
  updateConversationUnread,
  addMessage,
  updateMessageStatusLocal,
  clearError,
  resetState,
} = adminSuperadminChatSlice.actions

export default adminSuperadminChatSlice.reducer