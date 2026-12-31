import { PrismaClient } from "@prisma/client";
import {
  CATEGORIES_SEED,
  COMPANY_SEED,
  NORMALIZED_CLIENT_MENU,
  OUTLETS_SEED,
  STATIONS_SEED,
  getChoiceGroupsForCategory,
} from "../src/data/clientMenuData";

const prisma = new PrismaClient();

async function main() {
  const company = await prisma.company.upsert({
    where: { slug: COMPANY_SEED.slug },
    update: { name: COMPANY_SEED.name, isActive: true },
    create: { name: COMPANY_SEED.name, slug: COMPANY_SEED.slug, isActive: true },
  });

  const outletIdByCode = new Map<string, string>();
  const stationIdByOutletAndCode = new Map<string, string>();

  for (const outletSeed of OUTLETS_SEED) {
    const outlet = await prisma.outlet.upsert({
      where: { companyId_code: { companyId: company.id, code: outletSeed.code } },
      update: { name: outletSeed.name, isActive: true },
      create: { companyId: company.id, code: outletSeed.code, name: outletSeed.name, isActive: true },
    });
    outletIdByCode.set(outletSeed.code, outlet.id);

    for (const stationSeed of STATIONS_SEED) {
      const station = await prisma.kitchenStation.upsert({
        where: { outletId_code: { outletId: outlet.id, code: stationSeed.code } },
        update: { name: stationSeed.name, screenCode: `${outletSeed.code}-${stationSeed.code}`, isActive: true },
        create: {
          outletId: outlet.id,
          code: stationSeed.code,
          name: stationSeed.name,
          screenCode: `${outletSeed.code}-${stationSeed.code}`,
          isActive: true,
        },
      });
      stationIdByOutletAndCode.set(`${outletSeed.code}:${stationSeed.code}`, station.id);
    }
  }

  const categoryIdByCode = new Map<string, string>();
  for (const catSeed of CATEGORIES_SEED) {
    const cat = await prisma.menuCategory.upsert({
      where: { companyId_code: { companyId: company.id, code: catSeed.code } },
      update: { name: catSeed.name, sortOrder: catSeed.sortOrder },
      create: {
        companyId: company.id,
        code: catSeed.code,
        name: catSeed.name,
        sortOrder: catSeed.sortOrder,
      },
    });
    categoryIdByCode.set(catSeed.code, cat.id);
  }

  const menuItemIdByName = new Map<string, string>();
  for (const item of NORMALIZED_CLIENT_MENU) {
    if (!menuItemIdByName.has(item.dishName)) {
      const menuItem = await prisma.menuItem.upsert({
        where: { companyId_name: { companyId: company.id, name: item.dishName } },
        update: {
          categoryId: categoryIdByCode.get(item.categoryCode)!,
          isBiryani: item.isBiryani,
          biryaniType: item.biryaniType,
          isActive: true,
        },
        create: {
          companyId: company.id,
          categoryId: categoryIdByCode.get(item.categoryCode)!,
          name: item.dishName,
          isBiryani: item.isBiryani,
          biryaniType: item.biryaniType,
          isActive: true,
        },
      });
      menuItemIdByName.set(item.dishName, menuItem.id);

      const choiceGroups = getChoiceGroupsForCategory(item.categoryCode);
      for (const groupSeed of choiceGroups) {
        const group = await prisma.menuChoiceGroup.upsert({
          where: { menuItemId_name: { menuItemId: menuItem.id, name: groupSeed.name } },
          update: {
            isRequired: groupSeed.isRequired,
            minSelect: groupSeed.minSelect,
            maxSelect: groupSeed.maxSelect,
            sortOrder: groupSeed.sortOrder,
          },
          create: {
            menuItemId: menuItem.id,
            name: groupSeed.name,
            isRequired: groupSeed.isRequired,
            minSelect: groupSeed.minSelect,
            maxSelect: groupSeed.maxSelect,
            sortOrder: groupSeed.sortOrder,
          },
        });

        for (const optSeed of groupSeed.options) {
          await prisma.menuChoiceOption.upsert({
            where: { choiceGroupId_name: { choiceGroupId: group.id, name: optSeed.name } },
            update: {
              priceDelta: optSeed.priceDelta,
              isDefault: optSeed.isDefault,
              isAvailable: optSeed.isAvailable,
              sortOrder: optSeed.sortOrder,
            },
            create: {
              choiceGroupId: group.id,
              name: optSeed.name,
              priceDelta: optSeed.priceDelta,
              isDefault: optSeed.isDefault,
              isAvailable: optSeed.isAvailable,
              sortOrder: optSeed.sortOrder,
            },
          });
        }
      }
    }

    const outletId = outletIdByCode.get(item.outletCode)!;
    const stationId = stationIdByOutletAndCode.get(`${item.outletCode}:${item.kitchenCode}`)!;
    const menuItemId = menuItemIdByName.get(item.dishName)!;

    const outletMenuItem = await prisma.outletMenuItem.upsert({
      where: { outletId_code: { outletId, code: item.code } },
      update: {
        menuItemId,
        stationId,
        fullPrice: item.fullPrice,
        halfPrice: item.halfPrice,
        isHalfAvailable: item.isHalfAvailable,
        isHalfInferred: item.isHalfInferred,
        activeRule: item.activeRule,
        isActive: item.isActive,
      },
      create: {
        outletId,
        menuItemId,
        stationId,
        code: item.code,
        fullPrice: item.fullPrice,
        halfPrice: item.halfPrice,
        isHalfAvailable: item.isHalfAvailable,
        isHalfInferred: item.isHalfInferred,
        activeRule: item.activeRule,
        isActive: item.isActive,
      },
    });

    for (const portion of item.portions) {
      await prisma.menuItemPortion.upsert({
        where: { outletMenuItemId_code: { outletMenuItemId: outletMenuItem.id, code: portion.code } },
        update: {
          label: portion.label,
          price: portion.price,
          plateDeduction: portion.plateDeduction,
          isDefault: portion.isDefault,
          isAvailable: portion.isAvailable,
        },
        create: {
          outletMenuItemId: outletMenuItem.id,
          code: portion.code,
          label: portion.label,
          price: portion.price,
          plateDeduction: portion.plateDeduction,
          isDefault: portion.isDefault,
          isAvailable: portion.isAvailable,
        },
      });
    }

    for (const slot of item.timeSlots) {
      await prisma.menuTimeSlot.upsert({
        where: { outletMenuItemId_code: { outletMenuItemId: outletMenuItem.id, code: slot.code } },
        update: {
          label: slot.label,
          daysOfWeek: slot.daysOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          priceOverride: slot.priceOverride,
          isAvailable: slot.isAvailable,
        },
        create: {
          outletMenuItemId: outletMenuItem.id,
          code: slot.code,
          label: slot.label,
          daysOfWeek: slot.daysOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          priceOverride: slot.priceOverride,
          isAvailable: slot.isAvailable,
        },
      });
    }
  }

  console.log(`Seeded ${OUTLETS_SEED.length} outlets and ${NORMALIZED_CLIENT_MENU.length} outlet menu items.`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
