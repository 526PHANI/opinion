import express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

// Get notifications for a user
router.get('/:userId', async (req, res) => {
    const { userId } = req.params;

    try {
        const notifications = await prisma.notification.findMany({
            where: { user_id: userId },
            include: {
                sender: {
                    select: {
                        id: true,
                        name: true,
                        display_name: true,
                        avatar_url: true
                    }
                }
            },
            orderBy: { created_at: 'desc' }
        });
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch notifications' });
    }
});

// Mark notification as read
router.put('/:id/read', async (req, res) => {
    const { id } = req.params;

    try {
        const notification = await prisma.notification.update({
            where: { id },
            data: { is_read: true }
        });
        res.json(notification);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update notification' });
    }
});

// Mark all as read
router.put('/user/:userId/read-all', async (req, res) => {
    const { userId } = req.params;

    try {
        await prisma.notification.updateMany({
            where: { user_id: userId, is_read: false },
            data: { is_read: true }
        });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to mark all as read' });
    }
});

export default router;
