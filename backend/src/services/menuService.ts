import { prisma } from "../lib/prisma";
import {
  CATEGORIES_SEED,
  DayOfWeek,
  NormalizedOutletMenuItem,
  OUTLETS_SEED,
  STATIONS_SEED,
} from "../data/clientMenuData";

type MenuRuntimeItem = Omit<
  NormalizedOutletMenuItem,
  "outletCode" | "categoryCode" | "kitchenCode" | "biryaniType" | "activeRule"
> & {
  outletCode: string;
  categoryCode: string;
  kitchenCode: string;
  biryaniType: string | null;
  activeRule: string;
};

export interface MenuAccessContext {
  companyId: string;
  outletId: string;
}

export interface MenuQueryFilters {
  outlet?: string;
  category?: string;
  station?: string;
  day?: string;
  time?: string;
  search?: string;
  includeUnavailable?: boolean;
}

export interface EvaluatedMenuItem extends MenuRuntimeItem {
  isAvailableForSlot: boolean;
  matchedSlotCode: string | null;
  matchedSlotLabel: string | null;
  effectiveFullPrice: number;
  effectiveHalfPrice: number | null;
}

export interface OrderPreviewLineInput {
  code: string;
  portionCode: "FULL" | "HALF";
  quantity: number;
  choices?: Array<{ groupName: string; optionNames: string[] }>;
}

export interface OrderPreviewInput {
  outletCode: string;
  day?: string;
  time?: string;
  items: OrderPreviewLineInput[];
}

export interface OrderPreviewLineResult {
  code: string;
  dishName: string;
  portionCode: "FULL" | "HALF";
  portionLabel: string;
  quantity: number;
  unitPrice: number;
  choiceDelta: number;
  lineTotal: number;
  plateDeduction: number;
  kitchenCode: string;
  kitchenName: string;
  matchedSlotLabel: string | null;
  selectedChoices: Array<{ groupName: string; optionNames: string[] }>;
}

export interface UpdateMenuItemInput {
  fullPrice?: number;
  halfPrice?: number | null;
  isActive?: boolean;
  timeSlotCode?: string;
  timeSlotAvailable?: boolean;
  timeSlotPriceOverride?: number | null;
}

const VALID_DAYS = new Set<DayOfWeek>(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]);

function parseTimeToMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function normalizeDay(day?: string): DayOfWeek | null {
  if (!day) return null;
  const upper = day.trim().toUpperCase().slice(0, 3) as DayOfWeek;
  return VALID_DAYS.has(upper) ? upper : null;
}

function evaluateItemForSlot(
  item: MenuRuntimeItem,
  day?: DayOfWeek | null,
  timeMinutes?: number | null,
): EvaluatedMenuItem {
  if (!item.isActive) {
    return {
      ...item,
      isAvailableForSlot: false,
      matchedSlotCode: null,
      matchedSlotLabel: null,
      effectiveFullPrice: item.fullPrice,
      effectiveHalfPrice: item.halfPrice,
    };
  }

  // If no day/time filter is provided, check whether at least one slot is enabled
  if (!day && timeMinutes === null) {
    const firstAvailable = item.timeSlots.find((s) => s.isAvailable) ?? null;
    const override = firstAvailable?.priceOverride ?? null;
    return {
      ...item,
      isAvailableForSlot: firstAvailable !== null,
      matchedSlotCode: firstAvailable?.code ?? null,
      matchedSlotLabel: firstAvailable?.label ?? null,
      effectiveFullPrice: override ?? item.fullPrice,
      effectiveHalfPrice: item.halfPrice,
    };
  }

  const matchedSlot = item.timeSlots.find((slot) => {
    if (!slot.isAvailable) return false;
    if (day && !slot.daysOfWeek.includes(day)) return false;
    if (timeMinutes !== null && timeMinutes !== undefined) {
      const start = parseTimeToMinutes(slot.startTime);
      const end = parseTimeToMinutes(slot.endTime);
      if (start !== null && end !== null && (timeMinutes < start || timeMinutes > end)) {
        return false;
      }
    }
    return true;
  });

  if (!matchedSlot) {
    return {
      ...item,
      isAvailableForSlot: false,
      matchedSlotCode: null,
      matchedSlotLabel: null,
      effectiveFullPrice: item.fullPrice,
      effectiveHalfPrice: item.halfPrice,
    };
  }

  const effectiveFullPrice = matchedSlot.priceOverride ?? item.fullPrice;
  const effectiveHalfPrice =
    matchedSlot.priceOverride !== null && item.isHalfAvailable
      ? Math.round((matchedSlot.priceOverride * 0.6) / 10) * 10
      : item.halfPrice;

  return {
    ...item,
    isAvailableForSlot: true,
    matchedSlotCode: matchedSlot.code,
    matchedSlotLabel: matchedSlot.label,
    effectiveFullPrice,
    effectiveHalfPrice,
  };
}

