-- CreateTable
CREATE TABLE "MenuCategory" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isBiryani" BOOLEAN NOT NULL DEFAULT false,
    "biryaniType" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutletMenuItem" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "stationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "fullPrice" INTEGER NOT NULL,
    "halfPrice" INTEGER,
    "isHalfAvailable" BOOLEAN NOT NULL DEFAULT false,
    "isHalfInferred" BOOLEAN NOT NULL DEFAULT false,
    "activeRule" TEXT NOT NULL DEFAULT 'Y',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutletMenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItemPortion" (
    "id" TEXT NOT NULL,
    "outletMenuItemId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "plateDeduction" DECIMAL(4,2) NOT NULL DEFAULT 1.0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "MenuItemPortion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuTimeSlot" (
    "id" TEXT NOT NULL,
    "outletMenuItemId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "daysOfWeek" TEXT[],
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "priceOverride" INTEGER,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "MenuTimeSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuChoiceGroup" (
    "id" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "minSelect" INTEGER NOT NULL DEFAULT 0,
    "maxSelect" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MenuChoiceGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuChoiceOption" (
    "id" TEXT NOT NULL,
    "choiceGroupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceDelta" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MenuChoiceOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MenuCategory_companyId_idx" ON "MenuCategory"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "MenuCategory_companyId_code_key" ON "MenuCategory"("companyId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "MenuCategory_id_companyId_key" ON "MenuCategory"("id", "companyId");

-- CreateIndex
CREATE INDEX "MenuItem_companyId_categoryId_idx" ON "MenuItem"("companyId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_companyId_name_key" ON "MenuItem"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_id_companyId_key" ON "MenuItem"("id", "companyId");

-- CreateIndex
CREATE INDEX "OutletMenuItem_companyId_outletId_idx" ON "OutletMenuItem"("companyId", "outletId");

-- CreateIndex
CREATE UNIQUE INDEX "OutletMenuItem_outletId_code_key" ON "OutletMenuItem"("outletId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "OutletMenuItem_outletId_menuItemId_key" ON "OutletMenuItem"("outletId", "menuItemId");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItemPortion_outletMenuItemId_code_key" ON "MenuItemPortion"("outletMenuItemId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "MenuTimeSlot_outletMenuItemId_code_key" ON "MenuTimeSlot"("outletMenuItemId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "MenuChoiceGroup_menuItemId_name_key" ON "MenuChoiceGroup"("menuItemId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "MenuChoiceOption_choiceGroupId_name_key" ON "MenuChoiceOption"("choiceGroupId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Station_id_outletId_companyId_key" ON "Station"("id", "outletId", "companyId");

-- AddForeignKey
ALTER TABLE "MenuCategory" ADD CONSTRAINT "MenuCategory_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_categoryId_companyId_fkey" FOREIGN KEY ("categoryId", "companyId") REFERENCES "MenuCategory"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletMenuItem" ADD CONSTRAINT "OutletMenuItem_outletId_companyId_fkey" FOREIGN KEY ("outletId", "companyId") REFERENCES "Outlet"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletMenuItem" ADD CONSTRAINT "OutletMenuItem_menuItemId_companyId_fkey" FOREIGN KEY ("menuItemId", "companyId") REFERENCES "MenuItem"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletMenuItem" ADD CONSTRAINT "OutletMenuItem_stationId_outletId_companyId_fkey" FOREIGN KEY ("stationId", "outletId", "companyId") REFERENCES "Station"("id", "outletId", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItemPortion" ADD CONSTRAINT "MenuItemPortion_outletMenuItemId_fkey" FOREIGN KEY ("outletMenuItemId") REFERENCES "OutletMenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuTimeSlot" ADD CONSTRAINT "MenuTimeSlot_outletMenuItemId_fkey" FOREIGN KEY ("outletMenuItemId") REFERENCES "OutletMenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuChoiceGroup" ADD CONSTRAINT "MenuChoiceGroup_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuChoiceOption" ADD CONSTRAINT "MenuChoiceOption_choiceGroupId_fkey" FOREIGN KEY ("choiceGroupId") REFERENCES "MenuChoiceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
