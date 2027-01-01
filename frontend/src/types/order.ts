export type OrderType = "DINE_IN" | "TAKEAWAY";
export type OrderStatus = "PLACED" | "PREPARING" | "READY" | "SERVED" | "VOIDED";

export interface OrderItemChoiceDTO {
  id: string;
  orderItemId: string;
  choiceGroupName: string;
  optionName: string;
  priceDelta: number;
}

export interface OrderItemDTO {
  id: string;
  orderId: string;
  itemCode: string;
  itemName: string;
  stationName: string;
  portionCode: string;
  portionLabel: string;
  quantity: number;
  unitPrice: number;
  choiceDelta: number;
  lineTotal: number;
  plateDeduction: number;
  choices: OrderItemChoiceDTO[];
}

export interface OrderStatusHistoryDTO {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedAt: string;
}

export interface OrderDTO {
  id: string;
  companyId: string;
  outletId: string;
  createdByStaffId: string | null;
  tableId: string | null;
  tableQrTokenId: string | null;
  source: "COUNTER" | "CAPTAIN" | "TABLE_QR";
  orderType: OrderType;
  status: OrderStatus;
  subtotal: number;
  total: number;
  notes: string | null;
  kitchenStartedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
  statusHistory: OrderStatusHistoryDTO[];
}
