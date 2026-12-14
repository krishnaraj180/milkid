export interface DeliverySummaryCustomer {
  _id: string;
  area?: string;
  dailyQuantityMl: number;
  bottleBalance: number;
}

export interface DeliverySummaryRecord {
  customerId: string;
  status: 'pending' | 'delivered' | 'skipped';
  quantityMl: number;
}

export interface DailyDeliverySummary {
  date: string;
  totalScheduledLitres: number;
  totalDeliveredLitres: number;
  remainingLitres: number;
  totalCustomers: number;
  deliveredCount: number;
  pendingCount: number;
  completionPercentage: number;
  totalBottlesHeld: number;
  areas: Array<{
    area: string;
    customerCount: number;
    scheduledLitres: number;
  }>;
}

export function computeDailyDeliverySummary(
  date: string,
  customers: DeliverySummaryCustomer[],
  deliveries: DeliverySummaryRecord[],
): DailyDeliverySummary {
  const deliveryMap = new Map<string, DeliverySummaryRecord>();
  for (const d of deliveries) {
    deliveryMap.set(String(d.customerId), d);
  }

  let totalScheduledMl = 0;
  let totalDeliveredMl = 0;
  let deliveredCount = 0;
  let totalBottlesHeld = 0;
  const areaMap = new Map<string, { count: number; ml: number }>();

  for (const c of customers) {
    totalScheduledMl += c.dailyQuantityMl;
    totalBottlesHeld += c.bottleBalance || 0;

    const areaName = c.area?.trim() || 'Unassigned Area';
    const currentArea = areaMap.get(areaName) ?? { count: 0, ml: 0 };
    currentArea.count += 1;
    currentArea.ml += c.dailyQuantityMl;
    areaMap.set(areaName, currentArea);

    const rec = deliveryMap.get(String(c._id));
    if (rec?.status === 'delivered') {
      deliveredCount += 1;
      totalDeliveredMl += rec.quantityMl;
    }
  }

  const totalCustomers = customers.length;
  const pendingCount = Math.max(0, totalCustomers - deliveredCount);
  const completionPercentage =
    totalCustomers > 0 ? Math.round((deliveredCount / totalCustomers) * 100) : 0;

  const areas = Array.from(areaMap.entries())
    .map(([area, info]) => ({
      area,
      customerCount: info.count,
      scheduledLitres: info.ml / 1000,
    }))
    .sort((a, b) => a.area.localeCompare(b.area));

  return {
    date,
    totalScheduledLitres: totalScheduledMl / 1000,
    totalDeliveredLitres: totalDeliveredMl / 1000,
    remainingLitres: Math.max(0, (totalScheduledMl - totalDeliveredMl) / 1000),
    totalCustomers,
    deliveredCount,
    pendingCount,
    completionPercentage,
    totalBottlesHeld,
    areas,
  };
}
