/*
  Warnings:

  - A unique constraint covering the columns `[id,outletId,companyId]` on the table `OutletMenuItem` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[id,companyId]` on the table `Staff` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('COUNTER', 'CAPTAIN', 'TABLE_QR');

-- CreateEnum
CREATE TYPE "OrderType" AS ENUM ('DINE_IN', 'TAKEAWAY');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PLACED', 'PREPARING', 'READY', 'SERVED', 'VOIDED');

-- CreateTable
CREATE TABLE "DiningTable" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiningTable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TableQrToken" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "diningTableId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TableQrToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "createdByStaffId" TEXT,
    "tableId" TEXT,
    "tableQrTokenId" TEXT,
    "source" "OrderSource" NOT NULL,
    "orderType" "OrderType" NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PLACED',
    "subtotal" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "notes" TEXT,
    "kitchenStartedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "outletMenuItemId" TEXT NOT NULL,
    "stationId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "stationName" TEXT NOT NULL,
    "portionCode" TEXT NOT NULL,
    "portionLabel" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "choiceDelta" INTEGER NOT NULL DEFAULT 0,
    "lineTotal" INTEGER NOT NULL,
    "plateDeduction" DECIMAL(4,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItemChoice" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "choiceGroupName" TEXT NOT NULL,
    "optionName" TEXT NOT NULL,
    "priceDelta" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OrderItemChoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderStatusHistory" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "changedByStaffId" TEXT,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "note" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiningTable_companyId_outletId_idx" ON "DiningTable"("companyId", "outletId");

-- CreateIndex
CREATE UNIQUE INDEX "DiningTable_outletId_code_key" ON "DiningTable"("outletId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "DiningTable_id_outletId_companyId_key" ON "DiningTable"("id", "outletId", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "TableQrToken_tokenHash_key" ON "TableQrToken"("tokenHash");

-- CreateIndex
CREATE INDEX "TableQrToken_companyId_outletId_diningTableId_idx" ON "TableQrToken"("companyId", "outletId", "diningTableId");

-- CreateIndex
CREATE UNIQUE INDEX "TableQrToken_id_companyId_outletId_key" ON "TableQrToken"("id", "companyId", "outletId");

-- CreateIndex
CREATE INDEX "Order_companyId_outletId_status_createdAt_idx" ON "Order"("companyId", "outletId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_createdByStaffId_idx" ON "Order"("createdByStaffId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_id_outletId_companyId_key" ON "Order"("id", "outletId", "companyId");

-- CreateIndex
CREATE INDEX "OrderItem_companyId_outletId_orderId_idx" ON "OrderItem"("companyId", "outletId", "orderId");

-- CreateIndex
CREATE INDEX "OrderItem_stationId_outletId_companyId_idx" ON "OrderItem"("stationId", "outletId", "companyId");

-- CreateIndex
CREATE INDEX "OrderItemChoice_orderItemId_idx" ON "OrderItemChoice"("orderItemId");

-- CreateIndex
CREATE INDEX "OrderStatusHistory_companyId_outletId_orderId_changedAt_idx" ON "OrderStatusHistory"("companyId", "outletId", "orderId", "changedAt");

-- CreateIndex
CREATE UNIQUE INDEX "OutletMenuItem_id_outletId_companyId_key" ON "OutletMenuItem"("id", "outletId", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Staff_id_companyId_key" ON "Staff"("id", "companyId");

-- AddForeignKey
ALTER TABLE "DiningTable" ADD CONSTRAINT "DiningTable_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiningTable" ADD CONSTRAINT "DiningTable_outletId_companyId_fkey" FOREIGN KEY ("outletId", "companyId") REFERENCES "Outlet"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableQrToken" ADD CONSTRAINT "TableQrToken_diningTableId_outletId_companyId_fkey" FOREIGN KEY ("diningTableId", "outletId", "companyId") REFERENCES "DiningTable"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_outletId_companyId_fkey" FOREIGN KEY ("outletId", "companyId") REFERENCES "Outlet"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdByStaffId_companyId_fkey" FOREIGN KEY ("createdByStaffId", "companyId") REFERENCES "Staff"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_tableId_outletId_companyId_fkey" FOREIGN KEY ("tableId", "outletId", "companyId") REFERENCES "DiningTable"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_tableQrTokenId_companyId_outletId_fkey" FOREIGN KEY ("tableQrTokenId", "companyId", "outletId") REFERENCES "TableQrToken"("id", "companyId", "outletId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_outletId_companyId_fkey" FOREIGN KEY ("orderId", "outletId", "companyId") REFERENCES "Order"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_outletMenuItemId_outletId_companyId_fkey" FOREIGN KEY ("outletMenuItemId", "outletId", "companyId") REFERENCES "OutletMenuItem"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_stationId_outletId_companyId_fkey" FOREIGN KEY ("stationId", "outletId", "companyId") REFERENCES "Station"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItemChoice" ADD CONSTRAINT "OrderItemChoice_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_orderId_outletId_companyId_fkey" FOREIGN KEY ("orderId", "outletId", "companyId") REFERENCES "Order"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_changedByStaffId_companyId_fkey" FOREIGN KEY ("changedByStaffId", "companyId") REFERENCES "Staff"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;
