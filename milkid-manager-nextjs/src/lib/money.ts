export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) return 0;
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return paise / 100;
}

export function litresToMl(litres: number): number {
  if (!Number.isFinite(litres) || litres < 0) return 0;
  return Math.round(litres * 1000);
}

export function mlToLitres(ml: number): number {
  if (!Number.isFinite(ml)) return 0;
  return ml / 1000;
}

/**
 * Computes delivery amount in integer paise from quantityMl and unitPricePaise (per litre).
 * Uses half-up integer rounding.
 */
export function calculateDeliveryAmountPaise(
  quantityMl: number,
  unitPricePaise: number,
): number {
  if (quantityMl <= 0 || unitPricePaise <= 0) return 0;
  return Math.round((quantityMl * unitPricePaise) / 1000);
}
