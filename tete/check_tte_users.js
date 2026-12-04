const { PrismaClient } = require('./node_modules/@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const users = await prisma.user.findMany();
  console.log("Count of users in TTE:", users.length);
  console.log("Users:", users.map(u => ({ id: u.id, email: u.email, name: u.name, role: u.role, dept: u.department })));
  await prisma.$disconnect();
}

run().catch(console.error);

