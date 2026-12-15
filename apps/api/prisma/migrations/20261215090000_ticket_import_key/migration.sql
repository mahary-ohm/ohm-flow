-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN     "importKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_importKey_key" ON "Ticket"("importKey");
