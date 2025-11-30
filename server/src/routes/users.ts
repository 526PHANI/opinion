import express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

// Create or Update User (Sync with NextAuth)
router.post('/', async (req, res) => {
    const { email, name, image } = req.body;
    try {
        const user = await prisma.user.upsert({
            where: { email },
            update: { name, avatar_url: image },
            create: {
                email,
                name,
                avatar_url: image,
                username: email.split('@')[0], // Simple username generation
                display_name: email.split('@')[0] // Default display name from email
            }
        });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to sync user' });
    }
});

// Get User Profile by ID
router.get('/:id', async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.params.id },
            include: {
                followers: {
                    include: {
                        follower: true
                    }
                },
                following: {
                    include: {
                        following: true
                    }
                },
                comments: {
                    orderBy: { created_at: 'desc' },
                    include: {
                        topic: true
                    }
                },
                saved_comments: {
                    orderBy: { created_at: 'desc' },
                    include: {
                        comment: {
                            include: {
                                topic: true
                            }
                        }
                    }
                }
            }
        });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// Get User Profile by Email
router.get('/email/:email', async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { email: req.params.email },
            include: {
                followers: true,
                following: true,
                comments: {
                    orderBy: { created_at: 'desc' },
                    include: {
                        topic: true
                    }
                },
                saved_comments: {
                    orderBy: { created_at: 'desc' },
                    include: {
                        comment: {
                            include: {
                                topic: true
                            }
                        }
                    }
                }
            }
        });
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json(user);
    } catch (error) {
        console.error('Error fetching user by email:', error);
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// Update User Profile
router.put('/:id', async (req, res) => {
    const { name, display_name, is_anonymous } = req.body;
    const userId = req.params.id;

    try {
        // Check if display_name is being updated and if it's already taken
        if (display_name) {
            const existingUser = await prisma.user.findUnique({
                where: { display_name }
            });

            if (existingUser && existingUser.id !== userId) {
                return res.status(400).json({ error: 'Display name already taken' });
            }
        }

        const user = await prisma.user.update({
            where: { id: userId },
            data: {
                name,
                display_name,
                is_anonymous
            }
        });

        res.json(user);
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

// Follow User
router.post('/:id/follow', async (req, res) => {
    const { followerId } = req.body;
    try {
        const follow = await prisma.follow.create({
            data: {
                follower_id: followerId,
                following_id: req.params.id
            }
        });
        res.json(follow);
    } catch (error) {
        res.status(500).json({ error: 'Failed to follow' });
    }
});

// Unfollow User
router.post('/:id/unfollow', async (req, res) => {
    const { currentUserId } = req.body;
    try {
        await prisma.follow.delete({
            where: {
                follower_id_following_id: {
                    follower_id: currentUserId,
                    following_id: req.params.id
                }
            }
        });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to unfollow' });
    }
});

// Update Avatar
router.post('/avatar', async (req, res) => {
    const { userId, image } = req.body;
    if (!userId || !image) return res.status(400).json({ error: 'Missing data' });

    try {
        const user = await prisma.user.update({
            where: { id: userId },
            data: { avatar_url: image }
        });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update avatar' });
    }
});

// Delete Profile
router.delete('/delete', async (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        // Cascade delete is handled by Prisma relations for most things,
        // but we might need to be explicit if relations aren't set to cascade in schema
        // Schema has onDelete: Cascade for SavedComment.
        // For others, we rely on Prisma's cascade or manual cleanup if needed.
        // Let's assume schema handles basic relations, but we might need to clean up follows manually if not cascaded.

        // Delete follows first (if not cascaded)
        await prisma.follow.deleteMany({
            where: {
                OR: [
                    { follower_id: userId },
                    { following_id: userId }
                ]
            }
        });

        // Delete comments, reactions, votes, ratings
        await prisma.commentReaction.deleteMany({ where: { user_id: userId } });
        await prisma.pollVote.deleteMany({ where: { user_id: userId } });
        await prisma.rating.deleteMany({ where: { user_id: userId } });
        await prisma.comment.deleteMany({ where: { user_id: userId } });

        // Finally delete user
        await prisma.user.delete({ where: { id: userId } });

        res.json({ success: true });
    } catch (error) {
        console.error('Delete profile error:', error);
        res.status(500).json({ error: 'Failed to delete profile' });
    }
});

export default router;
