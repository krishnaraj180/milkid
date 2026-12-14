export interface CostSettingsInput {
  feedPaise: number;
  labourPaise: number;
  veterinaryPaise: number;
  packagingPaise: number;
  transportPaise: number;
  otherPaise: number;
  litresSoldPerDayMl: number;
  sellingPricePerLitrePaise: number;
  yieldPerCowPerDayMl: number;
  targetLitresPerDayMl: number;
}

export interface CalculatedCostMetrics {
  monthlyCostPaise: number;
  monthlyMilkQuantityMl: number;
  estimatedMonthlyRevenuePaise: number;
  costPerLitrePaise: number | null;
  estimatedMonthlyProfitPaise: number;
  breakEvenLitresPerDay: number | null;
  requiredCows: number | null;
  projectedMonthlyRevenuePaise: number;
  projectedMonthlyCostPaise: number | null;
  projectedMonthlyProfitPaise: number | null;
  additionalProjectedProfitPaise: number | null;
}

export function calculateCostAndGrowth(settings: CostSettingsInput): CalculatedCostMetrics {
  const monthlyCostPaise =
    Math.max(0, settings.feedPaise) +
    Math.max(0, settings.labourPaise) +
    Math.max(0, settings.veterinaryPaise) +
    Math.max(0, settings.packagingPaise) +
    Math.max(0, settings.transportPaise) +
    Math.max(0, settings.otherPaise);

  const dailyMl = Math.max(0, settings.litresSoldPerDayMl);
  const pricePaise = Math.max(0, settings.sellingPricePerLitrePaise);
  const yieldMl = Math.max(0, settings.yieldPerCowPerDayMl);
  const targetMl = Math.max(0, settings.targetLitresPerDayMl);

  const monthlyMilkQuantityMl = dailyMl * 30;
  const estimatedMonthlyRevenuePaise = Math.round((monthlyMilkQuantityMl * pricePaise) / 1000);

  const costPerLitrePaise =
    monthlyMilkQuantityMl > 0
      ? Math.round((monthlyCostPaise * 1000) / monthlyMilkQuantityMl)
      : null;

  const estimatedMonthlyProfitPaise = estimatedMonthlyRevenuePaise - monthlyCostPaise;

  const breakEvenLitresPerDay =
    pricePaise > 0 ? monthlyCostPaise / pricePaise / 30 : null;

  const requiredCows = yieldMl > 0 ? Math.ceil(targetMl / yieldMl) : null;

  const targetMonthlyMl = targetMl * 30;
  const projectedMonthlyRevenuePaise = Math.round((targetMonthlyMl * pricePaise) / 1000);

  const projectedMonthlyCostPaise =
    costPerLitrePaise !== null
      ? Math.round((targetMonthlyMl * costPerLitrePaise) / 1000)
      : null;

  const projectedMonthlyProfitPaise =
    projectedMonthlyCostPaise !== null
      ? projectedMonthlyRevenuePaise - projectedMonthlyCostPaise
      : null;

  const additionalProjectedProfitPaise =
    projectedMonthlyProfitPaise !== null
      ? projectedMonthlyProfitPaise - estimatedMonthlyProfitPaise
      : null;

  return {
    monthlyCostPaise,
    monthlyMilkQuantityMl,
    estimatedMonthlyRevenuePaise,
    costPerLitrePaise,
    estimatedMonthlyProfitPaise,
    breakEvenLitresPerDay,
    requiredCows,
    projectedMonthlyRevenuePaise,
    projectedMonthlyCostPaise,
    projectedMonthlyProfitPaise,
    additionalProjectedProfitPaise,
  };
}
