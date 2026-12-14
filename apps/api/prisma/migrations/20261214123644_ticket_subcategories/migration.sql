-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN     "subcategoryId" TEXT;

-- CreateTable
CREATE TABLE "TicketSubcategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketSubcategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TicketSubcategory_categoryId_isActive_idx" ON "TicketSubcategory"("categoryId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "TicketSubcategory_categoryId_name_key" ON "TicketSubcategory"("categoryId", "name");

-- AddForeignKey
ALTER TABLE "TicketSubcategory" ADD CONSTRAINT "TicketSubcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TicketCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "TicketSubcategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
