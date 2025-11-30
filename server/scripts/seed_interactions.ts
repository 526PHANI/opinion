import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding interactions...');

    // 1. Get or create a main test user (the one logged in, assuming we know their email or just pick one)
    // For this script, we'll create a few bot users with password ABCD@123
    const botPassword = 'ABCD@123';
    const hashedPassword = await bcrypt.hash(botPassword, 10);

    const bots = [];
    for (let i = 1; i <= 3; i++) {
        const bot = await prisma.user.upsert({
            where: { email: `bot${i}@example.com` },
            update: {
                password: hashedPassword,
                username: `bot${i}` // Ensure username is set
            },
            create: {
                email: `bot${i}@example.com`,
                name: `Bot User ${i}`,
                display_name: `Bot${i}`,
                username: `bot${i}`,
                password: hashedPassword,
                is_anonymous: false,
                avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=Bot${i}`
            }
        });
        bots.push(bot);
        console.log(`Created/Updated bot: ${bot.email} | Username: ${bot.username} | Password: ${botPassword}`);
    }

    // 2. Find a topic to interact with
    const topic = await prisma.topic.findFirst({
        where: { category: 'movie' }
    });

    if (!topic) {
        console.log('No topics found. Please run the app to generate topics first.');
        return;
    }

    // 3. Find a target user (e.g., the first non-bot user found)
    const targetUser = await prisma.user.findFirst({
        where: {
            email: { not: { contains: 'bot' } }
        }
    });

    if (!targetUser) {
        console.log('No target user found to notify. Please sign in to the app first.');
        return;
    }

    console.log(`Targeting user: ${targetUser.name} (${targetUser.email})`);

    // 4. Create a comment by the target user (so bots can reply/like it)
    const targetComment = await prisma.comment.create({
        data: {
            content: "This is a test comment by the main user.",
            topic_id: topic.id,
            user_id: targetUser.id
        }
    });

    // 5. Bot 1 Likes the comment
    await prisma.commentReaction.create({
        data: {
            comment_id: targetComment.id,
            user_id: bots[0].id,
            reaction: 'like'
        }
    });
    // Trigger notification manually since we are bypassing the API
    await prisma.notification.create({
        data: {
            user_id: targetUser.id,
            sender_id: bots[0].id,
            type: 'like',
            message: `${bots[0].name} liked your comment`,
            resource_id: topic.id,
            resource_type: 'topic'
        }
    });
    console.log('Bot 1 liked comment');

    // 6. Bot 2 Replies to the comment
    const reply = await prisma.comment.create({
        data: {
            content: "This is a reply from Bot 2.",
            topic_id: topic.id,
            user_id: bots[1].id,
            parent_id: targetComment.id
        }
    });
    await prisma.notification.create({
        data: {
            user_id: targetUser.id,
            sender_id: bots[1].id,
            type: 'reply',
            message: `${bots[1].name} replied to your comment`,
            resource_id: topic.id,
            resource_type: 'topic'
        }
    });
    console.log('Bot 2 replied to comment');

    // 7. Bot 3 Mentions the user in a new comment
    // Assuming targetUser has a display_name or name
    const mentionName = targetUser.display_name || targetUser.name?.split(' ')[0] || 'User';
    await prisma.comment.create({
        data: {
            content: `Hey @${mentionName}, what do you think?`,
            topic_id: topic.id,
            user_id: bots[2].id
        }
    });
    await prisma.notification.create({
        data: {
            user_id: targetUser.id,
            sender_id: bots[2].id,
            type: 'mention',
            message: `${bots[2].name} mentioned you in a comment`,
            resource_id: topic.id,
            resource_type: 'topic'
        }
    });
    console.log(`Bot 3 mentioned ${mentionName}`);

    console.log('Seeding complete.');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