class MenuService {
  private async loadFromDatabase(
    context: MenuAccessContext,
  ): Promise<MenuRuntimeItem[]> {
    const rows = await prisma.outletMenuItem.findMany({
      where: {
        companyId: context.companyId,
        outletId: context.outletId,
      },
      include: {
        outlet: true,
        station: true,
        menuItem: {
          include: {
            category: true,
            choiceGroups: {
              orderBy: { sortOrder: "asc" },
              include: {
                options: {
                  orderBy: { sortOrder: "asc" },
                },
              },
            },
          },
        },
        portions: true,
        timeSlots: true,
      },
      orderBy: { code: "asc" },
    });

    return rows.map((row) => ({
      code: row.code,
      outletCode: row.outlet.code,
      outletName: row.outlet.name,
      categoryCode: row.menuItem.category.code,
      categoryName: row.menuItem.category.name,
      dishName: row.menuItem.name,
      isBiryani: row.menuItem.isBiryani,
      biryaniType: row.menuItem.biryaniType,
      kitchenCode: row.station.code,
      kitchenName: row.station.name,
      fullPrice: row.fullPrice,
      halfPrice: row.halfPrice,
      isHalfAvailable: row.isHalfAvailable,
      isHalfInferred: row.isHalfInferred,
      activeRule: row.activeRule,
      isActive: row.isActive,
      portions: row.portions.map((p) => ({
        code: p.code as "FULL" | "HALF",
        label: p.label,
        price: p.price,
        plateDeduction: Number(p.plateDeduction),
        isDefault: p.isDefault,
        isAvailable: p.isAvailable,
      })),
      timeSlots: row.timeSlots.map((s) => ({
        code: s.code,
        label: s.label,
        daysOfWeek: s.daysOfWeek as DayOfWeek[],
        startTime: s.startTime,
        endTime: s.endTime,
        priceOverride: s.priceOverride,
        isAvailable: s.isAvailable,
      })),
      choiceGroups: row.menuItem.choiceGroups.map((g) => ({
        name: g.name,
        isRequired: g.isRequired,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        sortOrder: g.sortOrder,
        options: g.options.map((o) => ({
          name: o.name,
          priceDelta: o.priceDelta,
          isDefault: o.isDefault,
          isAvailable: o.isAvailable,
          sortOrder: o.sortOrder,
        })),
      })),
    }));
  }

  private async getAllItems(
    context: MenuAccessContext,
  ): Promise<{ source: "postgres"; items: MenuRuntimeItem[] }> {
    const items = await this.loadFromDatabase(context);
    return { source: "postgres", items };
  }

  public getOutletsWithStations() {
    return OUTLETS_SEED.map((outlet) => ({
      ...outlet,
      stations: STATIONS_SEED.map((s) => ({
        ...s,
        screenCode: `${outlet.code}-${s.code}`,
      })),
    }));
  }

  public getCategories() {
    return CATEGORIES_SEED;
  }

  public async listMenu(context: MenuAccessContext, filters: MenuQueryFilters): Promise<{
    source: "postgres";
    total: number;
    items: EvaluatedMenuItem[];
  }> {
    const { items } = await this.getAllItems(context);
    const outletFilter = filters.outlet?.trim().toUpperCase();
    const categoryFilter = filters.category?.trim().toUpperCase();
    const stationFilter = filters.station?.trim().toUpperCase();
    const searchFilter = filters.search?.trim().toLowerCase();
    const day = normalizeDay(filters.day);
    const timeMinutes = filters.time ? parseTimeToMinutes(filters.time) : null;

    if (filters.time && timeMinutes === null) {
      throw new Error("Invalid time format. Expected HH:mm (24-hour).");
    }
    if (filters.day && !day) {
      throw new Error("Invalid day format. Expected MON, TUE, WED, THU, FRI, SAT, or SUN.");
    }

    const filtered = items
      .filter((item) => {
        if (outletFilter && item.outletCode !== outletFilter) return false;
        if (categoryFilter && item.categoryCode !== categoryFilter) return false;
        if (stationFilter && item.kitchenCode !== stationFilter) return false;
        if (
          searchFilter &&
          !item.dishName.toLowerCase().includes(searchFilter) &&
          !item.code.toLowerCase().includes(searchFilter)
        ) {
          return false;
        }
        return true;
      })
      .map((item) => evaluateItemForSlot(item, day, timeMinutes))
      .filter((item) => (filters.includeUnavailable === false ? item.isAvailableForSlot : true))
      .sort((a, b) => a.code.localeCompare(b.code));

    return {
      source: "postgres",
      total: filtered.length,
      items: filtered,
    };
  }

