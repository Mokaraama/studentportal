"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Toaster, toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import Pusher from "pusher-js";
import { Send, Paperclip, MoreVertical, Phone, Video, Search, ArrowLeft, Shield } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {  useSearchParams } from 'next/navigation';

import AdminSuperadminChatInterface from "./admin-superadmin-chat-interface";

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderRole: string; // 'ADMIN' | 'STUDENT' | 'SYSTEM'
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
  student: {
    id: string;
    name: string;
    studentCode: string;
    phone?: string;
  };
  assignedAdmin?: {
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

interface AdminChatInterfaceProps {
  onBack?: () => void;
  showBackButton?: boolean;
}

export default function AdminHelpdeskInterface({ onBack, showBackButton = true }: AdminChatInterfaceProps) {
 
  const searchParams = useSearchParams();

  const [chatMode, setChatMode] = useState<"students" | "superadmin">("students"); // Toggle between student and superadmin chats

  const isSuperadminMode = (mode: string): mode is "superadmin" => {
    return mode === "superadmin";
  };

  // Read URL parameter to set initial chat mode
  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'superadmin') {
      setChatMode('superadmin');
    } else {
      setChatMode('students');
    }
  }, [searchParams]);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [, setLoading] = useState(false);
  const messagesEndRef = useRef<null | HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  
  // Superadmin ticket modal states
  const [isSuperadminModalOpen, setIsSuperadminModalOpen] = useState(false);
  const [superadminTicketSubject, setSuperadminTicketSubject] = useState("");
  const [superadminTicketMessage, setSuperadminTicketMessage] = useState("");
  const [isCreatingSuperadminTicket, setIsCreatingSuperadminTicket] = useState(false);
  const [availableSuperadmins, setAvailableSuperadmins] = useState<Array<{ id: string; name?: string; user?: { email?: string } }>>([]);
  
  const [selectedSuperadminId, setSelectedSuperadminId] = useState("");

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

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

  // const isSameDay = (a: Date, b: Date) => {
  //   return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  // };

  // const getDayLabel = (date: Date) => {
  //   const today = new Date();
  //   const yesterday = new Date();
  //   yesterday.setDate(today.getDate() - 1);
  //   if (isSameDay(date, today)) return "Today";
  //   if (isSameDay(date, yesterday)) return "Yesterday";
  //   return date.toLocaleDateString();
  // };

  // Clear unread count when helpdesk page loads
  useEffect(() => {
    // Immediately clear the unread count badge when helpdesk page is opened
    window.dispatchEvent(new CustomEvent('helpdeskUnreadCleared', { detail: { count: 0 } }));

    // Also mark all helpdesk messages as read on the server for this admin,
    // so that subsequent unread-count polls return 0 until new messages arrive.
    (async () => {
      try {
        await apiClient.post("/api/helpdesk/mark-all-read", {});
      } catch (err) {
        console.warn("mark-all-read error", err);
      }
    })();
  }, []);

  // Fetch conversations for admin
  const fetchConversations = useCallback(async () => {
    try {
      const response = await apiClient.get<{ conversations: Conversation[] }>("/api/helpdesk/conversations");
      if (response.success && response.data?.conversations) {
        const normalized = response.data.conversations.map((c) => ({ ...c, priority: toPriorityLabel(c.priority) }));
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

  // Fetch messages for active conversation
  const fetchMessages = useCallback(async (conversationId: string) => {
    try {
      setLoading(true);
      const response = await apiClient.get<{ messages: Message[] }>(`/api/helpdesk/conversations/${conversationId}/messages`);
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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Mark conversation messages as read
  const markConversationAsRead = async (conversationId: string, messages: Message[]) => {
    try {
      const unreadMessages = messages.filter(msg => 
        msg.senderRole !== "ADMIN" && 
        (msg.status === "SENT" || msg.status === "DELIVERED")
      );
      
      // Mark each unread message as SEEN
      for (const message of unreadMessages) {
        await apiClient.patch(`/api/helpdesk/conversations/${conversationId}/messages/${message.id}/status`, { 
          status: "SEEN" 
        });
      }
      
      // Update local conversation unread count and global total unread
      if (unreadMessages.length > 0) {
        setConversations(prev => {
          const updated = prev.map(conv =>
            conv.id === conversationId
              ? { ...conv, unreadCount: 0 }
              : conv
          );
          const totalUnread = updated.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
          window.dispatchEvent(new CustomEvent('helpdeskUnreadCleared', { detail: { count: totalUnread } }));
          return updated;
        });
        setActiveConversation(prev => prev && prev.id === conversationId ? { ...prev, unreadCount: 0 } : prev);
      }
    } catch (error) {
      console.error("Error marking messages as read:", error);
    }
  };

  // Send message as admin
  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConversation) return;
    try {
      setSending(true);
      const response = await apiClient.post<{ message: Message }>(`/api/helpdesk/conversations/${activeConversation.id}/messages`, {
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
      console.warn("Pusher env not configured; skipping realtime for admin chat.");
      return;
    }
    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(`conversation-${activeConversation.id}`);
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
      
      // If a student message is marked as SEEN, update the conversation unread count
      if (data.status === "SEEN") {
        setConversations((prev) => {
          const updated = prev.map((conv) =>
            conv.id === activeConversation?.id
              ? { ...conv, unreadCount: 0 }
              : conv
          );
          const totalUnread = updated.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
          window.dispatchEvent(new CustomEvent('helpdeskUnreadCleared', { detail: { count: totalUnread } }));
          return updated;
        });

        if (activeConversation) {
          setActiveConversation((prev) =>
            prev ? { ...prev, unreadCount: 0 } : null
          );
        }
      }
    });
    channel.bind("messages-delivered", (data: { userId: string; userRole: string; deliveredAt: string; count: number }) => {
      // Mark messages sent by STUDENT as delivered when admin receives them
      setMessages((prev) =>
        prev.map((msg) =>
          msg.senderRole !== "ADMIN" && (msg.status === "SENT" || msg.status === "DELIVERED")
            ? { ...msg, status: "DELIVERED", deliveredAt: data.deliveredAt }
            : msg
        )
      );
    });
    return () => {
      pusher.unsubscribe(`conversation-${activeConversation.id}`);
    };
  }, [activeConversation]);

  

  // Initial fetch
  useEffect(() => {
    fetchConversations();
    (async () => {
      try {
        const res = await apiClient.get<{ superadmins: Array<{ id: string; name?: string; user?: { email?: string } }> }>("/api/admin-superadmin/superadmins");
        if (res.success && res.data?.superadmins) {
          // Merge full superadmin list with any chatted ones; ensure uniqueness
          setAvailableSuperadmins(prev => {
            const map = new Map<string, { id: string; name?: string; user?: { email?: string } }>();
            [...res.data!.superadmins, ...prev].forEach(sa => map.set(sa.id, sa));
            return Array.from(map.values());
          });
        }
      } catch {
      }
    })();
  }, [fetchConversations]);

  // Fetch messages when conversation changes
  useEffect(() => {
    if (activeConversation) fetchMessages(activeConversation.id);
  }, [activeConversation, fetchMessages]);

  // Auto-scroll on messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Mark STUDENT messages as SEEN when visible in viewport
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
            if (msg.senderRole === "STUDENT" && msg.status !== "SEEN" && !seenMessageIdsRef.current.has(messageId)) {
              seenMessageIdsRef.current.add(messageId);
              try {
                await apiClient.patch(`/api/helpdesk/conversations/${activeConversation.id}/messages/${messageId}/status`, { status: "SEEN" });
                setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, status: "SEEN", seenAt: new Date().toISOString() } : m)));
              } catch (err) {
                console.warn("markSeen error", err);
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

  // Create superadmin ticket
  const createSuperadminTicket = async () => {
    if (!superadminTicketSubject.trim() || !superadminTicketMessage.trim()) {
      toast.error("Please fill in both subject and message");
      return;
    }

    try {
      setIsCreatingSuperadminTicket(true);
      const response = await apiClient.post<{ conversation: { id: string } }>("/api/admin-superadmin/conversations", {
        subject: superadminTicketSubject,
        message: superadminTicketMessage,
        priority: "NORMAL",
        superadminId: selectedSuperadminId || undefined,
      });

      if (response.success && response.data?.conversation) {
        toast.success("Ticket created successfully! Superadmin will respond soon.");
        setIsSuperadminModalOpen(false);
        setSuperadminTicketSubject("");
        setSuperadminTicketMessage("");
        setSelectedSuperadminId("");
        
        // Switch to superadmin mode; the admin-superadmin chat interface will fetch and show the conversation
        setChatMode("superadmin");
      } else {
        toast.error(response.error?.message || "Failed to create ticket");
      }
    } catch (err) {
      console.warn("createSuperadminTicket error", err);
      toast.error("Failed to create ticket");
    } finally {
      setIsCreatingSuperadminTicket(false);
    }
  };

  const handleConversationSelect = async (conversation: Conversation) => {
    // Immediately clear unread count locally
    if (conversation.unreadCount && conversation.unreadCount > 0) {
      setConversations(prev => {
        const updated = prev.map(conv =>
          conv.id === conversation.id ? { ...conv, unreadCount: 0 } : conv
        );
        const totalUnread = updated.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
        window.dispatchEvent(new CustomEvent('helpdeskUnreadCleared', { detail: { count: totalUnread } }));
        return updated;
      });
    }
    setActiveConversation({ ...conversation, unreadCount: 0 });
    
    // Immediately fetch messages and mark as read
    if (conversation.id) {
      await fetchMessages(conversation.id);
    }
  };

  useEffect(() => {
    if (!activeConversation) return;
    setConversations(prev => {
      let updated = false;
      const next = prev.map(conv => {
        if (conv.id === activeConversation.id && conv.unreadCount && conv.unreadCount > 0) {
          updated = true;
          return { ...conv, unreadCount: 0 };
        }
        return conv;
      });
      if (updated) {
        const totalUnread = next.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
        window.dispatchEvent(new CustomEvent('helpdeskUnreadCleared', { detail: { count: totalUnread } }));
      }
      return updated ? next : prev;
    });
  }, [activeConversation]);

  return (
    <div className="flex flex-col h-full bg-background">
      <Toaster position="top-right" />

      {/* Top header with mode toggle */}
      <div className="border-b border-border px-4 py-3 flex items-center justify-between gap-3">
        {showBackButton && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold truncate">
            {chatMode === "students" ? "Student Helpdesk" : "Superadmin Messages"}
          </h2>
          <p className="text-xs text-muted-foreground truncate">
            {chatMode === "students"
              ? "Chat with students about their requests and tickets."
              : "Coordinate with superadmins on escalated tickets."}
          </p>
        </div>
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-1">
          <Button
            variant={chatMode === "students" ? "default" : "ghost"}
            size="sm"
            className="px-3 text-xs"
            onClick={() => setChatMode("students")}
          >
            Students
          </Button>
          <Button
            variant={chatMode === "superadmin" ? "default" : "ghost"}
            size="sm"
            className="px-3 text-xs gap-1"
            onClick={() => setChatMode("superadmin")}
          >
            <Shield className="w-3 h-3" />
            Superadmin
          </Button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        {chatMode === "superadmin" && isSuperadminMode("superadmin") ? (
          <div className="flex-1">
            <AdminSuperadminChatInterface
              onBack={() => setChatMode("students")}
              showBackButton={false}
            />
          </div>
        ) : (
          <>
            {/* Conversations List */}
            <div className="w-80 border-r border-border flex flex-col bg-background">
              {/* Header inside list: search only */}
              <div className="p-4 border-b border-border">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search conversations..."
                    className="pl-8"
                  />
                </div>
              </div>

              {/* Conversations */}
              <div className="flex-1 overflow-y-auto">
                {conversations.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm px-4 text-center">
                    No student conversations yet.
                  </div>
                ) : (
                  conversations.map((convo) => (
                    <div
                      key={convo.id}
                      onClick={() => handleConversationSelect(convo)}
                      className={`p-3 border-b border-border cursor-pointer transition-colors ${
                        activeConversation?.id === convo.id
                          ? "bg-accent"
                          : "hover:bg-muted"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Avatar className="w-10 h-10">
                          <AvatarFallback>
                            {convo.student.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-sm truncate">
                              {convo.student.name}
                            </p>
                            {/* Per-conversation unread badge removed intentionally to avoid flashing counts */}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {convo.subject}
                          </p>
                          <p className="text-xs text-muted-foreground truncate mt-1">
                            {convo.lastMessageText}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Create Superadmin Ticket Button */}
              <div className="p-3 border-t border-border">
                <Button
                  onClick={() => setIsSuperadminModalOpen(true)}
                  className="w-full gap-2"
                  variant="outline"
                >
                  <Shield className="w-4 h-4" />
                  Escalate to Superadmin
                </Button>
              </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 flex flex-col">
              {activeConversation ? (
                <>
                  {/* Chat Header */}
                  <div className="p-4 border-b border-border bg-background">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-10 h-10">
                          <AvatarFallback>
                            {activeConversation.student.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <h3 className="font-semibold">
                            {activeConversation.student.name}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {activeConversation.subject}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={getPriorityColor(activeConversation.priority as string)}>
                          {activeConversation.priority}
                        </Badge>
                        <Button variant="ghost" size="sm">
                          <Phone className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Video className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.length === 0 ? (
                      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                        No messages yet.
                      </div>
                    ) : (
                      messages.map((msg) => (
                        <div
                          key={msg.id}
                          data-message-id={msg.id}
                          className={`flex ${
                            msg.senderRole === "ADMIN" ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-xs px-4 py-2 rounded-lg ${
                              msg.senderRole === "ADMIN"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            <p className="text-sm whitespace-pre-line">{msg.text}</p>
                            <p className="text-xs opacity-70 mt-1">
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Message Input */}
                  <div className="p-4 border-t border-border bg-background">
                    <div className="flex items-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Paperclip className="w-4 h-4" />
                      </Button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        hidden
                      />
                      <Input
                        placeholder="Type your message..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={handleKeyPress}
                        disabled={sending}
                      />
                      <Button
                        onClick={sendMessage}
                        disabled={sending || !newMessage.trim()}
                        size="sm"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                  Select a student conversation to start chatting.
                </div>
              )}
            </div>

            {/* Superadmin Ticket Modal */}
            {isSuperadminModalOpen && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-background rounded-lg shadow-lg p-6 w-full max-w-md">
                  <h2 className="text-lg font-semibold mb-4">Escalate to Superadmin</h2>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Select Superadmin</label>
                      <Select value={selectedSuperadminId} onValueChange={setSelectedSuperadminId}>
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Choose a superadmin (optional)" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableSuperadmins.map((sa) => (
                            <SelectItem key={sa.id} value={sa.id}>
                              {sa.name || sa.user?.email || "Superadmin"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-sm font-medium">Subject</label>
                      <Input
                        placeholder="Enter ticket subject..."
                        value={superadminTicketSubject}
                        onChange={(e) => setSuperadminTicketSubject(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Message</label>
                      <textarea
                        placeholder="Describe the issue..."
                        value={superadminTicketMessage}
                        onChange={(e) => setSuperadminTicketMessage(e.target.value)}
                        className="w-full px-3 py-2 border border-border rounded-md text-sm"
                        rows={4}
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        onClick={() => setIsSuperadminModalOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={createSuperadminTicket}
                        disabled={isCreatingSuperadminTicket}
                      >
                        {isCreatingSuperadminTicket ? "Creating..." : "Create Ticket"}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
