-- AlterTable
ALTER TABLE "users" ADD COLUMN     "password" TEXT NOT NULL DEFAULT '$2a$10$wO082Fm7N2sF4zM8bYl13Oi0cT.cQ3q4Jz3L2Wp8N5J7cK3mK',
ADD COLUMN     "resetToken" TEXT,
ADD COLUMN     "resetTokenExpires" TIMESTAMP(3);
