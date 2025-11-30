import express from 'express';
import { PrismaClient } from '@prisma/client';
import { generateTopicContent } from '../services/groq';
import { getIO } from '../index';

const router = express.Router();
const prisma = new PrismaClient();

// Get all topics
router.get('/', async (req, res) => {
    try {
        const topics = await prisma.topic.findMany({
            orderBy: { created_at: 'desc' },
            include: {
                _count: {
                    select: {
                        comments: true,
                        seeded_comments: true
                    }
                }
            }
        });

        // Combine counts
        const topicsWithCounts = topics.map(topic => ({
            ...topic,
            _count: {
                comments: topic._count.comments + topic._count.seeded_comments
            }
        }));

        res.json(topicsWithCounts);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch topics' });
    }
});

// Get single topic
router.get('/:id', async (req, res) => {
    try {
        // Increment view count
        await prisma.topic.update({
            where: { id: req.params.id },
            data: { views: { increment: 1 } }
        });

        const topic = await prisma.topic.findUnique({
            where: { id: req.params.id },
            include: {
                poll_options: {
                    include: {
                        votes: true
                    }
                },
                ratings: true,
                seeded_comments: true,
            }
        });
        if (!topic) return res.status(404).json({ error: 'Topic not found' });
        res.json(topic);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch topic' });
    }
});

// Trigger AI Topic Generation
router.post('/generate', async (req, res) => {
    const { category } = req.body; // 'movie' or 'cricket'

    if (!['movie', 'cricket'].includes(category)) {
        return res.status(400).json({ error: 'Invalid category' });
    }

    try {
        // Smart Check: Only generate if latest topic is older than 10 minutes
        const latestTopic = await prisma.topic.findFirst({
            where: { category },
            orderBy: { created_at: 'desc' }
        });

        if (latestTopic) {
            const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
            if (latestTopic.created_at > tenMinutesAgo) {
                console.log(`Skipping generation for ${category}: Latest topic is recent.`);
                return res.json(latestTopic);
            }
        }

        const content = await generateTopicContent(category);

        // Fetch random bot users for comments
        const botUsers = await prisma.user.findMany({
            where: { email: { endsWith: '@bot.com' } }
        });

        if (botUsers.length === 0) {
            console.warn("No bot users found! Run 'npm run seed:bots' first.");
        }

        // Prepare poll options
        let pollOptionsData;
        if (category === 'movie') {
            // Enforce 1-5 star rating for movies
            pollOptionsData = ["1", "2", "3", "4", "5"].map(o => ({ option_text: o }));
        } else if (category === 'cricket' && content.poll_options) {
            pollOptionsData = content.poll_options.map((o: string) => ({ option_text: o }));
        }

        const topic = await prisma.topic.create({
            data: {
                title: content.title,
                description: content.description,
                category,
                created_by_ai: true,
                poll_options: pollOptionsData ? {
                    create: pollOptionsData
                } : undefined,
                // Create real comments linked to bot users instead of SeededComments
                comments: {
                    create: content.seeded_comments.map((c: string) => {
                        // Pick a random bot user
                        const randomBot = botUsers[Math.floor(Math.random() * botUsers.length)];
                        return {
                            content: c,
                            user_id: randomBot ? randomBot.id : undefined // Fallback if no bots (shouldn't happen if seeded)
                        };
                    }).filter((c: any) => c.user_id) // Filter out comments if no bot user found
                }
            }
        });

        res.json(topic);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to generate topic' });
    }
});

// Vote on Poll
router.post('/:id/vote', async (req, res) => {
    const { optionId, userId } = req.body;

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const vote = await prisma.pollVote.create({
            data: {
                option_id: optionId,
                user_id: userId
            }
        });

        // Get updated topic with vote counts
        const topic = await prisma.topic.findUnique({
            where: { id: req.params.id },
            include: {
                poll_options: {
                    include: { votes: true }
                }
            }
        });

        // Emit real-time event
        if (topic) {
            const io = getIO();
            io.to(`topic_${req.params.id}`).emit('vote_updated', topic);
        }

        res.json(vote);
    } catch (error) {
        res.status(500).json({ error: 'Failed to vote' });
    }
});

// Rate Topic
router.post('/:id/rate', async (req, res) => {
    const { userId, stars } = req.body;

    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const rating = await prisma.rating.create({
            data: {
                topic_id: req.params.id,
                user_id: userId,
                stars
            }
        });
        res.json(rating);
    } catch (error) {
        res.status(500).json({ error: 'Failed to rate' });
    }
});

export default router;
