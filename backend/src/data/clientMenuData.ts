// Normalized client menu data sourced from documents/DASTARKHWAN_MENU_AND_BANQUET.xlsx
// and rules in docs/DECISION_LOG.md (25 December 2026).

export type OutletCode = "AMINABAD" | "HAZRATGANJ" | "GOMTINAGAR";
export type StationCode = "DUM" | "MAIN" | "SWEET" | "TANDOOR" | "TAWA";
export type CategoryCode = "BIRYANI" | "HANDI" | "KEBAB" | "CURRY" | "BREAD" | "DESSERT";
export type DayOfWeek = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";

export interface RawClientMenuRow {
  code: string;
  outlet: OutletCode;
  section: CategoryCode;
  dish: string;
  fullPrice: number;
  halfPriceInput: number | "half avl" | null;
  kitchen: StationCode;
  active: "Y" | "Fri only";
}

export interface NormalizedPortion {
  code: "FULL" | "HALF";
  label: string;
  price: number;
  plateDeduction: number;
  isDefault: boolean;
  isAvailable: boolean;
}

export interface NormalizedTimeSlot {
  code: string;
  label: string;
  daysOfWeek: DayOfWeek[];
  startTime: string;
  endTime: string;
  priceOverride: number | null;
  isAvailable: boolean;
}

export interface ChoiceOptionSeed {
  name: string;
  priceDelta: number;
  isDefault: boolean;
  isAvailable: boolean;
  sortOrder: number;
}

export interface ChoiceGroupSeed {
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  options: ChoiceOptionSeed[];
}

export interface NormalizedOutletMenuItem {
  code: string;
  outletCode: OutletCode;
  outletName: string;
  categoryCode: CategoryCode;
  categoryName: string;
  dishName: string;
  isBiryani: boolean;
  biryaniType: "MUTTON" | "CHICKEN" | "VEG" | null;
  kitchenCode: StationCode;
  kitchenName: string;
  fullPrice: number;
  halfPrice: number | null;
  isHalfAvailable: boolean;
  isHalfInferred: boolean;
  activeRule: "Y" | "FRI_ONLY" | "FRI_SUN_MORNING";
  isActive: boolean;
  portions: NormalizedPortion[];
  timeSlots: NormalizedTimeSlot[];
  choiceGroups: ChoiceGroupSeed[];
}

export const COMPANY_SEED = {
  name: "Nawabi Dastarkhwan Foods Pvt. Ltd.",
  slug: "nawabi-dastarkhwan",
};

export const OUTLETS_SEED: Array<{ code: OutletCode; name: string }> = [
  { code: "AMINABAD", name: "Aminabad" },
  { code: "HAZRATGANJ", name: "Hazratganj" },
  { code: "GOMTINAGAR", name: "Gomti Nagar" },
];

export const STATIONS_SEED: Array<{ code: StationCode; name: string }> = [
  { code: "DUM", name: "Dum" },
  { code: "MAIN", name: "Main" },
  { code: "SWEET", name: "Sweet" },
  { code: "TANDOOR", name: "Tandoor" },
  { code: "TAWA", name: "Tawa" },
];

export const CATEGORIES_SEED: Array<{ code: CategoryCode; name: string; sortOrder: number }> = [
  { code: "BIRYANI", name: "Biryani", sortOrder: 1 },
  { code: "HANDI", name: "Handi", sortOrder: 2 },
  { code: "KEBAB", name: "Kebab", sortOrder: 3 },
  { code: "CURRY", name: "Curry", sortOrder: 4 },
  { code: "BREAD", name: "Bread", sortOrder: 5 },
  { code: "DESSERT", name: "Dessert", sortOrder: 6 },
];

