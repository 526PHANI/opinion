import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding bot connections...');

    // Fetch all bot users
    const bots = await prisma.user.findMany({
        where: { email: { endsWith: '@bot.com' } }
    });

    if (bots.length === 0) {
        console.log('No bots found. Run seedBots.ts first.');
        return;
    }

    console.log(`Found ${bots.length} bots.`);

    for (const bot of bots) {
        // Decide how many bots this bot should follow (random between 3 and 8)
        const followCount = Math.floor(Math.random() * 6) + 3;

        // Pick random targets (excluding self)
        const potentialTargets = bots.filter(b => b.id !== bot.id);
        const targets = [];

        for (let i = 0; i < followCount; i++) {
            if (potentialTargets.length === 0) break;
            const randomIndex = Math.floor(Math.random() * potentialTargets.length);
            targets.push(potentialTargets[randomIndex]);
            potentialTargets.splice(randomIndex, 1); // Remove to avoid duplicates
        }

        console.log(`${bot.name} will follow ${targets.length} bots.`);

        for (const target of targets) {
            try {
                // Check if already following
                const existing = await prisma.follow.findUnique({
                    where: {
                        follower_id_following_id: {
                            follower_id: bot.id,
                            following_id: target.id
                        }
                    }
                });

                if (!existing) {
                    await prisma.follow.create({
                        data: {
                            follower_id: bot.id,
                            following_id: target.id
                        }
                    });
                }
            } catch (error) {
                console.error(`Failed to create follow: ${bot.name} -> ${target.name}`, error);
            }
        }
    }

    console.log('Bot connections seeded successfully!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
