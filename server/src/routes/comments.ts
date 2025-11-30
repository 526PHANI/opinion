import express from 'express';
import { PrismaClient } from '@prisma/client';
import { getIO } from '../index';

const router = express.Router();
const prisma = new PrismaClient();

// Get comments for a topic
router.get('/:topicId', async (req, res) => {
    const { topicId } = req.params;
    const { userId } = req.query;

    try {
        const comments = await prisma.comment.findMany({
            where: {
                topic_id: topicId,
                parent_id: null
            },
            include: {
                user: true,
                reactions: true,
                replies: {
                    include: {
                        user: true,
                        reactions: true
                    }
                }
            },
            orderBy: { created_at: 'desc' }
        });

        // Mask anonymous users
        const maskedComments = comments.map((comment: any) => ({
            ...comment,
            user: comment.user.is_anonymous
                ? { ...comment.user, name: 'Anonymous', display_name: null, avatar_url: null }
                : comment.user,
            replies: comment.replies?.map((reply: any) => ({
                ...reply,
                user: reply.user.is_anonymous
                    ? { ...reply.user, name: 'Anonymous', display_name: null, avatar_url: null }
                    : reply.user
            }))
        }));

        if (userId && typeof userId === 'string') {
            const user = await prisma.user.findUnique({
                where: { id: userId },
                include: {
                    following: true,
                    saved_comments: true
                }
            });

            if (user) {
                const followingIds = new Set(user.following.map((f: any) => f.following_id));
                const savedCommentIds = new Set(user.saved_comments.map((s: any) => s.comment_id));

                maskedComments.forEach((comment: any) => {
                    comment.is_saved_by_user = savedCommentIds.has(comment.id);
                });

                maskedComments.sort((a: any, b: any) => {
                    const aFollowed = followingIds.has(a.user_id);
                    const bFollowed = followingIds.has(b.user_id);
                    if (aFollowed && !bFollowed) return -1;
                    if (!aFollowed && bFollowed) return 1;
                    return 0;
                });
            }
        }

        res.json(maskedComments);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch comments' });
    }
});

// Post a comment
router.post('/', async (req, res) => {
    const { topicId, userId, content, parentId } = req.body;

    console.log('Posting comment:', { topicId, userId, content, parentId });

    if (!userId) {
        console.log('Unauthorized: Missing userId');
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const comment = await prisma.comment.create({
            data: {
                topic_id: topicId,
                user_id: userId,
                content,
                parent_id: parentId
            },
            include: {
                user: true,
                reactions: true,
                parent: { include: { user: true } }, // Include parent to get author
                topic: true
            }
        });

        // Emit real-time event
        const io = getIO();
        io.to(`topic_${topicId}`).emit('new_comment', comment);

        // --- Notification Logic ---
        const notifications = [];

        // 1. Reply Notification
        if (parentId && comment.parent && comment.parent.user_id !== userId) {
            notifications.push({
                user_id: comment.parent.user_id,
                sender_id: userId,
                type: 'reply',
                message: `${comment.user.display_name || comment.user.name || 'Someone'} replied to your comment`,
                resource_id: topicId, // Link to topic
                resource_type: 'topic'
            });
        }

        // 2. Mention Notification (Simple regex for @DisplayName)
        // Matches @Word or @Word Word (up to 2 words for names)
        const mentionRegex = /@([a-zA-Z0-9_]+(?: [a-zA-Z0-9_]+)?)/g;
        const matches = [...content.matchAll(mentionRegex)];

        if (matches.length > 0) {
            const potentialNames = matches.map(m => m[1]);
            const mentionedUsers = await prisma.user.findMany({
                where: {
                    OR: [
                        { display_name: { in: potentialNames, mode: 'insensitive' } },
                        { name: { in: potentialNames, mode: 'insensitive' } }
                    ]
                }
            });

            mentionedUsers.forEach(user => {
                if (user.id !== userId) {
                    notifications.push({
                        user_id: user.id,
                        sender_id: userId,
                        type: 'mention',
                        message: `${comment.user.display_name || comment.user.name || 'Someone'} mentioned you in a comment`,
                        resource_id: topicId,
                        resource_type: 'topic'
                    });
                }
            });
        }

        if (notifications.length > 0) {
            await prisma.notification.createMany({ data: notifications });

            // Emit notification events
            notifications.forEach(n => {
                // We can emit to a user-specific room if we had one, 
                // or just rely on polling/refresh for now as per requirements "get updates".
                // But let's try to emit if we can. 
                // Since we don't have user rooms set up in index.ts explicitly for notifications,
                // we'll skip real-time socket for notifications for this step unless requested.
                // Actually, let's add it to index.ts later if needed.
            });
        }

        res.json(comment);
    } catch (error) {
        console.error('Comment creation error:', error);
        res.status(500).json({ error: 'Failed to post comment' });
    }
});

// React to a comment
router.post('/:id/react', async (req, res) => {
    const { userId, reaction } = req.body; // 'like' | 'dislike'

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        // Upsert reaction
        const result = await prisma.commentReaction.upsert({
            where: {
                comment_id_user_id: {
                    comment_id: req.params.id,
                    user_id: userId
                }
            },
            update: { reaction },
            create: {
                comment_id: req.params.id,
                user_id: userId,
                reaction
            }
        });

        // Emit real-time event
        const comment = await prisma.comment.findUnique({
            where: { id: req.params.id },
            include: { reactions: true, user: true }
        });

        if (comment) {
            const io = getIO();
            io.to(`topic_${comment.topic_id}`).emit('reaction_updated', {
                commentId: req.params.id,
                comment
            });

            // --- Notification Logic ---
            // Only notify on 'like' (usually dislikes are silent, but user asked for both)
            // User asked: "when someone like my comment , disliked"
            if (comment.user_id !== userId) {
                const sender = await prisma.user.findUnique({ where: { id: userId } });
                const senderName = sender?.display_name || sender?.name || 'Someone';

                await prisma.notification.create({
                    data: {
                        user_id: comment.user_id,
                        sender_id: userId,
                        type: reaction,
                        message: `${senderName} ${reaction}d your comment`,
                        resource_id: comment.topic_id,
                        resource_type: 'topic'
                    }
                });
            }
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to react' });
    }
});

// Save a comment
router.post('/:id/save', async (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const saved = await prisma.savedComment.create({
            data: {
                user_id: userId,
                comment_id: req.params.id
            }
        });
        res.json(saved);
    } catch (error) {
        res.status(500).json({ error: 'Failed to save comment' });
    }
});

// Unsave a comment
router.delete('/:id/save', async (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        await prisma.savedComment.delete({
            where: {
                user_id_comment_id: {
                    user_id: userId,
                    comment_id: req.params.id
                }
            }
        });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to unsave comment' });
    }
});

export default router;
