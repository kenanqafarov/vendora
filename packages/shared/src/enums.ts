export const TENANT_ROLES = [
  "owner",
  "admin",
  "warehouse_manager",
  "sales_operator",
  "viewer",
] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

export const INVENTORY_MOVEMENT_TYPES = [
  "PURCHASE_RECEIPT",
  "SALE_RESERVE",
  "SALE_RELEASE",
  "SALE_DISPATCH",
  "RETURN_RESTOCK",
  "TRANSFER_OUT",
  "TRANSFER_IN",
  "ADJUSTMENT",
  "STOCKTAKE",
] as const;
export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number];

export const ADJUSTMENT_REASONS = [
  "damaged",
  "expired",
  "lost",
  "count_correction",
  "opening_balance",
  "other",
] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

export const PURCHASE_ORDER_STATUSES = [
  "draft",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const TRANSFER_STATUSES = [
  "draft",
  "in_transit",
  "received",
  "cancelled",
] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

export const ORDER_CHANNELS = [
  "storefront",
  "instagram",
  "whatsapp",
  "phone",
  "pos",
  "b2b",
] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "partial",
  "paid",
  "refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = [
  "cash",
  "card_on_delivery",
  "bank_transfer",
  "credit",
  "online",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CUSTOMER_TYPES = ["b2c", "b2b"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];
