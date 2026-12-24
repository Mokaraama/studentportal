"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Toaster, toast } from "sonner";
import Pusher from "pusher-js";  
import { Send, Paperclip, MoreVertical, Phone, Video, Search, ArrowLeft, UserPlus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  fetchAdminSuperadminConversations,
  fetchAdminSuperadminMessages,
  fetchAvailableSuperadmins,
  sendAdminSuperadminMessage,
  createAdminSuperadminConversation,
  setActiveConversation,
  updateConversationUnread,
  addMessage,
  updateMessageStatusLocal,
  updateMessageStatus,
} from "@/redux/slices/adminSuperadminChatSlice";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface AdminSuperadminChatInterfaceProps {
  onBack?: () => void;
  showBackButton?: boolean;
}

export default function AdminSuperadminChatInterface({ onBack, showBackButton = true }: AdminSuperadminChatInterfaceProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    conversations,
    activeConversation,
    messages,
    availableSuperadmins,
    loading,
    sending,
    error,
  } = useAppSelector((state) => state.adminSuperadminChat);
  
  const currentUserRole = useAppSelector((state) => state.auth.role);
  
  const [newMessage, setNewMessage] = useState("");
  const [showNewConversationDialog, setShowNewConversationDialog] = useState(false);
  const [newConversationSubject, setNewConversationSubject] = useState("");
  const [newConversationMessage, setNewConversationMessage] = useState("");
  const [selectedSuperadminId, setSelectedSuperadminId] = useState("");
  const messagesEndRef = useRef<null | HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Mark all unread messages as read when conversation becomes active
  const markConversationAsRead = useCallback(async () => {
    if (!activeConversation) return;
    
    try {
      // Find all unread messages from the other party (superadmin for admin, admin for superadmin)
      const unreadMessages = messages.filter(msg => 
        msg.senderRole !== currentUserRole && 
        (msg.status === "SENT" || msg.status === "DELIVERED")
      );
      
      // Mark each unread message as SEEN
      for (const message of unreadMessages) {
        await dispatch(updateMessageStatus({
          conversationId: activeConversation.id,
          messageId: message.id,
          status: "SEEN"
        }));
      }
      
      // Update the conversation's unread count locally
      if (unreadMessages.length > 0 && activeConversation) {
        dispatch(updateConversationUnread({ conversationId: activeConversation.id, unreadCount: 0 }));
        dispatch(setActiveConversation({
          ...activeConversation,
          unreadCount: 0
        }));
      }
    } catch (error) {
      console.error("Error marking conversation as read:", error);
    }
  }, [activeConversation, messages, currentUserRole, dispatch]);

  const toPriorityLabel = (value: string | number): "LOW" | "NORMAL" | "HIGH" | "URGENT" => {
    if (typeof value === "number") {
      switch (value) {
        case 1:
          return "LOW";
        case 2:
          return "NORMAL";
        case 3:
          return "HIGH";
        case 4:
          return "URGENT";
        default:
          return "NORMAL";
      }
    }
    if (value === "MEDIUM") return "NORMAL";
    const v = (value || "").toString().toUpperCase();
    return v === "LOW" || v === "NORMAL" || v === "HIGH" || v === "URGENT" ? (v as "LOW" | "NORMAL" | "HIGH" | "URGENT") : "NORMAL";
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "URGENT":
        return "destructive";
      case "HIGH":
        return "destructive";
      case "MEDIUM":
      case "NORMAL":
        return "secondary";
      case "LOW":
        return "outline";
      default:
        return "secondary";
    }
  };

  const isSameDay = (a: Date, b: Date) => {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  };

  const getDayLabel = (date: Date) => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (isSameDay(date, today)) return "Today";
    if (isSameDay(date, yesterday)) return "Yesterday";
    return date.toLocaleDateString();
  };

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    await dispatch(fetchAdminSuperadminConversations());
  }, [dispatch]);

  // Fetch available superadmins
  const fetchSuperadmins = useCallback(async () => {
    await dispatch(fetchAvailableSuperadmins());
  }, [dispatch]);

  // Fetch messages for active conversation
  const fetchMessages = useCallback(async (conversationId: string) => {
    await dispatch(fetchAdminSuperadminMessages(conversationId));
  }, [dispatch]);

  // Send message
  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConversation) return;
    
    const result = await dispatch(sendAdminSuperadminMessage({
      conversationId: activeConversation.id,
      message: newMessage,
    }));
    
    if (sendAdminSuperadminMessage.fulfilled.match(result)) {
      setNewMessage("");
    }
  };

  // Create new conversation
  const createNewConversation = async () => {
    if (!selectedSuperadminId) {
      toast.error("Please select a superadmin to start a conversation");
      return;
    }

    if (!newConversationSubject.trim() || !newConversationMessage.trim()) {
      toast.error("Please enter subject and message");
      return;
    }

    const result = await dispatch(createAdminSuperadminConversation({
      subject: newConversationSubject,
      message: newConversationMessage,
      priority: "NORMAL",
      superadminId: selectedSuperadminId || undefined,
    }));

    if (createAdminSuperadminConversation.fulfilled.match(result)) {
      setShowNewConversationDialog(false);
      setNewConversationSubject("");
      setNewConversationMessage("");
      setSelectedSuperadminId("");
      toast.success("Conversation created successfully");
    }
  };

  // Pusher realtime
  useEffect(() => {
    if (!activeConversation) return;
    
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    
    if (!key || !cluster) {
      console.warn("Pusher env not configured; skipping realtime for admin-superadmin chat.");
      return;
    }
    
    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(`admin-superadmin-conversation-${activeConversation.id}`);
    
    channel.bind("new-message", (data: { id: string; text: string; senderId: string; senderRole: "ADMIN" | "SUPERADMIN"; senderName: string; status: "SENT" | "DELIVERED" | "SEEN"; deliveredAt: string | null; seenAt: string | null; isSystem: boolean; createdAt: string; updatedAt: string }) => {
      dispatch(addMessage({
        ...data,
        deliveredAt: data.deliveredAt || undefined,
        seenAt: data.seenAt || undefined
      }));
    });
    
    channel.bind("message-status-update", (data: { messageId: string; status: "SENT" | "DELIVERED" | "SEEN" }) => {
      dispatch(updateMessageStatusLocal({ messageId: data.messageId, status: data.status }));
      
      // If messages are being marked as SEEN, update the conversation unread count
      if (data.status === "SEEN" && activeConversation) {
        // Recalculate unread count by filtering out the seen message
        const updatedMessages = messages.map(msg => 
          msg.id === data.messageId ? { ...msg, status: "SEEN" } : msg
        );
        const remainingUnread = updatedMessages.filter(msg => 
          msg.senderRole !== currentUserRole && 
          (msg.status === "SENT" || msg.status === "DELIVERED")
        ).length;
        
        if (remainingUnread === 0) {
          // All messages are read, update conversation unread count
          dispatch(setActiveConversation({
            ...activeConversation,
            unreadCount: 0
          }));
        }
      }
    });
    
    channel.bind("messages-delivered", () => {
      // Mark messages from the other party as delivered
      dispatch(updateMessageStatusLocal({ 
        messageId: "", 
        status: "DELIVERED" 
      }));
    });
    
    return () => {
      pusher.unsubscribe(`admin-superadmin-conversation-${activeConversation.id}`);
    };
  }, [activeConversation, dispatch, messages, currentUserRole]);

  // Initial fetch
  useEffect(() => {
    fetchConversations();
    fetchSuperadmins();
  }, [fetchConversations, fetchSuperadmins]);

  // Fetch messages when conversation changes
  useEffect(() => {
    if (activeConversation) fetchMessages(activeConversation.id);
  }, [activeConversation, fetchMessages]);

  // Auto-scroll on messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Mark conversation as read when it becomes active
  useEffect(() => {
    if (activeConversation && messages.length > 0) {
      markConversationAsRead();
    }
  }, [activeConversation, messages.length, markConversationAsRead]);

  // Mark messages as read when new messages arrive and conversation is active
  useEffect(() => {
    if (activeConversation && messages.length > 0) {
      const timer = setTimeout(() => {
        markConversationAsRead();
      }, 1000); // Delay to allow user to see the message
      
      return () => clearTimeout(timer);
    }
  }, [messages, activeConversation, markConversationAsRead]);

  // Show error messages
  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "SEEN":
        return <span className="text-blue-500">✓✓</span>;
      case "DELIVERED":
        return <span className="text-gray-500">✓✓</span>;
      default:
        return <span className="text-gray-400">✓</span>;
    }
  };

  const getOtherPartyName = (conversation: { superadmin?: { name?: string }; admin?: { name?: string } }) => {
    // For admin, show superadmin name; for superadmin, show admin name
    return conversation.superadmin?.name || conversation.admin?.name || "Unknown";
  };

  const handleConversationSelect = async (conversation: (typeof conversations)[number]) => {
    if (conversation.unreadCount && conversation.unreadCount > 0) {
      dispatch(updateConversationUnread({ conversationId: conversation.id, unreadCount: 0 }));
    }
    dispatch(setActiveConversation({ ...conversation, unreadCount: 0 }));
    
    // Immediately fetch messages and mark as read
    if (conversation.id) {
      await fetchMessages(conversation.id);
    }
  };

  if (!activeConversation && conversations.length === 0) {
    return (
      <div className="flex h-full bg-gradient-to-br from-purple-50 to-pink-100 dark:from-gray-900 dark:to-gray-800">
        <Toaster />
        {/* Left sidebar */}
        <div className="w-80 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-r border-gray-200/50 dark:border-gray-700/50 flex flex-col shadow-xl">
          <div className="p-6 border-b border-gray-200/50 dark:border-gray-700/50 flex items-center gap-3 bg-white/50 dark:bg-gray-800/50">
            {showBackButton && (
              <Button variant="ghost" size="icon" onClick={() => (onBack ? onBack() : router.back())} className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <div>
              <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">Admin Chat</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">Chat with superadmins</p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className="text-gray-500 dark:text-gray-400 text-sm">No conversations yet</p>
              <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">Start a conversation with a superadmin</p>
            </div>
          </div>
        </div>
        {/* Right area placeholder */}
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-24 h-24 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl">
              <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-gray-700 dark:text-gray-200 mb-2">Admin Chat</h3>
            <p className="text-gray-500 dark:text-gray-400 max-w-md">Start a conversation with a superadmin to get started.</p>
            <Button 
              onClick={() => setShowNewConversationDialog(true)} 
              className="mt-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Start New Conversation
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gradient-to-br from-purple-50 to-pink-100 dark:from-gray-900 dark:to-gray-800">
      <Toaster />

      {/* Conversation List Sidebar */}
      <div className="w-80 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-r border-gray-200/50 dark:border-gray-700/50 flex flex-col shadow-xl">
        <div className="p-6 border-b border-gray-200/50 dark:border-gray-700/50 bg-white/50 dark:bg-gray-800/50">
            <div className="flex items-center gap-3 mb-4">
              {showBackButton && (
                <Button variant="ghost" size="icon" onClick={() => (onBack ? onBack() : router.back())} className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              )}
              <div className="flex-1">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">Admin Chat</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Your conversations</p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => {
                  if (onBack) {
                    onBack();
                  } else {
                    router.push('/admin/helpdesk?mode=students');
                  }
                }}
                className="border-purple-200 text-purple-600 hover:bg-purple-50"
              >
                <Users className="h-4 w-4 mr-1" />
                Student Chats
              </Button>
            </div>
          <Button 
            onClick={() => setShowNewConversationDialog(true)} 
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
          >
            <UserPlus className="h-4 w-4 mr-2" />
            New Conversation
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`p-4 rounded-2xl cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg ${
                activeConversation?.id === conversation.id
                  ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg transform scale-105"
                  : "bg-white/70 dark:bg-gray-700/70 hover:bg-white/90 dark:hover:bg-gray-700/90 shadow-md"
              }`}
              onClick={() => handleConversationSelect(conversation)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className={`font-semibold truncate ${activeConversation?.id === conversation.id ? "text-white" : "text-gray-900 dark:text-white"}`}>
                      {getOtherPartyName(conversation)}
                    </h3>
                    <Badge variant={getPriorityColor(toPriorityLabel(conversation.priority))} className={activeConversation?.id === conversation.id ? "bg-white/20 text-white border-white/30" : ""}>
                      {toPriorityLabel(conversation.priority)}
                    </Badge>
                  </div>
                  <p className={`text-sm truncate mb-1 ${activeConversation?.id === conversation.id ? "text-purple-100" : "text-gray-500 dark:text-gray-400"}`}>
                    {conversation.lastMessageText || "No messages yet"}
                  </p>
                  <p className={`text-xs ${activeConversation?.id === conversation.id ? "text-purple-200" : "text-gray-400 dark:text-gray-500"}`}>
                    {conversation.lastMessageAt ? new Date(conversation.lastMessageAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                  </p>
                </div>
                {conversation.unreadCount && conversation.unreadCount > 0 && (
                  <Badge variant="destructive" className={`ml-2 ${activeConversation?.id === conversation.id ? "bg-white text-purple-600" : ""}`}>
                    {conversation.unreadCount}
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200/50 dark:border-gray-700/50 p-6 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <Avatar className="border-2 border-white shadow-lg">
                  <AvatarImage src="/placeholder-user.jpg" />
                  <AvatarFallback className="bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                    {activeConversation && getOtherPartyName(activeConversation)?.[0] || "S"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                    {activeConversation && getOtherPartyName(activeConversation)}
                  </h3>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${activeConversation?.status === "OPEN" ? "bg-green-500 animate-pulse" : "bg-gray-400"}`}></div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{activeConversation?.status === "OPEN" ? "Online" : "Offline"}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200 rounded-2xl">
                <Search className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200 rounded-2xl">
                <Phone className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200 rounded-2xl">
                <Video className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200 rounded-2xl">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && (
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
            </div>
          )}
          {messages.map((message, index) => {
            const currentDate = new Date(message.createdAt);
            const prevMessage = index > 0 ? messages[index - 1] : null;
            const shouldShowDate = !prevMessage || !isSameDay(currentDate, new Date(prevMessage.createdAt));
            const isOwnMessage = message.senderRole === currentUserRole; // Check if message is from current user
            
            return (
              <div key={message.id}> 
                {shouldShowDate && (
                  <div className="flex items-center justify-center my-6">
                    <span className="text-xs bg-white/80 dark:bg-gray-700/80 text-gray-600 dark:text-gray-300 px-4 py-2 rounded-full shadow-md backdrop-blur-sm">
                      {getDayLabel(currentDate)}
                    </span>
                  </div>
                )}
                <div className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
                  <div
                    data-message-id={message.id}
                    className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl shadow-lg backdrop-blur-sm transition-all duration-200 hover:shadow-xl ${
                      isOwnMessage
                        ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-br-none"
                        : "bg-white/90 dark:bg-gray-700/90 text-gray-900 dark:text-gray-100 rounded-bl-none border border-gray-200/50 dark:border-gray-600/50"
                    }`}
                  >
                    {message.isSystem ? <p className="text-sm italic text-center">{message.text}</p> : <p className="leading-relaxed">{message.text}</p>}
                    <div className={`flex items-center justify-end mt-2 text-xs ${isOwnMessage ? "text-purple-100" : "text-gray-500"}`}>
                      <span className="mr-2">{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      {isOwnMessage && !message.isSystem && <span>{getStatusIcon(message.status)}</span>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-t border-gray-200/50 dark:border-gray-700/50 p-6 shadow-lg">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200 rounded-2xl">
              <Paperclip className="h-5 w-5" />
            </Button>
            <Input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-200 rounded-2xl backdrop-blur-sm bg-white/50 dark:bg-gray-700/50"
              onKeyPress={handleKeyPress}
              disabled={sending}
            />
            <Button onClick={sendMessage} disabled={sending || !newMessage.trim()} className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:transform-none disabled:opacity-50 rounded-2xl">
              {sending ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : <Send className="h-5 w-5" />}
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/*,.pdf,.doc,.docx"
            onChange={() => {
              toast.info("File upload coming soon!");
            }}
          />
        </div>
      </div>

      {/* New Conversation Dialog */}
      <Dialog open={showNewConversationDialog} onOpenChange={setShowNewConversationDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Start New Conversation</DialogTitle>
            <DialogDescription>
              Create a new conversation with a superadmin.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="superadmin">Select Superadmin</Label>
              <Select value={selectedSuperadminId} onValueChange={setSelectedSuperadminId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a superadmin" />
                </SelectTrigger>
                <SelectContent>
                  {availableSuperadmins.map((superadmin) => (
                    <SelectItem key={superadmin.id} value={superadmin.id}>
                      {superadmin.name} ({superadmin.user?.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                value={newConversationSubject}
                onChange={(e) => setNewConversationSubject(e.target.value)}
                placeholder="Enter conversation subject"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="message">Message</Label>
              <Textarea
                id="message"
                value={newConversationMessage}
                onChange={(e) => setNewConversationMessage(e.target.value)}
                placeholder="Type your message..."
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewConversationDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={createNewConversation}
              disabled={!selectedSuperadminId || !newConversationSubject.trim() || !newConversationMessage.trim()}
            >
              Start Conversation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}