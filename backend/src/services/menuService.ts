import { PrismaClient } from "@prisma/client";
import {
  CATEGORIES_SEED,
  DayOfWeek,
  NORMALIZED_CLIENT_MENU,
  NormalizedOutletMenuItem,
  OUTLETS_SEED,
  STATIONS_SEED,
} from "../data/clientMenuData";
import { env } from "../config/env";

export interface MenuQueryFilters {
  outlet?: string;
  category?: string;
  station?: string;
  day?: string;
  time?: string;
  search?: string;
  includeUnavailable?: boolean;
}

export interface EvaluatedMenuItem extends NormalizedOutletMenuItem {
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
  item: NormalizedOutletMenuItem,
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
  private prisma: PrismaClient | null = null;
  private dbAvailable: boolean | null = null;
  private memoryItems: NormalizedOutletMenuItem[] = structuredClone(NORMALIZED_CLIENT_MENU);

  private getPrisma(): PrismaClient | null {
    if (!env.databaseUrl) return null;
    if (!this.prisma) {
      this.prisma = new PrismaClient();
    }
    return this.prisma;
  }

  private async loadFromDatabase(): Promise<NormalizedOutletMenuItem[] | null> {
    if (this.dbAvailable === false) return null;
    const client = this.getPrisma();
    if (!client) {
      this.dbAvailable = false;
      return null;
    }

    try {
      const rows = await client.outletMenuItem.findMany({
        include: {
          outlet: true,
          kitchenStation: true,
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

      if (rows.length === 0) {
        // Database is connected but not seeded yet; use normalized client dataset
        this.dbAvailable = false;
        return null;
      }

      this.dbAvailable = true;
      return rows.map((row) => ({
        code: row.code,
        outletCode: row.outlet.code as NormalizedOutletMenuItem["outletCode"],
        outletName: row.outlet.name,
        categoryCode: row.menuItem.category.code as NormalizedOutletMenuItem["categoryCode"],
        categoryName: row.menuItem.category.name,
        dishName: row.menuItem.name,
        isBiryani: row.menuItem.isBiryani,
        biryaniType: (row.menuItem.biryaniType as NormalizedOutletMenuItem["biryaniType"]) ?? null,
        kitchenCode: row.kitchenStation.code as NormalizedOutletMenuItem["kitchenCode"],
        kitchenName: row.kitchenStation.name,
        fullPrice: row.fullPrice,
        halfPrice: row.halfPrice,
        isHalfAvailable: row.isHalfAvailable,
        isHalfInferred: row.isHalfInferred,
        activeRule: row.activeRule as NormalizedOutletMenuItem["activeRule"],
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
    } catch {
      this.dbAvailable = false;
      return null;
    }
  }

  private async getAllItems(): Promise<{ source: "postgres" | "client-seed"; items: NormalizedOutletMenuItem[] }> {
    const dbItems = await this.loadFromDatabase();
    if (dbItems) {
      return { source: "postgres", items: dbItems };
    }
    return { source: "client-seed", items: this.memoryItems };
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

  public async listMenu(filters: MenuQueryFilters): Promise<{
    source: "postgres" | "client-seed";
    total: number;
    items: EvaluatedMenuItem[];
  }> {
    const { source, items } = await this.getAllItems();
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
      source,
      total: filtered.length,
      items: filtered,
    };
  }

  public async getItemByCode(code: string): Promise<EvaluatedMenuItem | null> {
    const normalizedCode = code.trim().toUpperCase();
    const { items } = await this.getAllItems();
    const found = items.find((item) => item.code === normalizedCode);
    return found ? evaluateItemForSlot(found, null, null) : null;
  }

  public async updateMenuItem(code: string, updates: UpdateMenuItemInput): Promise<EvaluatedMenuItem | null> {
    const normalizedCode = code.trim().toUpperCase();
    const { source } = await this.getAllItems();

    if (source === "postgres" && this.prisma) {
      const existing = await this.prisma.outletMenuItem.findFirst({
        where: { code: normalizedCode },
      });
      if (!existing) return null;

      await this.prisma.outletMenuItem.update({
        where: { id: existing.id },
        data: {
          ...(typeof updates.fullPrice === "number" ? { fullPrice: updates.fullPrice } : {}),
          ...(updates.halfPrice !== undefined
            ? {
                halfPrice: updates.halfPrice,
                isHalfAvailable: updates.halfPrice !== null,
                isHalfInferred: false,
              }
            : {}),
          ...(typeof updates.isActive === "boolean" ? { isActive: updates.isActive } : {}),
        },
      });

      if (typeof updates.fullPrice === "number") {
        await this.prisma.menuItemPortion.updateMany({
          where: { outletMenuItemId: existing.id, code: "FULL" },
          data: { price: updates.fullPrice },
        });
      }

      if (updates.timeSlotCode) {
        await this.prisma.menuTimeSlot.updateMany({
          where: { outletMenuItemId: existing.id, code: updates.timeSlotCode },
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

      return this.getItemByCode(normalizedCode);
    }

    const idx = this.memoryItems.findIndex((item) => item.code === normalizedCode);
    if (idx === -1) return null;

    const current = this.memoryItems[idx];
    const nextFullPrice = typeof updates.fullPrice === "number" ? updates.fullPrice : current.fullPrice;
    const nextHalfPrice = updates.halfPrice !== undefined ? updates.halfPrice : current.halfPrice;

    const nextPortions = current.portions.map((p) => {
      if (p.code === "FULL") return { ...p, price: nextFullPrice };
      if (p.code === "HALF" && nextHalfPrice !== null) return { ...p, price: nextHalfPrice };
      return p;
    });

    const nextSlots = current.timeSlots.map((slot) => {
      if (updates.timeSlotCode && slot.code === updates.timeSlotCode) {
        return {
          ...slot,
          isAvailable:
            typeof updates.timeSlotAvailable === "boolean"
              ? updates.timeSlotAvailable
              : slot.isAvailable,
          priceOverride:
            updates.timeSlotPriceOverride !== undefined
              ? updates.timeSlotPriceOverride
              : slot.priceOverride,
        };
      }
      return slot;
    });

    this.memoryItems[idx] = {
      ...current,
      fullPrice: nextFullPrice,
      halfPrice: nextHalfPrice,
      isHalfAvailable: nextHalfPrice !== null,
      isActive: typeof updates.isActive === "boolean" ? updates.isActive : current.isActive,
      portions: nextPortions,
      timeSlots: nextSlots,
    };

    return evaluateItemForSlot(this.memoryItems[idx], null, null);
  }

  public async previewOrder(input: OrderPreviewInput): Promise<{
    outletCode: string;
    outletName: string;
    lines: OrderPreviewLineResult[];
    subtotal: number;
    totalPlateDeduction: number;
  }> {
    const outletCode = input.outletCode.trim().toUpperCase();
    const outlet = OUTLETS_SEED.find((o) => o.code === outletCode);
    if (!outlet) {
      throw new Error(`Unknown outlet: ${input.outletCode}`);
    }

    const day = normalizeDay(input.day);
    const timeMinutes = input.time ? parseTimeToMinutes(input.time) : null;
    if (input.time && timeMinutes === null) {
      throw new Error("Invalid time format. Expected HH:mm (24-hour).");
    }

    const { items } = await this.getAllItems();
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

      for (const group of evaluated.choiceGroups) {
        const provided = lineInput.choices?.find(
          (c) => c.groupName.toLowerCase() === group.name.toLowerCase(),
        );
        const chosenNames = provided?.optionNames ?? [];
        if (group.isRequired && chosenNames.length < group.minSelect) {
          const defaultOpt = group.options.find((o) => o.isDefault && o.isAvailable);
          if (defaultOpt) {
            selectedChoices.push({ groupName: group.name, optionNames: [defaultOpt.name] });
            choiceDelta += defaultOpt.priceDelta;
          } else {
            throw new Error(`Selection required for "${group.name}" on ${evaluated.dishName}`);
          }
        } else if (chosenNames.length > 0) {
          if (chosenNames.length > group.maxSelect) {
            throw new Error(`Too many options selected for "${group.name}" on ${evaluated.dishName}`);
          }
          for (const optName of chosenNames) {
            const opt = group.options.find(
              (o) => o.name.toLowerCase() === optName.toLowerCase() && o.isAvailable,
            );
            if (!opt) {
              throw new Error(`Invalid option "${optName}" for "${group.name}"`);
            }
            choiceDelta += opt.priceDelta;
          }
          selectedChoices.push({ groupName: group.name, optionNames: chosenNames });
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
