import { z } from 'zod';
import { computeCustomerMonthlyBilling } from '@/lib/calculations/billing';
import { calculateCostAndGrowth } from '@/lib/calculations/costs';
import { getBusinessDate, getBusinessMonth } from '@/lib/date';
import { mlToLitres, paiseToRupees } from '@/lib/money';
import { computeDailyDeliverySummary } from '@/lib/summary';
import { CostSettings } from '@/models/CostSettings';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';
import { Report } from '@/models/Report';

export interface AIToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  schema: z.ZodTypeAny;
  execute: (args: unknown) => Promise<unknown>;
}

const dateArgSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const monthArgSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

const searchArgSchema = z.object({
  searchTerm: z.string().trim().max(80).optional().default(''),
});

export const AI_TOOL_REGISTRY: Record<string, AIToolDefinition> = {
  getCustomerSummary: {
    name: 'getCustomerSummary',
    description: 'Get active/inactive customer counts and optionally search customers by name or area.',
    parameters: {
      type: 'object',
      properties: { searchTerm: { type: 'string', description: 'Optional name or area filter' } },
    },
    schema: searchArgSchema,
    async execute(raw) {
      const { searchTerm } = searchArgSchema.parse(raw ?? {});
      const [activeCount, inactiveCount, matches] = await Promise.all([
        Customer.countDocuments({ isActive: true }),
        Customer.countDocuments({ isActive: false }),
        searchTerm
          ? Customer.find({
              $or: [
                { name: new RegExp(searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
                { area: new RegExp(searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
              ],
            })
              .select('customerCode name area dailyQuantityMl pricePerLitrePaise bottleBalance isActive')
              .limit(10)
              .lean()
          : Promise.resolve([]),
      ]);
      return {
        activeCount,
        inactiveCount,
        matches: matches.map(m => ({
          code: m.customerCode,
          name: m.name,
          area: m.area || 'Unassigned',
          dailyLitres: mlToLitres(m.dailyQuantityMl),
          priceRupees: paiseToRupees(m.pricePerLitrePaise),
          bottles: m.bottleBalance,
          isActive: m.isActive,
        })),
      };
    },
  },

  getDailyDeliverySummary: {
    name: 'getDailyDeliverySummary',
    description: 'Get scheduled, delivered, and pending milk deliveries for a YYYY-MM-DD business date.',
    parameters: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD (defaults to today)' } },
    },
    schema: dateArgSchema,
    async execute(raw) {
      const { date } = dateArgSchema.parse(raw ?? {});
      const targetDate = date || getBusinessDate();
      const [customers, deliveries] = await Promise.all([
        Customer.find({ isActive: true }).select('area dailyQuantityMl bottleBalance').lean(),
        Delivery.find({ deliveryDate: targetDate }).select('customerId status quantityMl amountPaise').lean(),
      ]);
      const summary = computeDailyDeliverySummary(
        targetDate,
        customers.map(c => ({
          _id: String(c._id),
          area: c.area,
          dailyQuantityMl: c.dailyQuantityMl,
          bottleBalance: c.bottleBalance,
        })),
        deliveries.map(d => ({
          customerId: String(d.customerId),
          status: d.status,
          quantityMl: d.quantityMl,
        })),
      );
      const revenueRupees = paiseToRupees(
        deliveries.reduce((s, d) => s + (d.status === 'delivered' ? d.amountPaise : 0), 0),
      );
      return { ...summary, revenueRupees };
    },
  },

  getMonthlyBillingSummary: {
    name: 'getMonthlyBillingSummary',
    description: 'Get total billed, collected, outstanding, and credit amounts for a YYYY-MM month.',
    parameters: {
      type: 'object',
      properties: { month: { type: 'string', description: 'YYYY-MM (defaults to current month)' } },
    },
    schema: monthArgSchema,
    async execute(raw) {
      const { month } = monthArgSchema.parse(raw ?? {});
      const billingMonth = month || getBusinessMonth();
      const [deliveries, payments] = await Promise.all([
        Delivery.find({ deliveryDate: { $regex: `^${billingMonth}-` }, status: 'delivered' })
          .select('quantityMl amountPaise status')
          .lean(),
        Payment.find({ billingMonth, status: 'recorded' }).select('amountPaise status').lean(),
      ]);
      const billing = computeCustomerMonthlyBilling(deliveries, payments);
      return {
        billingMonth,
        deliveredLitres: mlToLitres(billing.totalDeliveredMl),
        totalBilledRupees: paiseToRupees(billing.totalBilledPaise),
        totalCollectedRupees: paiseToRupees(billing.totalPaidPaise),
        outstandingRupees: paiseToRupees(billing.outstandingPaise),
        creditRupees: paiseToRupees(billing.creditPaise),
      };
    },
  },

  getBottleSummary: {
    name: 'getBottleSummary',
    description: 'Get total glass bottles currently held by customers.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
    async execute() {
      const customers = await Customer.find({ bottleBalance: { $gt: 0 } })
        .select('customerCode name bottleBalance')
        .sort({ bottleBalance: -1 })
        .limit(15)
        .lean();
      const totalBottles = customers.reduce((s, c) => s + c.bottleBalance, 0);
      return {
        totalBottlesHeld: totalBottles,
        topHolders: customers.map(c => ({
          code: c.customerCode,
          name: c.name,
          bottles: c.bottleBalance,
        })),
      };
    },
  },

  getOperatingCostSummary: {
    name: 'getOperatingCostSummary',
    description: 'Get estimated monthly operating costs, cost per litre, and profit projections.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
    async execute() {
      const settings = await CostSettings.findOne({ singletonKey: 'default' }).lean();
      if (!settings) return { available: false };
      const calc = calculateCostAndGrowth(settings);
      return {
        available: true,
        estimatedMonthlyCostRupees: paiseToRupees(calc.monthlyCostPaise),
        estimatedMonthlyRevenueRupees: paiseToRupees(calc.estimatedMonthlyRevenuePaise),
        estimatedMonthlyProfitRupees: paiseToRupees(calc.estimatedMonthlyProfitPaise),
        costPerLitreRupees: calc.costPerLitrePaise !== null ? paiseToRupees(calc.costPerLitrePaise) : null,
        requiredCows: calc.requiredCows,
      };
    },
  },

  getReportHistory: {
    name: 'getReportHistory',
    description: 'Get the latest generated PDF reports and their email/WhatsApp delivery status.',
    parameters: { type: 'object', properties: {} },
    schema: z.object({}),
    async execute() {
      const reports = await Report.find({}).sort({ createdAt: -1 }).limit(5).lean();
      return {
        reports: reports.map(r => ({
          reportId: r.reportId,
          reportType: r.reportType,
          reportingPeriod: r.reportingPeriod,
          emailStatus: r.emailDeliveryStatus,
          whatsappStatus: r.whatsappDeliveryStatus,
          generatedAt: r.generatedAt,
        })),
      };
    },
  },
};

export async function executeAllowedTool(name: string, args: unknown): Promise<unknown> {
  const tool = AI_TOOL_REGISTRY[name];
  if (!tool) {
    throw new Error(`Unknown or disallowed tool: ${name}`);
  }
  return tool.execute(args);
}
