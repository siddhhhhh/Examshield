import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

// Function to connect to the database
const connectDB = async () => {
  try {
    await prisma.$connect();
    console.log("✅ Connected to PostgreSQL database via Prisma");
    return prisma;
  } catch (error) {
    console.error("❌ Failed to connect to database:", error);
    throw error;
  }
};

// Handle graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
  console.log("Disconnected from database");
});

export default prisma;
export { connectDB };