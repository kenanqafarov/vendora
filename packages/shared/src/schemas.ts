import { z } from "zod";
import {
  ADJUSTMENT_REASONS,
  CUSTOMER_TYPES,
  ORDER_CHANNELS,
  PAYMENT_METHODS,
} from "./enums.js";

export const storefrontSectionSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "announcement_bar",
    "hero",
    "featured_products",
    "image_block",
    "text_box",
    "features_grid",
    "banner_cta",
    "testimonials",
    "faq",
    "custom_template",
  ]),
  visible: z.boolean().default(true),
  settings: z.record(z.any()).default({}),
});
export type StorefrontSection = z.infer<typeof storefrontSectionSchema>;

export const storefrontPageSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  path: z.string().min(1).max(120),
  sections: z.array(storefrontSectionSchema).default([]),
});
export type StorefrontPage = z.infer<typeof storefrontPageSchema>;

export const themeConfigSchema = z.object({
  themeId: z.string().max(80).optional(),
  themeName: z.string().max(120).optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0F172A"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563EB"),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  fontFamily: z.enum(["sans", "serif", "mono", "rounded"]).optional(),
  radius: z.enum(["0rem", "0.375rem", "0.5rem", "0.75rem", "1rem"]).default("0.5rem"),
  logoUrl: z.string().url().optional().nullable(),
  heroTitle: z.string().max(120).optional().nullable(),
  heroSubtitle: z.string().max(240).optional().nullable(),
  whatsappPhone: z.string().max(32).optional().nullable(),
  customCss: z.string().max(20000).optional().nullable(),
  sections: z.array(storefrontSectionSchema).optional(),
  pages: z.array(storefrontPageSchema).optional(),
});
export type ThemeConfig = z.infer<typeof themeConfigSchema>;

export const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  storeName: z.string().min(2).max(120),
  storeSlug: z
    .string()
    .min(2)
    .max(63)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens"),
  currency: z.string().length(3).default("AZN"),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const createWarehouseSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(32),
  address: z.string().max(255).optional().nullable(),
  isDefault: z.boolean().default(false),
});
export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;

export const createProductSchema = z.object({
  categoryId: z.string().uuid().optional().nullable(),
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(200),
  description: z.string().max(4000).optional().nullable(),
  isPublished: z.boolean().default(true),
  variants: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        sku: z.string().min(1).max(80),
        barcode: z.string().max(80).optional().nullable(),
        unit: z.string().min(1).max(24).default("pcs"),
        packSize: z.number().int().positive().default(1),
        costPrice: z.number().nonnegative().default(0),
        price: z.number().nonnegative(),
        wholesalePrice: z.number().nonnegative().optional().nullable(),
        reorderPoint: z.number().int().nonnegative().default(5),
        trackExpiry: z.boolean().default(false),
        imageUrl: z.string().url().optional().nullable(),
      })
    )
    .min(1),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const stockAdjustmentSchema = z.object({
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantityDelta: z.number().int().refine((v) => v !== 0, "Delta cannot be zero"),
  reason: z.enum(ADJUSTMENT_REASONS),
  unitCost: z.number().nonnegative().optional(),
  batchCode: z.string().max(80).optional().nullable(),
  expiryDate: z.string().date().optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

export const createCustomerSchema = z.object({
  type: z.enum(CUSTOMER_TYPES).default("b2c"),
  fullName: z.string().min(2).max(160),
  companyName: z.string().max(160).optional().nullable(),
  taxId: z.string().max(40).optional().nullable(),
  phone: z.string().min(5).max(32),
  email: z.string().email().optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const createOrderSchema = z.object({
  warehouseId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional().nullable(),
  customerSnapshot: z
    .object({
      fullName: z.string().min(2).max(160),
      phone: z.string().min(5).max(32),
      address: z.string().max(300).optional().nullable(),
    })
    .optional(),
  channel: z.enum(ORDER_CHANNELS).default("storefront"),
  paymentMethod: z.enum(PAYMENT_METHODS).default("cash"),
  note: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().positive(),
        unitPrice: z.number().nonnegative().optional(),
      })
    )
    .min(1),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
