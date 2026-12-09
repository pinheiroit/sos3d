import { z } from "zod";

export const nfeSalePriceSchema = z.number().finite().min(0).max(10_000_000);

/** Gross margin on selling price; excludes taxes, freight and selling fees. */
export function nfeMargin(unitCost: number, salePrice: number) {
  if (!Number.isFinite(unitCost) || !Number.isFinite(salePrice) || unitCost < 0 || salePrice < 0) return null;
  const profit = salePrice - unitCost;
  return { profit, percent: salePrice > 0 ? profit / salePrice * 100 : null };
}