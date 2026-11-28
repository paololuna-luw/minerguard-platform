-- AlterTable
ALTER TABLE "Miner" ADD COLUMN "phone" TEXT;
ALTER TABLE "Miner" ADD COLUMN "emergencyContact" TEXT;
ALTER TABLE "Miner" ADD COLUMN "emergencyPhone" TEXT;
ALTER TABLE "Miner" ADD COLUMN "jobTitle" TEXT;
ALTER TABLE "Miner" ADD COLUMN "crew" TEXT;

-- AlterTable
ALTER TABLE "Gateway" ADD COLUMN "posX" DOUBLE PRECISION;
ALTER TABLE "Gateway" ADD COLUMN "posY" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Alert" ADD COLUMN "note" TEXT;
ALTER TABLE "Alert" ADD COLUMN "acknowledgedAt" TIMESTAMP(3);
ALTER TABLE "Alert" ADD COLUMN "acknowledgedById" TEXT;
ALTER TABLE "Alert" ADD COLUMN "resolvedById" TEXT;

-- CreateTable
CREATE TABLE "UserMine" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mineId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserMine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserMine_userId_mineId_key" ON "UserMine"("userId", "mineId");

-- AddForeignKey
ALTER TABLE "UserMine" ADD CONSTRAINT "UserMine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserMine" ADD CONSTRAINT "UserMine_mineId_fkey" FOREIGN KEY ("mineId") REFERENCES "Mine"("id") ON DELETE CASCADE ON UPDATE CASCADE;