// All 63 unique menu items from DASTARKHWAN_MENU_AND_BANQUET.xlsx ("MENU" sheet, 67 rows minus 4 exact duplicates: ND523, ND516, ND539, ND560)
export const RAW_CLIENT_MENU_ROWS: RawClientMenuRow[] = [
  { code: "ND538", outlet: "AMINABAD", section: "BREAD", dish: "Ulte Tawe ka Paratha", fullPrice: 50, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND536", outlet: "AMINABAD", section: "BREAD", dish: "Sheermal", fullPrice: 60, halfPriceInput: "half avl", kitchen: "SWEET", active: "Y" },
  { code: "ND523", outlet: "HAZRATGANJ", section: "CURRY", dish: "Mutton Korma", fullPrice: 360, halfPriceInput: 220, kitchen: "MAIN", active: "Y" },
  { code: "ND559", outlet: "HAZRATGANJ", section: "HANDI", dish: "Mutton Biryani Handi (5 kg)", fullPrice: 4600, halfPriceInput: "half avl", kitchen: "DUM", active: "Y" },
  { code: "ND505", outlet: "HAZRATGANJ", section: "BIRYANI", dish: "Chicken Biryani", fullPrice: 300, halfPriceInput: 180, kitchen: "SWEET", active: "Y" },
  { code: "ND542", outlet: "HAZRATGANJ", section: "BREAD", dish: "Rumali Roti", fullPrice: 30, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND520", outlet: "HAZRATGANJ", section: "KEBAB", dish: "Boti Kebab", fullPrice: 360, halfPriceInput: null, kitchen: "TANDOOR", active: "Y" },
  { code: "ND521", outlet: "GOMTINAGAR", section: "KEBAB", dish: "Boti Kebab", fullPrice: 390, halfPriceInput: null, kitchen: "SWEET", active: "Y" },
  { code: "ND534", outlet: "HAZRATGANJ", section: "CURRY", dish: "Paneer Lababdar", fullPrice: 280, halfPriceInput: 170, kitchen: "DUM", active: "Y" },
  { code: "ND517", outlet: "HAZRATGANJ", section: "KEBAB", dish: "Shami Kebab (4)", fullPrice: 260, halfPriceInput: null, kitchen: "SWEET", active: "Y" },
  { code: "ND511", outlet: "HAZRATGANJ", section: "KEBAB", dish: "Galouti Kebab (4)", fullPrice: 320, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND516", outlet: "AMINABAD", section: "KEBAB", dish: "Shami Kebab (4)", fullPrice: 260, halfPriceInput: null, kitchen: "TAWA", active: "Y" },
  { code: "ND502", outlet: "HAZRATGANJ", section: "BIRYANI", dish: "Mutton Biryani", fullPrice: 380, halfPriceInput: 230, kitchen: "TAWA", active: "Y" },
  { code: "ND510", outlet: "AMINABAD", section: "KEBAB", dish: "Galouti Kebab (4)", fullPrice: 320, halfPriceInput: null, kitchen: "TAWA", active: "Y" },
  { code: "ND545", outlet: "HAZRATGANJ", section: "DESSERT", dish: "Phirni", fullPrice: 90, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND501", outlet: "AMINABAD", section: "BIRYANI", dish: "Mutton Biryani", fullPrice: 380, halfPriceInput: null, kitchen: "TANDOOR", active: "Y" },
  { code: "ND515", outlet: "GOMTINAGAR", section: "KEBAB", dish: "Kakori Kebab (4)", fullPrice: 370, halfPriceInput: "half avl", kitchen: "TAWA", active: "Y" },
  { code: "ND535", outlet: "GOMTINAGAR", section: "CURRY", dish: "Paneer Lababdar", fullPrice: 310, halfPriceInput: 190, kitchen: "MAIN", active: "Y" },
  { code: "ND528", outlet: "AMINABAD", section: "CURRY", dish: "Paya", fullPrice: 300, halfPriceInput: 180, kitchen: "MAIN", active: "Y" },
  { code: "ND551", outlet: "HAZRATGANJ", section: "DESSERT", dish: "Kulfi", fullPrice: 100, halfPriceInput: "half avl", kitchen: "TAWA", active: "Y" },
  { code: "ND529", outlet: "GOMTINAGAR", section: "CURRY", dish: "Paya", fullPrice: 330, halfPriceInput: 200, kitchen: "SWEET", active: "Fri only" },
  { code: "ND537", outlet: "GOMTINAGAR", section: "BREAD", dish: "Sheermal", fullPrice: 90, halfPriceInput: null, kitchen: "SWEET", active: "Y" },
  { code: "ND552", outlet: "GOMTINAGAR", section: "DESSERT", dish: "Kulfi", fullPrice: 130, halfPriceInput: null, kitchen: "MAIN", active: "Y" },
  { code: "ND514", outlet: "HAZRATGANJ", section: "KEBAB", dish: "Kakori Kebab (4)", fullPrice: 340, halfPriceInput: null, kitchen: "TANDOOR", active: "Y" },
  { code: "ND553", outlet: "HAZRATGANJ", section: "HANDI", dish: "Mutton Biryani Handi (2 kg)", fullPrice: 1900, halfPriceInput: "half avl", kitchen: "DUM", active: "Y" },
  { code: "ND533", outlet: "AMINABAD", section: "CURRY", dish: "Paneer Lababdar", fullPrice: 280, halfPriceInput: 170, kitchen: "DUM", active: "Y" },
  { code: "ND513", outlet: "AMINABAD", section: "KEBAB", dish: "Kakori Kebab (4)", fullPrice: 340, halfPriceInput: null, kitchen: "TAWA", active: "Y" },
  { code: "ND539", outlet: "HAZRATGANJ", section: "BREAD", dish: "Ulte Tawe ka Paratha", fullPrice: 50, halfPriceInput: "half avl", kitchen: "TAWA", active: "Y" },
  { code: "ND522", outlet: "AMINABAD", section: "CURRY", dish: "Mutton Korma", fullPrice: 360, halfPriceInput: 220, kitchen: "SWEET", active: "Y" },
  { code: "ND562", outlet: "HAZRATGANJ", section: "HANDI", dish: "Veg Biryani Handi (2 kg)", fullPrice: 1100, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND555", outlet: "AMINABAD", section: "HANDI", dish: "Chicken Biryani Handi (2 kg)", fullPrice: 1500, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND548", outlet: "HAZRATGANJ", section: "DESSERT", dish: "Shahi Tukda", fullPrice: 120, halfPriceInput: null, kitchen: "TANDOOR", active: "Y" },
  { code: "ND504", outlet: "AMINABAD", section: "BIRYANI", dish: "Chicken Biryani", fullPrice: 300, halfPriceInput: 180, kitchen: "SWEET", active: "Y" },
  { code: "ND532", outlet: "GOMTINAGAR", section: "CURRY", dish: "Chicken Stew", fullPrice: 330, halfPriceInput: 200, kitchen: "TANDOOR", active: "Y" },
  { code: "ND506", outlet: "GOMTINAGAR", section: "BIRYANI", dish: "Chicken Biryani", fullPrice: 330, halfPriceInput: 200, kitchen: "TAWA", active: "Y" },
  { code: "ND508", outlet: "HAZRATGANJ", section: "BIRYANI", dish: "Veg Biryani", fullPrice: 220, halfPriceInput: 130, kitchen: "TANDOOR", active: "Y" },
  { code: "ND527", outlet: "GOMTINAGAR", section: "CURRY", dish: "Nihari", fullPrice: 410, halfPriceInput: 250, kitchen: "TANDOOR", active: "Y" },
  { code: "ND550", outlet: "AMINABAD", section: "DESSERT", dish: "Kulfi", fullPrice: 100, halfPriceInput: "half avl", kitchen: "SWEET", active: "Y" },
  { code: "ND560", outlet: "GOMTINAGAR", section: "HANDI", dish: "Mutton Biryani Handi (5 kg)", fullPrice: 4600, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND518", outlet: "GOMTINAGAR", section: "KEBAB", dish: "Shami Kebab (4)", fullPrice: 290, halfPriceInput: "half avl", kitchen: "SWEET", active: "Y" },
  { code: "ND540", outlet: "GOMTINAGAR", section: "BREAD", dish: "Ulte Tawe ka Paratha", fullPrice: 80, halfPriceInput: "half avl", kitchen: "TAWA", active: "Y" },
  { code: "ND525", outlet: "AMINABAD", section: "CURRY", dish: "Nihari", fullPrice: 380, halfPriceInput: 230, kitchen: "TAWA", active: "Y" },
  { code: "ND526", outlet: "HAZRATGANJ", section: "CURRY", dish: "Nihari", fullPrice: 380, halfPriceInput: null, kitchen: "SWEET", active: "Y" },
  { code: "ND547", outlet: "AMINABAD", section: "DESSERT", dish: "Shahi Tukda", fullPrice: 120, halfPriceInput: null, kitchen: "MAIN", active: "Y" },
  { code: "ND563", outlet: "GOMTINAGAR", section: "HANDI", dish: "Veg Biryani Handi (2 kg)", fullPrice: 1100, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND541", outlet: "AMINABAD", section: "BREAD", dish: "Rumali Roti", fullPrice: 30, halfPriceInput: "half avl", kitchen: "MAIN", active: "Y" },
  { code: "ND557", outlet: "GOMTINAGAR", section: "HANDI", dish: "Chicken Biryani Handi (2 kg)", fullPrice: 1500, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND543", outlet: "GOMTINAGAR", section: "BREAD", dish: "Rumali Roti", fullPrice: 60, halfPriceInput: null, kitchen: "SWEET", active: "Y" },
  { code: "ND509", outlet: "GOMTINAGAR", section: "BIRYANI", dish: "Veg Biryani", fullPrice: 250, halfPriceInput: 150, kitchen: "TAWA", active: "Y" },
  { code: "ND558", outlet: "AMINABAD", section: "HANDI", dish: "Mutton Biryani Handi (5 kg)", fullPrice: 4600, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND524", outlet: "GOMTINAGAR", section: "CURRY", dish: "Mutton Korma", fullPrice: 390, halfPriceInput: null, kitchen: "DUM", active: "Y" },
  { code: "ND544", outlet: "AMINABAD", section: "DESSERT", dish: "Phirni", fullPrice: 90, halfPriceInput: null, kitchen: "TANDOOR", active: "Y" },
  { code: "ND507", outlet: "AMINABAD", section: "BIRYANI", dish: "Veg Biryani", fullPrice: 220, halfPriceInput: 130, kitchen: "TANDOOR", active: "Y" },
  { code: "ND546", outlet: "GOMTINAGAR", section: "DESSERT", dish: "Phirni", fullPrice: 120, halfPriceInput: null, kitchen: "TAWA", active: "Y" },
  { code: "ND512", outlet: "GOMTINAGAR", section: "KEBAB", dish: "Galouti Kebab (4)", fullPrice: 350, halfPriceInput: null, kitchen: "MAIN", active: "Y" },
  { code: "ND519", outlet: "AMINABAD", section: "KEBAB", dish: "Boti Kebab", fullPrice: 360, halfPriceInput: null, kitchen: "SWEET", active: "Y" },
  { code: "ND531", outlet: "HAZRATGANJ", section: "CURRY", dish: "Chicken Stew", fullPrice: 300, halfPriceInput: 180, kitchen: "DUM", active: "Y" },
  { code: "ND503", outlet: "GOMTINAGAR", section: "BIRYANI", dish: "Mutton Biryani", fullPrice: 410, halfPriceInput: 250, kitchen: "MAIN", active: "Y" },
  { code: "ND530", outlet: "AMINABAD", section: "CURRY", dish: "Chicken Stew", fullPrice: 300, halfPriceInput: 180, kitchen: "MAIN", active: "Y" },
  { code: "ND554", outlet: "GOMTINAGAR", section: "HANDI", dish: "Mutton Biryani Handi (2 kg)", fullPrice: 1900, halfPriceInput: "half avl", kitchen: "DUM", active: "Y" },
  { code: "ND549", outlet: "GOMTINAGAR", section: "DESSERT", dish: "Shahi Tukda", fullPrice: 150, halfPriceInput: null, kitchen: "TANDOOR", active: "Y" },
  { code: "ND556", outlet: "HAZRATGANJ", section: "HANDI", dish: "Chicken Biryani Handi (2 kg)", fullPrice: 1500, halfPriceInput: "half avl", kitchen: "DUM", active: "Y" },
  { code: "ND561", outlet: "AMINABAD", section: "HANDI", dish: "Veg Biryani Handi (2 kg)", fullPrice: 1100, halfPriceInput: null, kitchen: "DUM", active: "Y" },
];

const ALL_DAYS: DayOfWeek[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export function computeHalfPrice(fullPrice: number): number {
  // Per docs/DECISION_LOG.md Section 3: 60% of full-plate price, rounded to nearest Rs 10
  return Math.round((fullPrice * 0.6) / 10) * 10;
}

function getBiryaniMeta(dish: string, section: CategoryCode): {
  isBiryani: boolean;
  biryaniType: "MUTTON" | "CHICKEN" | "VEG" | null;
} {
  const isBiryani = section === "BIRYANI" || section === "HANDI";
  if (!isBiryani) {
    return { isBiryani: false, biryaniType: null };
  }
  const lower = dish.toLowerCase();
  if (lower.includes("mutton")) return { isBiryani: true, biryaniType: "MUTTON" };
  if (lower.includes("chicken")) return { isBiryani: true, biryaniType: "CHICKEN" };
  return { isBiryani: true, biryaniType: "VEG" };
}

function getPlateDeduction(dish: string, section: CategoryCode, portion: "FULL" | "HALF"): number {
  if (section === "HANDI") {
    const base = dish.includes("5 kg") ? 15 : 6;
    return portion === "HALF" ? Number((base * 0.6).toFixed(2)) : base;
  }
  return portion === "HALF" ? 0.6 : 1.0;
}

function getTimeSlotsForRow(row: RawClientMenuRow): {
  activeRule: "Y" | "FRI_ONLY" | "FRI_SUN_MORNING";
  timeSlots: NormalizedTimeSlot[];
} {
  // Per Read me sheet: "Nihari and paya: Friday and Sunday mornings only at Aminabad."
  if (
    row.outlet === "AMINABAD" &&
    (row.dish.toLowerCase() === "nihari" || row.dish.toLowerCase() === "paya")
  ) {
    return {
      activeRule: "FRI_SUN_MORNING",
      timeSlots: [
        {
          code: "FRI_SUN_MORNING",
          label: "Fri & Sun Morning (07:00–11:30)",
          daysOfWeek: ["FRI", "SUN"],
          startTime: "07:00",
          endTime: "11:30",
          priceOverride: null,
          isAvailable: true,
        },
      ],
    };
  }

  // Per MENU sheet row 23 (ND529): ACTIVE = "Fri only"
  if (row.active === "Fri only") {
    return {
      activeRule: "FRI_ONLY",
      timeSlots: [
        {
          code: "FRI_ONLY",
          label: "Friday Only (07:00–23:00)",
          daysOfWeek: ["FRI"],
          startTime: "07:00",
          endTime: "23:00",
          priceOverride: null,
          isAvailable: true,
        },
      ],
    };
  }

  // Dum-batch items (Biryani & Handi) follow the 4 daily batch windows per Design Doc
  if (row.section === "BIRYANI" || row.section === "HANDI") {
    return {
      activeRule: "Y",
      timeSlots: [
        {
          code: "LUNCH_BATCH",
          label: "Lunch Batch (11:00–16:00)",
          daysOfWeek: ALL_DAYS,
          startTime: "11:00",
          endTime: "16:00",
          priceOverride: null,
          isAvailable: true,
        },
        {
          code: "DINNER_BATCH",
          label: "Dinner Batch (18:00–23:00)",
          daysOfWeek: ALL_DAYS,
          startTime: "18:00",
          endTime: "23:00",
          priceOverride: null,
          isAvailable: true,
        },
      ],
    };
  }

  return {
    activeRule: "Y",
    timeSlots: [
      {
        code: "LUNCH",
        label: "Lunch (11:30–16:00)",
        daysOfWeek: ALL_DAYS,
        startTime: "11:30",
        endTime: "16:00",
        priceOverride: null,
        isAvailable: true,
      },
      {
        code: "DINNER",
        label: "Dinner (18:00–23:30)",
        daysOfWeek: ALL_DAYS,
        startTime: "18:00",
        endTime: "23:30",
        priceOverride: null,
        isAvailable: true,
      },
    ],
  };
}

export function getChoiceGroupsForCategory(section: CategoryCode): ChoiceGroupSeed[] {
  switch (section) {
    case "BIRYANI":
    case "HANDI":
      return [
        {
          name: "Spice Level",
          isRequired: true,
          minSelect: 1,
          maxSelect: 1,
          sortOrder: 1,
          options: [
            { name: "Mild (Lucknowi)", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 1 },
            { name: "Medium (Standard)", priceDelta: 0, isDefault: true, isAvailable: true, sortOrder: 2 },
            { name: "Spicy", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 3 },
          ],
        },
        {
          name: "Accompaniment Preference",
          isRequired: false,
          minSelect: 0,
          maxSelect: 2,
          sortOrder: 2,
          options: [
            { name: "With Raita", priceDelta: 0, isDefault: true, isAvailable: true, sortOrder: 1 },
            { name: "With Mirchi Salan", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 2 },
          ],
        },
      ];
    case "CURRY":
    case "KEBAB":
      return [
        {
          name: "Spice Level",
          isRequired: true,
          minSelect: 1,
          maxSelect: 1,
          sortOrder: 1,
          options: [
            { name: "Mild", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 1 },
            { name: "Medium (Standard)", priceDelta: 0, isDefault: true, isAvailable: true, sortOrder: 2 },
            { name: "Spicy", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 3 },
          ],
        },
        {
          name: "Garnish & Serving",
          isRequired: false,
          minSelect: 0,
          maxSelect: 2,
          sortOrder: 2,
          options: [
            { name: "Mint Chutney & Onion Rings", priceDelta: 0, isDefault: true, isAvailable: true, sortOrder: 1 },
            { name: "Less Oil / Ghee", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 2 },
          ],
        },
      ];
    case "BREAD":
      return [
        {
          name: "Finish",
          isRequired: false,
          minSelect: 0,
          maxSelect: 1,
          sortOrder: 1,
          options: [
            { name: "Plain", priceDelta: 0, isDefault: true, isAvailable: true, sortOrder: 1 },
            { name: "With Deshi Ghee Brush", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 2 },
          ],
        },
      ];
    case "DESSERT":
      return [
        {
          name: "Serving Temperature",
          isRequired: false,
          minSelect: 0,
          maxSelect: 1,
          sortOrder: 1,
          options: [
            { name: "Chilled", priceDelta: 0, isDefault: true, isAvailable: true, sortOrder: 1 },
            { name: "Room Temperature", priceDelta: 0, isDefault: false, isAvailable: true, sortOrder: 2 },
          ],
        },
      ];
  }
}

const OUTLET_NAME_MAP = Object.fromEntries(OUTLETS_SEED.map((o) => [o.code, o.name])) as Record<OutletCode, string>;
const STATION_NAME_MAP = Object.fromEntries(STATIONS_SEED.map((s) => [s.code, s.name])) as Record<StationCode, string>;
const CATEGORY_NAME_MAP = Object.fromEntries(CATEGORIES_SEED.map((c) => [c.code, c.name])) as Record<CategoryCode, string>;

export const NORMALIZED_CLIENT_MENU: NormalizedOutletMenuItem[] = RAW_CLIENT_MENU_ROWS.map((row) => {
  const isHalfInferred = row.halfPriceInput === "half avl";
  const halfPrice: number | null =
    row.halfPriceInput === null
      ? null
      : row.halfPriceInput === "half avl"
        ? computeHalfPrice(row.fullPrice)
        : row.halfPriceInput;

  const isHalfAvailable = halfPrice !== null;
  const { isBiryani, biryaniType } = getBiryaniMeta(row.dish, row.section);
  const { activeRule, timeSlots } = getTimeSlotsForRow(row);

  const portions: NormalizedPortion[] = [
    {
      code: "FULL",
      label: row.section === "HANDI" ? "Full Handi" : "Full Plate",
      price: row.fullPrice,
      plateDeduction: getPlateDeduction(row.dish, row.section, "FULL"),
      isDefault: true,
      isAvailable: true,
    },
  ];

  if (halfPrice !== null) {
    portions.push({
      code: "HALF",
      label: row.section === "HANDI" ? "Half Handi" : "Half Plate",
      price: halfPrice,
      plateDeduction: getPlateDeduction(row.dish, row.section, "HALF"),
      isDefault: false,
      isAvailable: true,
    });
  }

  return {
    code: row.code,
    outletCode: row.outlet,
    outletName: OUTLET_NAME_MAP[row.outlet],
    categoryCode: row.section,
    categoryName: CATEGORY_NAME_MAP[row.section],
    dishName: row.dish,
    isBiryani,
    biryaniType,
    kitchenCode: row.kitchen,
    kitchenName: STATION_NAME_MAP[row.kitchen],
    fullPrice: row.fullPrice,
    halfPrice,
    isHalfAvailable,
    isHalfInferred,
    activeRule,
    isActive: true,
    portions,
    timeSlots,
    choiceGroups: getChoiceGroupsForCategory(row.section),
  };
});
