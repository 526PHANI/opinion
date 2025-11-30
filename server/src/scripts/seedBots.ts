import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const bots = [
    { name: 'Rahul Sharma', email: 'rahul.sharma@bot.com' },
    { name: 'Priya Patel', email: 'priya.patel@bot.com' },
    { name: 'Arjun Reddy', email: 'arjun.reddy@bot.com' },
    { name: 'Ananya Singh', email: 'ananya.singh@bot.com' },
    { name: 'Rohan Kumar', email: 'rohan.kumar@bot.com' },
    { name: 'Sneha Iyer', email: 'sneha.iyer@bot.com' },
    { name: 'Karan Mehta', email: 'karan.mehta@bot.com' },
    { name: 'Diya Gupta', email: 'diya.gupta@bot.com' },
    { name: 'Aditya Joshi', email: 'aditya.joshi@bot.com' },
    { name: 'Kavya Nair', email: 'kavya.nair@bot.com' },
    { name: 'Vikram Desai', email: 'vikram.desai@bot.com' },
    { name: 'Ishita Shah', email: 'ishita.shah@bot.com' },
    { name: 'Siddharth Rao', email: 'siddharth.rao@bot.com' },
    { name: 'Tanvi Kapoor', email: 'tanvi.kapoor@bot.com' },
    { name: 'Aarav Verma', email: 'aarav.verma@bot.com' },
    { name: 'Riya Chopra', email: 'riya.chopra@bot.com' },
    { name: 'Dev Malhotra', email: 'dev.malhotra@bot.com' },
    { name: 'Nisha Agarwal', email: 'nisha.agarwal@bot.com' },
    { name: 'Kunal Bhatia', email: 'kunal.bhatia@bot.com' },
    { name: 'Pooja Kulkarni', email: 'pooja.kulkarni@bot.com' }
];

async function main() {
    console.log('Seeding bots...');

    for (const bot of bots) {
        const username = bot.email.split('@')[0];
        // Use UI Avatars for consistent, nice-looking avatars
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(bot.name)}&background=random&color=fff`;

        await prisma.user.upsert({
            where: { email: bot.email },
            update: {},
            create: {
                name: bot.name,
                email: bot.email,
                username: username,
                display_name: username,
                avatar_url: avatarUrl,
                is_anonymous: false
            }
        });
    }

    console.log('Bots seeded successfully!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
