-- Create Admin-Superadmin Conversation table
CREATE TABLE "AdminSuperadminConversation" (
    "id" TEXT NOT NULL,
    "subject" TEXT,
    "status" "HelpdeskStatus" NOT NULL DEFAULT 'OPEN',
    "priority" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastMessageAt" TIMESTAMP(3),
    "lastMessageText" TEXT,
    "adminId" TEXT NOT NULL,
    "superadminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSuperadminConversation_pkey" PRIMARY KEY ("id")
);

-- Create Admin-Superadmin Message table
CREATE TABLE "AdminSuperadminMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "status" "MessageStatus" NOT NULL DEFAULT 'SENT',
    "deliveredAt" TIMESTAMP(3),
    "seenAt" TIMESTAMP(3),
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSuperadminMessage_pkey" PRIMARY KEY ("id")
);

-- Create indexes
CREATE INDEX "AdminSuperadminConversation_adminId_idx" ON "AdminSuperadminConversation"("adminId");
CREATE INDEX "AdminSuperadminConversation_superadminId_idx" ON "AdminSuperadminConversation"("superadminId");
CREATE INDEX "AdminSuperadminConversation_status_idx" ON "AdminSuperadminConversation"("status");
CREATE INDEX "AdminSuperadminConversation_isActive_idx" ON "AdminSuperadminConversation"("isActive");
CREATE INDEX "AdminSuperadminConversation_lastMessageAt_idx" ON "AdminSuperadminConversation"("lastMessageAt");

CREATE INDEX "AdminSuperadminMessage_conversationId_idx" ON "AdminSuperadminMessage"("conversationId");
CREATE INDEX "AdminSuperadminMessage_createdAt_idx" ON "AdminSuperadminMessage"("createdAt");
CREATE INDEX "AdminSuperadminMessage_status_idx" ON "AdminSuperadminMessage"("status");

-- Add foreign key constraints
ALTER TABLE "AdminSuperadminConversation" ADD CONSTRAINT "AdminSuperadminConversation_adminId_fkey" 
    FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AdminSuperadminConversation" ADD CONSTRAINT "AdminSuperadminConversation_superadminId_fkey" 
    FOREIGN KEY ("superadminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AdminSuperadminMessage" ADD CONSTRAINT "AdminSuperadminMessage_conversationId_fkey" 
    FOREIGN KEY ("conversationId") REFERENCES "AdminSuperadminConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AdminSuperadminMessage" ADD CONSTRAINT "AdminSuperadminMessage_senderId_fkey" 
    FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;