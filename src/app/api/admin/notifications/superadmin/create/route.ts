import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth/middleware';
import type { Prisma } from '@prisma/client';

// POST /api/admin/notifications/superadmin/create - Create notifications for admins
export async function POST(request: NextRequest) {
  try {
    const payload = await verifyToken(request);
    
    if (!payload || payload.role !== 'SUPERADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      title,
      message,
      data,
      target,
      recipientAdminId,
    } = body as {
      title: string
      message: string
      data?: Record<string, unknown>
      target?: 'ALL' | 'SINGLE'
      recipientAdminId?: string
    };

    // Basic field validation
    if (!title || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (target === 'SINGLE' && !recipientAdminId) {
      return NextResponse.json({ error: 'recipientAdminId is required for SINGLE target' }, { status: 400 });
    }

    // Get the superadmin user
    const superadminUser = await prisma.user.findUnique({ 
      where: { id: payload.userId }
    });
    
    if (!superadminUser || superadminUser.role !== 'SUPERADMIN') {
      return NextResponse.json({ error: 'Superadmin not found' }, { status: 404 });
    }

    let recipients: { id: string; userId: string; name: string; email: string }[] = [];

    if (target === 'SINGLE' && recipientAdminId) {
      // Send to specific admin
      const admin = await prisma.admin.findUnique({
        where: { id: recipientAdminId },
        include: { user: true }
      });
      
      if (!admin) {
        return NextResponse.json({ error: 'Admin not found' }, { status: 404 });
      }
      
      recipients = [{
        id: admin.id,
        userId: admin.userId,
        name: admin.name,
        email: admin.user.email || ''
      }];
    } else {
      // Send to all admins (default)
      const admins = await prisma.admin.findMany({
        include: { user: true }
      });
      
      recipients = admins.map(admin => ({
        id: admin.id,
        userId: admin.userId,
        name: admin.name,
        email: admin.user.email || ''
      }));
    }

    if (recipients.length === 0) {
      return NextResponse.json({ error: 'No recipients found' }, { status: 404 });
    }

    // Create admin notifications
    const now = new Date();
    const baseData = data || {};
    
    const notificationData = {
      title,
      message,
      type: 'GENERAL' as const,
      data: baseData as Prisma.InputJsonValue,
      createdByUserId: superadminUser.id,
      createdAt: now,
      isRead: false,
    };

    // Create notifications for all recipients
    const notifications = await Promise.all(
      recipients.map(recipient =>
        prisma.adminNotification.create({
          data: {
            ...notificationData,
            recipientAdminId: recipient.id,
          }
        })
      )
    );

    return NextResponse.json({ 
      success: true, 
      data: {
        notificationsCreated: notifications.length,
        recipients: recipients.map(r => ({ id: r.id, name: r.name, email: r.email }))
      }
    });

  } catch (error) {
    console.error('Error creating admin notifications:', error);
    return NextResponse.json({ 
      error: 'Failed to create notifications',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}