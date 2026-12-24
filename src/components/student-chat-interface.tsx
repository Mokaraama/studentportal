"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { Send, Paperclip, MoreVertical, Phone, Video, Search,  ArrowLeft } from "lucide-react";
import { Toaster, toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import Pusher from 'pusher-js';

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  status: 'SENT' | 'DELIVERED' | 'SEEN';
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
    phone: string;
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

interface StudentChatInterfaceProps {
  onBack?: () => void;
  showBackButton?: boolean;
}

import { useRouter } from "next/navigation";

export default function StudentChatInterface({ onBack, showBackButton = true }: StudentChatInterfaceProps) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<null | HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  // New chat dialog state
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const [availableAdmins, setAvailableAdmins] = useState<Array<{ id: string; name?: string; email?: string }>>([]);
  const [selectedAdminId, setSelectedAdminId] = useState("");
  const [subject, setSubject] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [existingConversation, setExistingConversation] = useState<Conversation | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    try {
      const response = await apiClient.get<{ conversations: Conversation[] }>("/api/helpdesk/conversations");
      if (response.success && response.data?.conversations) {
        const normalized = response.data.conversations.map((c) => ({
          ...c,
          priority: toPriorityLabel(c.priority)
        }));
        setConversations(normalized);
        // Auto-select first conversation if none is active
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

  const markConversationAsRead = useCallback(async (conversationId: string, messagesList: Message[]) => {
    try {
      const targetMessages = messagesList.filter(
        (msg) =>
          msg.senderRole !== "STUDENT" &&
          (msg.status === "SENT" || msg.status === "DELIVERED")
      );

      for (const message of targetMessages) {
        await apiClient.patch(`/api/helpdesk/conversations/${conversationId}/messages/${message.id}/status`, {
          status: "SEEN",
        });
      }
    } catch (error) {
      console.error("Error marking student conversation as read:", error);
    }
  }, []);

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
  }, [markConversationAsRead]);

  // Send message
  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConversation) return;

    try {
      setSending(true);
      const response = await apiClient.post<{ message: Message }>(`/api/helpdesk/conversations/${activeConversation.id}/messages`, {
        message: newMessage
      });

      const sentMessage = response.data?.message;
      if (response.success && sentMessage) {
        setMessages(prev => [...prev, sentMessage]);
        setNewMessage("");
        // Update conversation's last message
        setActiveConversation(prev => prev ? {
          ...prev,
          lastMessageText: newMessage,
          lastMessageAt: new Date().toISOString()
        } : null);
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

  // Setup Pusher for real-time updates
  useEffect(() => {
    if (!activeConversation) return;
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) {
      console.warn("Pusher env not configured; skipping realtime for student chat.");
      return;
    }

    const pusher = new Pusher(key, {
      cluster,
    });

    const channel = pusher.subscribe(`conversation-${activeConversation.id}`);
    
    channel.bind('new-message', (data: Message) => {
      setMessages(prev => [...prev, data]);
      // Update conversation's last message
      setActiveConversation(prev => prev ? {
        ...prev,
        lastMessageText: data.text,
        lastMessageAt: data.createdAt
      } : null);
    });

    channel.bind('message-status-update', (data: { messageId: string; status: string; deliveredAt?: string; seenAt?: string }) => {
      setMessages(prev => prev.map(msg => 
        msg.id === data.messageId 
          ? { 
              ...msg, 
              status: data.status as 'SENT' | 'DELIVERED' | 'SEEN',
              deliveredAt: data.deliveredAt,
              seenAt: data.seenAt
            }
          : msg
      ));
    });

    channel.bind('messages-delivered', (data: { userId: string; userRole: string; deliveredAt: string; count: number }) => {
      // Update message statuses in bulk
      setMessages(prev => prev.map(msg => 
        msg.senderRole !== 'STUDENT' && (msg.status === 'SENT' || msg.status === 'DELIVERED')
          ? { ...msg, status: 'DELIVERED' as const, deliveredAt: data.deliveredAt }
          : msg
      ));
    });

    return () => {
      pusher.unsubscribe(`conversation-${activeConversation.id}`);
    };
  }, [activeConversation]);

  // Initial data fetch
  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Calculate total unread messages
  const totalUnread = conversations.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);

  // Handle conversation click to mark messages as read
  const handleConversationClick = async (conversation: Conversation) => {
    // If there are unread messages, mark them as read locally and update global total
    if (conversation.unreadCount && conversation.unreadCount > 0) {
      setConversations(prev => {
        const updated = prev.map(c =>
          c.id === conversation.id
            ? { ...c, unreadCount: 0 }
            : c
        );
        const totalUnread = updated.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
        window.dispatchEvent(new CustomEvent('helpdeskUnreadCleared', { detail: { count: totalUnread } }));
        return updated;
      });
    }
    setActiveConversation(conversation);
  };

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

  // Mark admin messages as SEEN when they become visible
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

            // Only mark admin messages, not already seen
            if (msg.senderRole !== 'STUDENT' && msg.status !== 'SEEN' && !seenMessageIdsRef.current.has(messageId)) {
              seenMessageIdsRef.current.add(messageId);
              try {
                // Use PUT helper route to mark seen
                await apiClient.patch(`/api/helpdesk/conversations/${activeConversation.id}/messages/${messageId}/status`, {
                  status: 'SEEN'
                });

                // Optimistically update local state
                setMessages((prev) => prev.map((m) =>
                  m.id === messageId ? { ...m, status: 'SEEN', seenAt: new Date().toISOString() } : m
                ));
              } catch (err) {
                console.warn('markSeen error', err);
              }
            }
          }
        });
      },
      { threshold: 0.6 }
    );

    const nodes = document.querySelectorAll('[data-message-id]');
    nodes.forEach((node) => observer.observe(node));

    return () => {
      observer.disconnect();
    };
  }, [activeConversation, messages]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'SEEN':
        return <span className="text-blue-800">✓✓</span>;
      case 'DELIVERED':
        return <span className="text-gray-500">✓✓</span>;
      default:
        return <span className="text-gray-200">✓</span>;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'destructive';
      case 'HIGH': return 'destructive';
      case 'MEDIUM': return 'secondary';
      case 'NORMAL': return 'secondary';
      case 'LOW': return 'outline';
      default: return 'secondary';
    }
  };

  const toPriorityLabel = (value: string | number): 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT' => {
    if (typeof value === 'number') {
      switch (value) {
        case 1: return 'LOW';
        case 2: return 'NORMAL';
        case 3: return 'HIGH';
        case 4: return 'URGENT';
        default: return 'NORMAL';
      }
    }
    if (value === 'MEDIUM') return 'NORMAL';
    const v = (value || '').toString().toUpperCase();
    return v === 'LOW' || v === 'NORMAL' || v === 'HIGH' || v === 'URGENT' ? (v as 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT') : 'NORMAL';
  };

  // Date helpers for separators
  const isSameDay = (a: Date, b: Date) => {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  };

  const getDayLabel = (date: Date) => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (isSameDay(date, today)) return "Today";
    if (isSameDay(date, yesterday)) return "Yesterday";
    return date.toLocaleDateString();
  };

  // Load admins when opening new conversation dialog
  useEffect(() => {
    const fetchAdmins = async () => {
      try {
        const response = await apiClient.get<Array<{ id: string; userId?: string; name?: string; email?: string }>>("/api/helpdesk/admin-emails");
        if (response.success && Array.isArray(response.data)) {
          setAvailableAdmins(response.data.map(a => ({ id: a.id, name: a.name, email: a.email })));
        } else {
          const fallback = await apiClient.get<{ success: boolean; data?: Array<{ id: string; email: string }> }>("/api/student/helpdesk/admins");
          if (fallback.success && Array.isArray(fallback.data)) {
            setAvailableAdmins(fallback.data.map(a => ({ id: a.id, email: a.email })));
          } else {
            toast.error(fallback.error?.message || "No admins available");
          }
        }
      } catch (err) {
        console.warn("fetchAdmins error", err);
        toast.error("Failed to load available admins");
      }
    };
    if (newConversationOpen) {
      fetchAdmins();
      setExistingConversation(null);
      setSelectedAdminId("");
    }
  }, [newConversationOpen]);

  // Check for existing conversation when admin is selected
  useEffect(() => {
    const checkExistingConversation = async () => {
      if (!selectedAdminId || !newConversationOpen) {
        setExistingConversation(null);
        return;
      }
      
      try {
        const response = await apiClient.get<{ conversations: Conversation[] }>("/api/helpdesk/conversations");
        if (response.success && response.data?.conversations) {
          const existing = response.data.conversations.find(
            conv => conv.assignedAdmin?.id === selectedAdminId && conv.isActive
          );
          if (existing) {
            setExistingConversation(existing);
          } else {
            setExistingConversation(null);
          }
        }
      } catch (err) {
        console.warn("checkExistingConversation error", err);
      }
    };
    
    checkExistingConversation();
  }, [selectedAdminId, newConversationOpen]);

  const createConversation = async () => {
    if (!selectedAdminId || !subject.trim() || !initialMessage.trim()) {
      toast.error("Please select admin and fill title and message");
      return;
    }
    
    // If there's an existing conversation, switch to it instead
    if (existingConversation) {
      setActiveConversation(existingConversation);
      setNewConversationOpen(false);
      setSubject("");
      setInitialMessage("");
      setSelectedAdminId("");
      toast.info("Switched to existing conversation");
      return;
    }
    
    try {
      setCreating(true);
      const resp = await apiClient.post<{ conversation: Conversation }>("/api/helpdesk/conversations", {
        departmentType: "ADMINISTRATION",
        requestType: "INFORMATION_REQUEST",
        priority: "NORMAL",
        subject,
        message: initialMessage,
        assignedAdminId: selectedAdminId,
      });
      if (resp.success && resp.data?.conversation) {
        const conv = resp.data.conversation;
        const newConv: Conversation = {
          ...conv,
          priority: toPriorityLabel(conv.priority)
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversation(newConv);
        setNewConversationOpen(false);
        setSubject("");
        setInitialMessage("");
        setSelectedAdminId("");
        toast.success("Conversation created");
      } else {
        // Check if it's a duplicate error
        if (resp.error?.code === "CONFLICT") {
          // Try to get existingConversationId from error details or message
          const errorWithDetails = resp.error as { code: string; message: string; existingConversationId?: string };
          if (errorWithDetails.existingConversationId) {
            // Find and switch to existing conversation
            const existing = conversations.find(c => c.id === errorWithDetails.existingConversationId);
            if (existing) {
              setActiveConversation(existing);
              setNewConversationOpen(false);
              setSubject("");
              setInitialMessage("");
              setSelectedAdminId("");
              toast.info("You already have a conversation with this admin. Switched to existing conversation.");
            } else {
              toast.error(resp.error?.message || "You already have a conversation with this admin");
            }
          } else {
            toast.error(resp.error?.message || "You already have a conversation with this admin");
          }
        } else {
          toast.error(resp.error?.message || "Failed to create conversation");
        }
      }
    } catch (e) {
      console.warn("createConversation error", e);
      toast.error("Failed to create conversation");
    } finally {
      setCreating(false);
    }
  };

  if (!activeConversation) {
    return (
      <div className="flex h-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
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
              <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Helpdesk</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">Get support from admins</p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className="text-gray-500 dark:text-gray-400 text-sm">No conversations yet</p>
              <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">Start a new chat to get help</p>
            </div>
          </div>
          <div className="p-6 border-t border-gray-200/50 dark:border-gray-700/50 sticky bottom-0 bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm">
            <Button 
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
              onClick={() => setNewConversationOpen(true)}
            >
              Start New Chat
            </Button>
          </div>
        </div>
        {/* Right area placeholder */}
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-24 h-24 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl">
              <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-gray-700 dark:text-gray-200 mb-2">Welcome to Helpdesk</h3>
            <p className="text-gray-500 dark:text-gray-400 max-w-md">Start a conversation with an admin to get assistance with your queries and issues.</p>
          </div>
        </div>

        {/* New Conversation Dialog */}
        <Dialog open={newConversationOpen} onOpenChange={setNewConversationOpen}>
          <DialogContent className="max-w-2xl bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm border-0 shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Start New Conversation</DialogTitle>
            </DialogHeader>
            <div className="space-y-6 py-4">
              <div>
                <Label htmlFor="admin" className="text-sm font-medium text-gray-700 dark:text-gray-300">Select Admin *</Label>
                <Select value={selectedAdminId} onValueChange={setSelectedAdminId}>
                  <SelectTrigger className="mt-2 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200">
                    <SelectValue placeholder="Choose an admin" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-gray-700 border-0 shadow-lg">
                    {availableAdmins.map((admin) => (
                      <SelectItem key={admin.id} value={admin.id} className="focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-colors duration-150">
                        {admin.name || admin.email || "Unknown Admin"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {existingConversation && (
                  <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md">
                    <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                      You already have an active conversation with this admin
                    </p>
                    <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">
                      Subject: {existingConversation.subject}
                    </p>
                    <Button
                      variant="link"
                      size="sm"
                      className="mt-2 p-0 h-auto text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
                      onClick={() => {
                        setActiveConversation(existingConversation);
                        setNewConversationOpen(false);
                        setSubject("");
                        setInitialMessage("");
                        setSelectedAdminId("");
                      }}
                    >
                      Continue existing conversation →
                    </Button>
                  </div>
                )}
              </div>
              <div>
                <Label htmlFor="subject" className="text-sm font-medium text-gray-700 dark:text-gray-300">Title *</Label>
                <Input 
                  id="subject" 
                  value={subject} 
                  onChange={(e) => setSubject(e.target.value)} 
                  placeholder="Short title of your issue" 
                  className="mt-2 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                />
              </div>
              <div>
                <Label htmlFor="message" className="text-sm font-medium text-gray-700 dark:text-gray-300">Message *</Label>
                <Textarea 
                  id="message" 
                  rows={5} 
                  value={initialMessage} 
                  onChange={(e) => setInitialMessage(e.target.value)} 
                  placeholder="Describe your issue..." 
                  className="mt-2 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button 
                variant="outline" 
                onClick={() => setNewConversationOpen(false)}
                className="border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all duration-200"
              >
                Cancel
              </Button>
              <Button 
                onClick={createConversation} 
                disabled={creating || (existingConversation !== null)}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:transform-none disabled:opacity-50"
              >
                {creating ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Creating...
                  </div>
                ) : existingConversation ? "Continue Existing Conversation" : "Start Conversation"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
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
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Helpdesk
                </h2>
                {totalUnread > 0 && (
                  <Badge variant="destructive" className="h-5 w-5 flex items-center justify-center p-0">
                    {totalUnread}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Your conversations</p>
            </div>
          </div>
          <Button 
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
            onClick={() => setNewConversationOpen(true)}
          >
            Start New Chat
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`p-4 rounded-2xl cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg ${
                activeConversation?.id === conversation.id 
                  ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105' 
                  : 'bg-white/70 dark:bg-gray-700/70 hover:bg-white/90 dark:hover:bg-gray-700/90 shadow-md'
              }`}
              onClick={() => handleConversationClick(conversation)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className={`font-semibold truncate ${activeConversation?.id === conversation.id ? 'text-white' : 'text-gray-900 dark:text-white'}`}>
                      {conversation.assignedAdmin?.name || conversation.assignedAdmin?.user?.email || conversation.assignedAdmin?.email || conversation.subject}
                    </h3>
                    <Badge 
                      variant={getPriorityColor(toPriorityLabel(conversation.priority))}
                      className={activeConversation?.id === conversation.id ? 'bg-white/20 text-white border-white/30' : ''}
                    >
                      {toPriorityLabel(conversation.priority)}
                    </Badge>
                  </div>
                  <p className={`text-sm truncate mb-1 ${activeConversation?.id === conversation.id ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'}`}>
                    {conversation.lastMessageText || "No messages yet"}
                  </p>
                  <p className={`text-xs ${activeConversation?.id === conversation.id ? 'text-blue-200' : 'text-gray-400 dark:text-gray-500'}`}>
                    {conversation.lastMessageAt ? new Date(conversation.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}
                  </p>
                </div>
                {conversation.unreadCount && conversation.unreadCount > 0 && (
                  <Badge 
                    variant="destructive" 
                    className={`ml-2 ${activeConversation?.id === conversation.id ? 'bg-white text-red-600' : ''}`}
                  >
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
                  <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                    {activeConversation.assignedAdmin?.name?.[0] || 'A'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                    {activeConversation.assignedAdmin?.name || activeConversation.assignedAdmin?.user?.email || activeConversation.assignedAdmin?.email || 'Admin'}
                  </h3>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${activeConversation.status === 'OPEN' ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {activeConversation.status === 'OPEN' ? 'Online' : 'Offline'}
                    </p>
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
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          )}
          {
            messages.map((message, index) => {
              const currentDate = new Date(message.createdAt);
              const prevMessage = index > 0 ? messages[index - 1] : null;
              const shouldShowDate = !prevMessage || !isSameDay(currentDate, new Date(prevMessage.createdAt));

              return (
                <div key={message.id}>
                  {shouldShowDate && (
                    <div className="flex items-center justify-center my-6">
                      <span className="text-xs bg-white/80 dark:bg-gray-700/80 text-gray-600 dark:text-gray-300 px-4 py-2 rounded-full shadow-md backdrop-blur-sm">
                        {getDayLabel(currentDate)}
                      </span>
                    </div>
                  )}
                  <div
                    className={`flex ${message.senderRole === 'STUDENT' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      data-message-id={message.id}
                      className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl shadow-lg backdrop-blur-sm transition-all duration-200 hover:shadow-xl ${
                        message.senderRole === 'STUDENT'
                          ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-br-none'
                          : 'bg-white/90 dark:bg-gray-700/90 text-gray-900 dark:text-gray-100 rounded-bl-none border border-gray-200/50 dark:border-gray-600/50'
                      }`}
                    >
                      {message.isSystem ? (
                        <p className="text-sm italic text-center">{message.text}</p>
                      ) : (
                        <p className="leading-relaxed">{message.text}</p>
                      )}
                      <div className={`flex items-center justify-end mt-2 text-xs ${message.senderRole === 'STUDENT' ? 'text-blue-100' : 'text-gray-500'}`}>
                        <span className="mr-2">
                          {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {message.senderRole === 'STUDENT' && !message.isSystem && (
                          <span>{getStatusIcon(message.status)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          }
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-t border-gray-200/50 dark:border-gray-700/50 p-6 shadow-lg">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              className="hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200 rounded-2xl"
            >
              <Paperclip className="h-5 w-5" />
            </Button>
            <Input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 rounded-2xl backdrop-blur-sm bg-white/50 dark:bg-gray-700/50"
              onKeyPress={handleKeyPress}
              disabled={sending}
            />
            <Button 
              onClick={sendMessage} 
              disabled={sending || !newMessage.trim()}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:transform-none disabled:opacity-50 rounded-2xl"
            >
              {sending ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <Send className="h-5 w-5" />
              )}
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

        {/* New Conversation Dialog */}
        <Dialog open={newConversationOpen} onOpenChange={setNewConversationOpen}>
          <DialogContent className="max-w-2xl bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm border-0 shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Start New Conversation</DialogTitle>
            </DialogHeader>
            <div className="space-y-6 py-4">
              <div>
                <Label htmlFor="admin" className="text-sm font-medium text-gray-700 dark:text-gray-300">Select Admin *</Label>
                <Select value={selectedAdminId} onValueChange={setSelectedAdminId}>
                  <SelectTrigger className="mt-2 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200">
                    <SelectValue placeholder="Choose an admin" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-gray-700 border-0 shadow-lg">
                    {availableAdmins.map((admin) => (
                      <SelectItem key={admin.id} value={admin.id} className="focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-colors duration-150">
                        {admin.name || admin.email || "Unknown Admin"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {existingConversation && (
                  <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md">
                    <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                      You already have an active conversation with this admin
                    </p>
                    <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">
                      Subject: {existingConversation.subject}
                    </p>
                    <Button
                      variant="link"
                      size="sm"
                      className="mt-2 p-0 h-auto text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
                      onClick={() => {
                        setActiveConversation(existingConversation);
                        setNewConversationOpen(false);
                        setSubject("");
                        setInitialMessage("");
                        setSelectedAdminId("");
                      }}
                    >
                      Continue existing conversation →
                    </Button>
                  </div>
                )}
              </div>
              <div>
                <Label htmlFor="subject" className="text-sm font-medium text-gray-700 dark:text-gray-300">Title *</Label>
                <Input 
                  id="subject" 
                  value={subject} 
                  onChange={(e) => setSubject(e.target.value)} 
                  placeholder="Short title of your issue" 
                  className="mt-2 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                />
              </div>
              <div>
                <Label htmlFor="message" className="text-sm font-medium text-gray-700 dark:text-gray-300">Message *</Label>
                <Textarea 
                  id="message" 
                  rows={5} 
                  value={initialMessage} 
                  onChange={(e) => setInitialMessage(e.target.value)} 
                  placeholder="Describe your issue..." 
                  className="mt-2 border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button 
                variant="outline" 
                onClick={() => setNewConversationOpen(false)}
                className="border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all duration-200"
              >
                Cancel
              </Button>
              <Button 
                onClick={createConversation} 
                disabled={creating || (existingConversation !== null)}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:transform-none disabled:opacity-50"
              >
                {creating ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Creating...
                  </div>
                ) : existingConversation ? "Continue Existing Conversation" : "Start Conversation"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}