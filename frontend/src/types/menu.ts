export type OutletCode = "AMINABAD" | "HAZRATGANJ" | "GOMTINAGAR";
export type StationCode = "DUM" | "MAIN" | "SWEET" | "TANDOOR" | "TAWA";
export type CategoryCode = "BIRYANI" | "HANDI" | "KEBAB" | "CURRY" | "BREAD" | "DESSERT";

export interface StationInfo {
  code: StationCode;
  name: string;
  screenCode: string;
}

export interface OutletInfo {
  code: OutletCode;
  name: string;
  stations: StationInfo[];
}

export interface CategoryInfo {
  code: CategoryCode;
  name: string;
  sortOrder: number;
}

export interface MenuPortion {
  code: "FULL" | "HALF";
  label: string;
  price: number;
  plateDeduction: number;
  isDefault: boolean;
  isAvailable: boolean;
}

export interface MenuTimeSlot {
  code: string;
  label: string;
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
  priceOverride: number | null;
  isAvailable: boolean;
}

export interface MenuChoiceOption {
  name: string;
  priceDelta: number;
  isDefault: boolean;
  isAvailable: boolean;
  sortOrder: number;
}

export interface MenuChoiceGroup {
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  options: MenuChoiceOption[];
}

export interface MenuItemDTO {
  code: string;
  outletCode: OutletCode;
  outletName: string;
  categoryCode: CategoryCode;
  categoryName: string;
  dishName: string;
  isBiryani: boolean;
  biryaniType: string | null;
  kitchenCode: StationCode;
  kitchenName: string;
  fullPrice: number;
  halfPrice: number | null;
  isHalfAvailable: boolean;
  isHalfInferred: boolean;
  activeRule: string;
  isActive: boolean;
  isAvailableForSlot: boolean;
  matchedSlotCode: string | null;
  matchedSlotLabel: string | null;
  effectiveFullPrice: number;
  effectiveHalfPrice: number | null;
  portions: MenuPortion[];
  timeSlots: MenuTimeSlot[];
  choiceGroups: MenuChoiceGroup[];
}

export interface OrderPreviewLine {
  code: string;
  dishName: string;
  portionCode: "FULL" | "HALF";
  portionLabel: string;
  quantity: number;
  unitPrice: number;
  choiceDelta: number;
  lineTotal: number;
  plateDeduction: number;
  kitchenCode: StationCode;
  kitchenName: string;
  matchedSlotLabel: string | null;
  selectedChoices: Array<{ groupName: string; optionNames: string[] }>;
}

export interface OrderPreviewResponse {
  outletCode: string;
  outletName: string;
  lines: OrderPreviewLine[];
  subtotal: number;
  totalPlateDeduction: number;
}
