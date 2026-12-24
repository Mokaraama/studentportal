"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Toaster, toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import Pusher from "pusher-js";
import { Send, Paperclip, MoreVertical, Search, Shield, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/redux/hooks";

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderRole: string; // 'ADMIN' | 'SUPERADMIN' | 'SYSTEM'
  senderName: string;
  status: "SENT" | "DELIVERED" | "SEEN";
  deliveredAt?: string;
  seenAt?: string;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Conversation {
  id: string;
  subject: string;
  status: string;
  departmentType: string;
  requestType: string;
  priority: string | number;
  isActive: boolean;
  lastMessageAt: string;
  lastMessageText: string;
  admin: {
    id: string;
    name?: string;
    email?: string;
    user?: {
      email?: string;
      name?: string;
    };
  };
  assignedSuperadmin?: {
    id: string;
    name?: string;
    email?: string;
    user?: {
      email?: string;
      name?: string;
    };
  };
  unreadCount?: number;
}

type PriorityLabel = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type BadgeVariant = "destructive" | "secondary" | "outline" | "default";

export default function SuperadminHelpdeskInterface() {
  const { user } = useAppSelector((state) => state.auth);
  const router = useRouter();
  
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<null | HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const toPriorityLabel = (value: string | number): PriorityLabel => {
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
    return v === "LOW" || v === "NORMAL" || v === "HIGH" || v === "URGENT" ? v as PriorityLabel : "NORMAL";
  };

  const getPriorityColor = (priority: string | number): BadgeVariant => {
    const priorityStr = priority.toString().toUpperCase();
    switch (priorityStr) {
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

  // Fetch conversations for superadmin
  const fetchConversations = useCallback(async () => {
    try {
      const response = await apiClient.get<{ conversations: Conversation[] }>("/api/admin-superadmin/conversations");
      if (response.success && response.data?.conversations) {
        const normalized = response.data.conversations.map((c) => ({ 
          ...c, 
          priority: toPriorityLabel(c.priority) 
        }));
        setConversations(normalized);
        if (!activeConversation && normalized.length > 0) {
          setActiveConversation(normalized[0]);
        }
      } else {
        toast.error(response.error?.message || "Failed to fetch conversations");
      }
    } catch (err) {
      console.warn("fetchConversations error", err);
      toast.error("Failed to load conversations");
    }
  }, [activeConversation]);

  const markConversationAsRead = useCallback(async (conversationId: string, fetchedMessages?: Message[]) => {
    try {
      const targetMessages = (fetchedMessages && fetchedMessages.length > 0 ? fetchedMessages : messages).filter(
        (msg) =>
          msg.senderRole !== "SUPERADMIN" &&
          (msg.status === "SENT" || msg.status === "DELIVERED")
      );

      for (const message of targetMessages) {
        await apiClient.patch(`/api/admin-superadmin/conversations/${conversationId}/messages/${message.id}/status`, {
          status: "SEEN",
        });
      }

      if (targetMessages.length > 0) {
        setConversations((prev) =>
          prev.map((conv) => (conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv))
        );
        setActiveConversation((prev) => (prev && prev.id === conversationId ? { ...prev, unreadCount: 0 } : prev));
      }
    } catch (error) {
      console.error("Error marking superadmin conversation as read:", error);
    }
  }, [messages]);

  // Fetch messages for active conversation
  const fetchMessages = useCallback(async (conversationId: string) => {
    try {
      setLoading(true);
      const response = await apiClient.get<{ messages: Message[] }>(`/api/admin-superadmin/conversations/${conversationId}/messages`);
      const fetchedMessages = response.data?.messages;
      if (response.success && fetchedMessages) {
        setMessages(fetchedMessages);
        await markConversationAsRead(conversationId, fetchedMessages);
      } else {
        toast.error(response.error?.message || "Failed to fetch messages");
      }
    } catch (err) {
      console.warn("fetchMessages error", err);
      toast.error("Failed to load messages");
    } finally {
      setLoading(false);
    }
  }, [markConversationAsRead]);

  // Send message as superadmin
  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConversation) return;
    try {
      setSending(true);
      const response = await apiClient.post<{ message: Message }>(`/api/admin-superadmin/conversations/${activeConversation.id}/messages`, {
        message: newMessage,
      });
      const sentMessage = response.data?.message;
      if (response.success && sentMessage) {
        setMessages((prev) => [...prev, sentMessage]);
        setNewMessage("");
        setActiveConversation((prev) =>
          prev
            ? {
                ...prev,
                lastMessageText: newMessage,
                lastMessageAt: new Date().toISOString(),
              }
            : null
        );
      } else {
        toast.error(response.error?.message || "Failed to send message");
      }
    } catch (err) {
      console.warn("sendMessage error", err);
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  // Pusher realtime
  useEffect(() => {
    if (!activeConversation) return;
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) {
      console.warn("Pusher env not configured; skipping realtime for superadmin chat.");
      return;
    }
    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(`admin-superadmin-conversation-${activeConversation.id}`);
    
    channel.bind("new-message", (data: Message) => {
      setMessages((prev) => [...prev, data]);
      setActiveConversation((prev) =>
        prev
          ? {
              ...prev,
              lastMessageText: data.text,
              lastMessageAt: data.createdAt,
            }
          : null
      );
    });
    
    channel.bind("message-status-update", (data: { messageId: string; status: string; deliveredAt?: string; seenAt?: string }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === data.messageId
            ? {
                ...msg,
                status: data.status as "SENT" | "DELIVERED" | "SEEN",
                deliveredAt: data.deliveredAt,
                seenAt: data.seenAt,
              }
            : msg
        )
      );
    });
    
    channel.bind("messages-delivered", (data: { userId: string; userRole: string; deliveredAt: string; count: number }) => {
      // Mark messages sent by ADMIN as delivered when superadmin receives them
      setMessages((prev) =>
        prev.map((msg) =>
          msg.senderRole !== "SUPERADMIN" && (msg.status === "SENT" || msg.status === "DELIVERED")
            ? { ...msg, status: "DELIVERED", deliveredAt: data.deliveredAt }
            : msg
        )
      );
    });
    
    return () => {
      pusher.unsubscribe(`admin-superadmin-conversation-${activeConversation.id}`);
    };
  }, [activeConversation]);

  // Initial fetch
  useEffect(() => {
    fetchConversations();
    
    // Listen for new superadmin conversations
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (key && cluster) {
      const pusher = new Pusher(key, { cluster });
      const channel = pusher.subscribe("superadmin-helpdesk");
      
      channel.bind("new-admin-conversation", (data: { conversation: { admin?: { name?: string; user?: { email?: string } }; subject?: string } }) => {
        // Refresh conversations when a new one is created
        fetchConversations();
        const adminName = data.conversation?.admin?.name || data.conversation?.admin?.user?.email || "Admin";
        toast.info(`New conversation from ${adminName}: ${data.conversation?.subject || "No subject"}`);
      });
      
      return () => {
        pusher.unsubscribe("superadmin-helpdesk");
      };
    }
  }, [fetchConversations]);

  // Fetch messages when conversation changes
  useEffect(() => {
    if (activeConversation) {
      fetchMessages(activeConversation.id);
    }
  }, [activeConversation, fetchMessages]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Mark ADMIN messages as SEEN when visible in viewport
  useEffect(() => {
    if (!activeConversation || messages.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(async (entry) => {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            const messageId = el.dataset.messageId;
            if (!messageId) return;
            const msg = messages.find((m) => m.id === messageId);
            if (!msg) return;
            if (msg.senderRole === "ADMIN" && msg.status !== "SEEN") {
              try {
                await apiClient.patch(`/api/admin-superadmin/conversations/${activeConversation.id}/messages/${messageId}/status`, { status: "SEEN" });
                setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, status: "SEEN", seenAt: new Date().toISOString() } : m)));
                setConversations((prev) => prev.map((conv) => conv.id === activeConversation.id ? { ...conv, unreadCount: 0 } : conv));
                setActiveConversation((prev) => prev ? { ...prev, unreadCount: 0 } : prev);
              } catch (err) {
                console.warn("superadmin markSeen error", err);
              }
            }
          }
        });
      },
      { threshold: 0.6 }
    );
    const nodes = document.querySelectorAll("[data-message-id]");
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [activeConversation, messages]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handleConversationSelect = async (conversation: Conversation) => {
    // Immediately clear unread count locally
    if (conversation.unreadCount && conversation.unreadCount > 0) {
      setConversations((prev) =>
        prev.map((conv) => (conv.id === conversation.id ? { ...conv, unreadCount: 0 } : conv))
      );
    }
    setActiveConversation({ ...conversation, unreadCount: 0 });
    
    // Immediately fetch messages and mark as read
    if (conversation.id) {
      await fetchMessages(conversation.id);
    }
  };

  useEffect(() => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((conv) => (conv.id === activeConversation.id ? { ...conv, unreadCount: 0 } : conv))
    );
  }, [activeConversation]);

  if (!user) return null;

  return (
    <div className="flex h-[calc(100vh-8rem)] bg-background rounded-lg border">
      <Toaster />
      
      {/* Conversations List */}
      <div className="w-80 border-r bg-muted/30">
        <div className="p-4 border-b">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-5 w-5" />
            <h2 className="text-lg font-semibold">Admin Conversations</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
              className="pl-9"
            />
          </div>
        </div>
        
        <div className="overflow-y-auto h-full">
          {conversations.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              No conversations yet
            </div>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`p-4 border-b cursor-pointer hover:bg-muted/50 transition-colors ${
                  activeConversation?.id === conversation.id ? "bg-muted" : ""
                }`}
                onClick={() => handleConversationSelect(conversation)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2 flex-1">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>
                        {conversation.admin.name?.charAt(0) || conversation.admin.email?.charAt(0) || "A"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {conversation.admin.name || conversation.admin.email || "Admin"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {conversation.subject}
                      </p>
                    </div>
                  </div>
                  {conversation.unreadCount && conversation.unreadCount > 0 && (
                    <Badge variant="destructive" className="text-xs">
                      {conversation.unreadCount}
                    </Badge>
                  )}
                </div>
                
                <div className="flex items-center justify-between">
                  <Badge variant={getPriorityColor(conversation.priority)} className="text-xs">
                    {conversation.priority}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatTime(conversation.lastMessageAt)}
                  </span>
                </div>
                
                <p className="text-sm text-muted-foreground truncate mt-1">
                  {conversation.lastMessageText}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {activeConversation ? (
          <>
            {/* Chat Header */}
            <div className="p-4 border-b bg-background">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Button variant="ghost" size="icon" onClick={() => router.back()}>
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <Avatar>
                    <AvatarFallback>
                      {activeConversation.admin.name?.charAt(0) || activeConversation.admin.email?.charAt(0) || "A"}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-semibold">
                      {activeConversation.admin.name || activeConversation.admin.email || "Admin"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {activeConversation.subject}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={getPriorityColor(activeConversation.priority)}>
                    {activeConversation.priority}
                  </Badge>
                  <Button variant="ghost" size="sm">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loading ? (
                <div className="text-center text-muted-foreground">Loading messages...</div>
              ) : messages.length === 0 ? (
                <div className="text-center text-muted-foreground">
                  No messages yet. Start the conversation!
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    data-message-id={message.id}
                    className={`flex ${message.senderRole === "SUPERADMIN" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[70%] rounded-lg px-4 py-2 ${
                        message.senderRole === "SUPERADMIN"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      <p className="text-sm">{message.text}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {formatTime(message.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="p-4 border-t bg-background">
              <div className="flex items-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx"
                />
                <Input
                  placeholder="Type a message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="flex-1"
                  disabled={sending}
                />
                <Button onClick={sendMessage} disabled={sending} size="sm">
                  {sending ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-semibold mb-2">No Conversation Selected</h3>
              <p>Select a conversation from the list to start chatting with an admin.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}