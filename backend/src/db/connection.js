import { PrismaClient } from '@prisma/client';

// Prisma Client configuration
// Works seamlessly with Supabase PostgreSQL
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

export const connectDatabase = async () => {
  try {
    await prisma.$connect();
    console.log('✅ Prisma Client connected to database');
  } catch (error) {
    console.error('❌ Database connection error:', error);
    throw error;
  }
};

export const disconnectDatabase = async () => {
  try {
    await prisma.$disconnect();
    console.log('✅ Prisma Client disconnected from database');
  } catch (error) {
    console.error('❌ Database disconnection error:', error);
    throw error;
  }
};

export default prisma;
