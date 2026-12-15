-- CreateEnum
CREATE TYPE "EnergyType" AS ENUM ('ELEC', 'GAZ');

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN     "energyType" "EnergyType";
