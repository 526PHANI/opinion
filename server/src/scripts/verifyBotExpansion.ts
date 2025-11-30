import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Verifying bot expansion...');

    const botCount = await prisma.user.count({
        where: { email: { endsWith: '@bot.com' } }
    });
    console.log(`Total Bots: ${botCount}`);

    const followCount = await prisma.follow.count();
    console.log(`Total Follows: ${followCount}`);

    const commentCount = await prisma.comment.count({
        where: {
            user: {
                email: { endsWith: '@bot.com' }
            }
        }
    });
    console.log(`Total Bot Comments: ${commentCount}`);

    const topicsWithComments = await prisma.topic.findMany({
        include: {
            _count: {
                select: { comments: true }
            }
        }
    });

    const topicsWithLowComments = topicsWithComments.filter(t => t._count.comments < 5);
    console.log(`Topics with < 5 comments: ${topicsWithLowComments.length}`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