  public async getItemByCode(context: MenuAccessContext, code: string): Promise<EvaluatedMenuItem | null> {
    const normalizedCode = code.trim().toUpperCase();
    const { items } = await this.getAllItems(context);
    const found = items.find((item) => item.code === normalizedCode);
    return found ? evaluateItemForSlot(found, null, null) : null;
  }

  public async updateMenuItem(
    context: MenuAccessContext,
    code: string,
    updates: UpdateMenuItemInput,
  ): Promise<EvaluatedMenuItem | null> {
    const normalizedCode = code.trim().toUpperCase();

    const existing = await prisma.outletMenuItem.findFirst({
      where: {
        companyId: context.companyId,
        outletId: context.outletId,
        code: normalizedCode,
      },
      select: { id: true },
    });

    if (!existing) return null;

    await prisma.$transaction(async (tx) => {
      let timeSlotId: string | undefined;

      if (updates.timeSlotCode) {
        const slot = await tx.menuTimeSlot.findFirst({
          where: {
            outletMenuItemId: existing.id,
            code: updates.timeSlotCode.trim().toUpperCase(),
          },
          select: { id: true },
        });

        if (!slot) {
          throw new Error("Menu time slot not found");
        }

        timeSlotId = slot.id;
      }

      const hasOutletLevelUpdates =
        typeof updates.fullPrice === "number" ||
        updates.halfPrice !== undefined ||
        typeof updates.isActive === "boolean";

      if (hasOutletLevelUpdates) {
        const updated = await tx.outletMenuItem.updateMany({
          where: {
            id: existing.id,
            companyId: context.companyId,
            outletId: context.outletId,
          },
          data: {
            ...(typeof updates.fullPrice === "number"
              ? { fullPrice: updates.fullPrice }
              : {}),
            ...(updates.halfPrice !== undefined
              ? {
                  halfPrice: updates.halfPrice,
                  isHalfAvailable: updates.halfPrice !== null,
                  isHalfInferred: false,
                }
              : {}),
            ...(typeof updates.isActive === "boolean"
              ? { isActive: updates.isActive }
              : {}),
          },
        });

        if (updated.count !== 1) {
          throw new Error("Menu item not found");
        }
      }

      if (typeof updates.fullPrice === "number") {
        await tx.menuItemPortion.updateMany({
          where: {
            outletMenuItemId: existing.id,
            code: "FULL",
          },
          data: { price: updates.fullPrice },
        });
      }

      if (updates.halfPrice !== undefined) {
        await tx.menuItemPortion.updateMany({
          where: {
            outletMenuItemId: existing.id,
            code: "HALF",
          },
          data:
            updates.halfPrice === null
              ? { isAvailable: false }
              : {
                  price: updates.halfPrice,
                  isAvailable: true,
                },
        });
      }

      if (timeSlotId) {
        await tx.menuTimeSlot.updateMany({
          where: {
            id: timeSlotId,
            outletMenuItemId: existing.id,
          },
          data: {
            ...(typeof updates.timeSlotAvailable === "boolean"
              ? { isAvailable: updates.timeSlotAvailable }
              : {}),
            ...(updates.timeSlotPriceOverride !== undefined
              ? { priceOverride: updates.timeSlotPriceOverride }
              : {}),
          },
        });
      }
    });

    return this.getItemByCode(context, normalizedCode);
  }

