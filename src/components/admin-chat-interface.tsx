"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send, ArrowLeft, Tag, AlertCircle } from "lucide-react";
import { Toaster, toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import Pusher from 'pusher-js';
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderRole: 'STUDENT' | 'ADMIN' | 'SUPERADMIN';
  senderName: string;
  createdAt: string;
  conversationId?: string;
  status: 'SENT' | 'DELIVERED' | 'SEEN';
  deliveredAt?: string;
  seenAt?: string;
  isSystem: boolean;
  updatedAt: string;
}

interface Conversation {
  id: string;
  subject: string;
  departmentType: string;
  requestType: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  studentName: string;
  studentCode: string;
  lastMessageAt: string;
  lastMessageText: string;
  unreadCount: number;
  assignedTo: string | null;
  createdAt: string;
}

interface AdminChatInterfaceProps {
  conversation: Conversation;
  onBack: () => void;
}

const STATUS_OPTIONS = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" }
];

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" }
];

export default function AdminChatInterface({ conversation, onBack }: AdminChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(conversation.status);
  const [priority, setPriority] = useState(conversation.priority);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [assignedAdmin, setAssignedAdmin] = useState(conversation.assignedTo || "");
  const messagesEndRef = useRef<null | HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchMessages = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiClient.get<{ messages: Message[] }>(`/api/helpdesk/conversations/${conversation.id}/messages`);
      if (response.success && response.data?.messages) {
        setMessages(response.data.messages);
      } else {
        toast.error(response.error?.message || "Failed to fetch messages");
      }
    } catch (err) {
      console.warn("fetchMessages error", err);
      toast.error("Failed to load messages");
    } finally {
      setLoading(false);
    }
  }, [conversation.id]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });

    const channel = pusher.subscribe(`conversation-${conversation.id}`);

    channel.bind('new-message', (data: Message) => {
      setMessages((prevMessages) => [...prevMessages, data]);
      if (data.senderRole === 'STUDENT') {
        toast.info("New message from student");
      }
    });

    channel.bind('message-status-update', (data: Message) => {
      setMessages((prevMessages) =>
        prevMessages.map((msg) => (msg.id === data.id ? data : msg))
      );
    });

    channel.bind('messages-delivered', (data: { conversationId: string; count: number }) => {
      if (data.conversationId === conversation.id) {
        fetchMessages();
      }
    });

    return () => {
      pusher.unsubscribe(`conversation-${conversation.id}`);
    };
  }, [conversation.id, fetchMessages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    try {
      setSending(true);
      const response = await apiClient.post(`/api/helpdesk/conversations/${conversation.id}/messages`, {
        message: newMessage,
      });

      if (response.success) {
        setNewMessage("");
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

  const updateConversationStatus = async () => {
    try {
      const response = await apiClient.put(`/api/helpdesk/conversations/${conversation.id}/status`, {
        status,
      });

      if (response.success) {
        toast.success("Conversation status updated");
        setShowStatusDialog(false);
      } else {
        toast.error(response.error?.message || "Failed to update status");
      }
    } catch (err) {
      console.warn("updateStatus error", err);
      toast.error("Failed to update status");
    }
  };

  const assignToAdmin = async () => {
    try {
      const response = await apiClient.put(`/api/helpdesk/conversations/${conversation.id}/assign`, {
        assignedTo: assignedAdmin,
      });

      if (response.success) {
        toast.success("Conversation assigned successfully");
        setShowAssignDialog(false);
      } else {
        toast.error(response.error?.message || "Failed to assign conversation");
      }
    } catch (err) {
      console.warn("assignConversation error", err);
      toast.error("Failed to assign conversation");
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "ACTIVE": return "bg-green-100 text-green-800";
      case "INACTIVE": return "bg-gray-100 text-gray-800";
      case "RESOLVED": return "bg-blue-100 text-blue-800";
      case "CLOSED": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "LOW": return "bg-gray-100 text-gray-800";
      case "MEDIUM": return "bg-yellow-100 text-yellow-800";
      case "HIGH": return "bg-orange-100 text-orange-800";
      case "URGENT": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="h-screen flex flex-col">
      <Toaster />
      
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b p-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          
          <div className="flex items-center space-x-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400">
                {conversation.studentName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {conversation.studentName} ({conversation.studentCode})
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {conversation.subject}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <Badge className={getPriorityColor(conversation.priority)}>
            <AlertCircle className="h-3 w-3 mr-1" />
            {conversation.priority}
          </Badge>
          
          <Badge className={getStatusColor(conversation.status)}>
            <Tag className="h-3 w-3 mr-1" />
            {conversation.status}
          </Badge>

          <Button variant="outline" size="sm" onClick={() => setShowStatusDialog(true)}>
            Update Status
          </Button>
          
          <Button variant="outline" size="sm" onClick={() => setShowAssignDialog(true)}>
            Assign
          </Button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900 p-6 space-y-6">
        {loading ? (
          <div className="flex justify-center items-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div>
            {messages.map((message, index) => {
              const prevMessage = index > 0 ? messages[index - 1] : null;
              const currentDate = new Date(message.createdAt);
              const isSameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
              const showDate = !prevMessage || !isSameDay(currentDate, new Date(prevMessage.createdAt));

              return (
                <div key={message.id}>
                  {showDate && (
                    <div className="flex items-center justify-center my-4">
                      <span className="text-xs bg-white/80 dark:bg-gray-700/80 text-gray-600 dark:text-gray-300 px-4 py-2 rounded-full shadow-sm">
                        {currentDate.toLocaleDateString()}
                      </span>
                    </div>
                  )}

                  <div className={`flex ${message.senderRole === 'ADMIN' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-xs lg:max-w-md xl:max-w-lg px-4 py-3 rounded-2xl shadow-md ${
                      message.senderRole === 'ADMIN'
                        ? 'bg-green-500 text-white rounded-br-none'
                        : message.isSystem
                        ? 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-bl-none'
                        : 'bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-gray-100 rounded-bl-none border border-gray-200/50 dark:border-gray-700/50'
                    }`}>
                      {message.isSystem ? (
                        <p className="text-sm italic text-center">{message.text}</p>
                      ) : (
                        <p className="leading-relaxed">{message.text}</p>
                      )}
                      <div className={`flex items-center justify-end mt-2 text-xs ${message.senderRole === 'ADMIN' ? 'text-white/80' : 'text-gray-500'}`}>
                        <span className="mr-2">
                          {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {message.senderRole === 'ADMIN' && !message.isSystem && (
                          <span>
                            {message.status === 'SEEN' ? (
                              <span className="text-blue-200">✓✓</span>
                            ) : message.status === 'DELIVERED' ? (
                              <span className="text-gray-200">✓✓</span>
                            ) : (
                              <span className="text-white/60">✓</span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input */}
      <footer className="bg-white dark:bg-gray-800 border-t p-4">
        <div className="flex items-center space-x-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..."
            className="flex-1"
            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
          />
          <Button onClick={handleSendMessage} disabled={sending}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </footer>

      {/* Status Update Dialog */}
      <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Conversation Status</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="status">Status</Label>
              <Select value={status} onValueChange={(value) => setStatus(value as Conversation["status"])}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="priority">Priority</Label>
              <Select value={priority} onValueChange={(value) => setPriority(value as Conversation["priority"])}>
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setShowStatusDialog(false)}>
              Cancel
            </Button>
            <Button onClick={updateConversationStatus}>
              Update Status
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Conversation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="assignedTo">Assign to Admin</Label>
              <Input
                id="assignedTo"
                value={assignedAdmin}
                onChange={(e) => setAssignedAdmin(e.target.value)}
                placeholder="Enter admin username or ID"
              />
            </div>
          </div>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>
              Cancel
            </Button>
            <Button onClick={assignToAdmin}>
              Assign
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}