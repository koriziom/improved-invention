// scripts/seed-user.ts
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { Argon2id } from "oslo/password";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_EMAIL ?? "admin@example.com";
  const password = process.env.SEED_PASSWORD ?? "admin123";

  const hash = await new Argon2id().hash(password);

  // Create or update the user
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash: hash },
    create: { email, passwordHash: hash },
  });
  

  // Ensure a matching preference row exists
  await prisma.userPreference.upsert({
    where: { email },
    update: {},
    create: {
      email,
      wallShowCarers: true,
      wallShowStaff: true,
      wallShowClients: true,
    },
  });

  console.log(`✅ Seeded admin user: ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