  public async previewOrder(context: MenuAccessContext, input: OrderPreviewInput): Promise<{
    outletCode: string;
    outletName: string;
    lines: OrderPreviewLineResult[];
    subtotal: number;
    totalPlateDeduction: number;
  }> {
    const requestedOutletCode = input.outletCode.trim().toUpperCase();

    const outlet = await prisma.outlet.findFirst({
      where: {
        id: context.outletId,
        companyId: context.companyId,
        isActive: true,
      },
      select: {
        id: true,
        companyId: true,
        code: true,
        name: true,
      },
    });

    if (!outlet || outlet.code !== requestedOutletCode) {
      throw new Error("Outlet not found");
    }

    const outletCode = outlet.code;

    const day = normalizeDay(input.day);
    const timeMinutes = input.time ? parseTimeToMinutes(input.time) : null;
    if (input.time && timeMinutes === null) {
      throw new Error("Invalid time format. Expected HH:mm (24-hour).");
    }

    const { items } = await this.getAllItems(context);
    const lines: OrderPreviewLineResult[] = [];
    let subtotal = 0;
    let totalPlateDeduction = 0;

    for (const lineInput of input.items) {
      const code = lineInput.code.trim().toUpperCase();
      const rawItem = items.find((i) => i.code === code && i.outletCode === outletCode);
      if (!rawItem) {
        throw new Error(`Menu item ${code} is not available at ${outlet.name}`);
      }

      const evaluated = evaluateItemForSlot(rawItem, day, timeMinutes);
      if (!evaluated.isAvailableForSlot) {
        throw new Error(
          `${evaluated.dishName} (${code}) is not available at ${outlet.name} for the selected time slot`,
        );
      }

      const portion = evaluated.portions.find(
        (p) => p.code === lineInput.portionCode && p.isAvailable,
      );
      if (!portion) {
        throw new Error(`Portion ${lineInput.portionCode} is not available for ${evaluated.dishName} (${code})`);
      }

      if (!Number.isInteger(lineInput.quantity) || lineInput.quantity <= 0) {
        throw new Error(`Invalid quantity for ${code}`);
      }

      // Compute effective unit price (respecting time-slot override if present)
      const unitPrice =
        portion.code === "FULL"
          ? evaluated.effectiveFullPrice
          : (evaluated.effectiveHalfPrice ?? portion.price);

      let choiceDelta = 0;
      const selectedChoices: Array<{ groupName: string; optionNames: string[] }> = [];

      const groupsByName = new Map(
        evaluated.choiceGroups.map((group) => [
          group.name.trim().toLowerCase(),
          group,
        ]),
      );

      if (groupsByName.size !== evaluated.choiceGroups.length) {
        throw new Error("Duplicate choice group configuration");
      }

      const providedChoices = new Map<string, string[]>();

      for (const choice of lineInput.choices ?? []) {
        const key = choice.groupName.trim().toLowerCase();

        if (!groupsByName.has(key)) {
          throw new Error(`Unknown choice group "${choice.groupName}"`);
        }
        if (providedChoices.has(key)) {
          throw new Error(`Choice group "${choice.groupName}" was provided more than once`);
        }

        providedChoices.set(key, choice.optionNames);
      }

      for (const group of evaluated.choiceGroups) {
        const min = Math.max(group.minSelect, group.isRequired ? 1 : 0);
        const max = group.maxSelect;

        if (
          !Number.isInteger(min) ||
          !Number.isInteger(max) ||
          min < 0 ||
          max < min
        ) {
          throw new Error(`Invalid selection limits for "${group.name}"`);
        }

        const chosen = [];
        const seen = new Set<string>();

        for (const name of providedChoices.get(group.name.trim().toLowerCase()) ?? []) {
          const key = name.trim().toLowerCase();

          if (!key || seen.has(key)) {
            throw new Error(`Duplicate or empty option in "${group.name}"`);
          }

          const option = group.options.find(
            (candidate) =>
              candidate.name.trim().toLowerCase() === key &&
              candidate.isAvailable,
          );

          if (!option) {
            throw new Error(`Invalid or unavailable option "${name}" in "${group.name}"`);
          }

          chosen.push(option);
          seen.add(key);
        }

        if (chosen.length > max) {
          throw new Error(`Too many options selected for "${group.name}"`);
        }

        for (const option of group.options) {
          if (chosen.length >= min) break;

          const key = option.name.trim().toLowerCase();
          if (option.isDefault && option.isAvailable && !seen.has(key)) {
            chosen.push(option);
            seen.add(key);
          }
        }

        if (chosen.length < min) {
          throw new Error(`Selection required for "${group.name}"`);
        }

        if (chosen.length > 0) {
          choiceDelta += chosen.reduce((sum, option) => sum + option.priceDelta, 0);
          selectedChoices.push({
            groupName: group.name,
            optionNames: chosen.map((option) => option.name),
          });
        }
      }

      const lineTotal = (unitPrice + choiceDelta) * lineInput.quantity;
      const plateDeduction = Number((portion.plateDeduction * lineInput.quantity).toFixed(2));
      subtotal += lineTotal;
      totalPlateDeduction = Number((totalPlateDeduction + plateDeduction).toFixed(2));

      lines.push({
        code: evaluated.code,
        dishName: evaluated.dishName,
        portionCode: portion.code,
        portionLabel: portion.label,
        quantity: lineInput.quantity,
        unitPrice,
        choiceDelta,
        lineTotal,
        plateDeduction,
        kitchenCode: evaluated.kitchenCode,
        kitchenName: evaluated.kitchenName,
        matchedSlotLabel: evaluated.matchedSlotLabel,
        selectedChoices,
      });
    }

    return {
      outletCode: outlet.code,
      outletName: outlet.name,
      lines,
      subtotal,
      totalPlateDeduction,
    };
  }
}

export const menuService = new MenuService();
