import { PrismaClient as PrismaClientKep } from '@prisma/client_kep';

const globalForPrismaKep = global as unknown as { prismaKep?: PrismaClientKep };

export const prismaKep =
  globalForPrismaKep.prismaKep ||
  new PrismaClientKep({
    log: ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrismaKep.prismaKep = prismaKep;

export default prismaKep;

