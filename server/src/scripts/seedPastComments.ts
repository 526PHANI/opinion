import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const genericComments = [
    "Totally agree with this! 🙌",
    "This is exactly what I was thinking.",
    "Not sure I agree, but interesting perspective.",
    "Valid point.",
    "This movie was a masterpiece! ⭐⭐⭐⭐⭐",
    "Overrated in my opinion.",
    "Can't wait to see what happens next.",
    "Who else is watching this right now?",
    "Best thing I've read all day.",
    "Seriously? 😂",
    "100% facts.",
    "I have mixed feelings about this.",
    "Great analysis!",
    "This deserves more attention.",
    "Waiting for the sequel!",
    "The acting was phenomenal.",
    "Script could have been better.",
    "Visuals were stunning though.",
    "Cricket is not just a sport, it's an emotion 🇮🇳",
    "What a match! 🏏",
    "Kohli is the GOAT.",
    "Rohit needs to step up.",
    "Unbelievable performance.",
    "Disappointed with the result.",
    "Next time we will win! 💪",
    "Does anyone else feel this way?",
    "I'm literally shaking right now.",
    "Big fan of this!",
    "Keep these topics coming.",
    "Interesting...",
    "Hmm, I never thought about it that way.",
    "Wow.",
    "Just... wow.",
    "This changed my mind.",
    "Still skeptical.",
    "Let's gooooo!",
    "Absolute cinema.",
    "Peak entertainment.",
    "Waste of time.",
    "Highly recommended!"
];

async function main() {
    console.log('Seeding past comments...');

    // Fetch all bots
    const bots = await prisma.user.findMany({
        where: { email: { endsWith: '@bot.com' } }
    });

    if (bots.length === 0) {
        console.log('No bots found. Run seedBots.ts first.');
        return;
    }

    // Fetch all topics
    const topics = await prisma.topic.findMany({
        include: {
            _count: {
                select: { comments: true }
            }
        }
    });

    console.log(`Found ${topics.length} topics.`);

    for (const topic of topics) {
        // If topic has fewer than 5 comments, add some
        if (topic._count.comments < 5) {
            const commentsToAdd = Math.floor(Math.random() * 6) + 5; // Add 5-10 comments
            console.log(`Adding ${commentsToAdd} comments to topic: ${topic.title}`);

            for (let i = 0; i < commentsToAdd; i++) {
                const randomBot = bots[Math.floor(Math.random() * bots.length)];
                const randomComment = genericComments[Math.floor(Math.random() * genericComments.length)];

                await prisma.comment.create({
                    data: {
                        content: randomComment,
                        topic_id: topic.id,
                        user_id: randomBot.id
                    }
                });
            }
        }
    }

    console.log('Past comments seeded successfully!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
