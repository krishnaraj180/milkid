import mongoose from 'mongoose';
import dns from 'node:dns';
import { getBusinessMonth } from '../../src/lib/date';
import { getEnv } from '../../src/lib/env';
import { logEvent } from '../../src/lib/logger';
import { Delivery } from '../../src/models/Delivery';
import { JobRun } from '../../src/models/JobRun';
import { Payment } from '../../src/models/Payment';

dns.setServers(['8.8.8.8', '1.1.1.1']);

async function main() {
  const { MONGODB_URI } = getEnv();
  const billingMonth = process.argv[2] || getBusinessMonth();
  const jobName = 'generate-monthly-summary';

  await mongoose.connect(MONGODB_URI, { dbName: 'milkid_db' });

  try {
    const existing = await JobRun.findOne({ jobName, periodKey: billingMonth }).lean();
    if (existing?.status === 'completed') {
      logEvent('info', 'job.skipped_already_completed', { jobName, billingMonth });
      return;
    }

    const executionId = `${jobName}-${billingMonth}-${Date.now()}`;
    await JobRun.updateOne(
      { jobName, periodKey: billingMonth },
      {
        $set: {
          executionId,
          status: 'running',
          startedAt: new Date(),
        },
        $inc: { retryCount: existing ? 1 : 0 },
      },
      { upsert: true },
    );

    const [deliveries, payments] = await Promise.all([
      Delivery.find({
        deliveryDate: { $regex: `^${billingMonth}-` },
        status: 'delivered',
      })
        .select('quantityMl amountPaise')
        .lean(),
      Payment.find({ billingMonth, status: 'recorded' })
        .select('amountPaise')
        .lean(),
    ]);

    const totalDeliveredMl = deliveries.reduce((s, d) => s + d.quantityMl, 0);
    const totalBilledPaise = deliveries.reduce((s, d) => s + d.amountPaise, 0);
    const totalPaidPaise = payments.reduce((s, p) => s + p.amountPaise, 0);

    await JobRun.updateOne(
      { jobName, periodKey: billingMonth },
      { $set: { status: 'completed', completedAt: new Date() } },
    );

    logEvent('info', 'job.completed', {
      jobName,
      billingMonth,
      totalDeliveredMl,
      totalBilledPaise,
      totalPaidPaise,
    });
  } catch (err) {
    await JobRun.updateOne(
      { jobName, periodKey: billingMonth },
      {
        $set: {
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'Unknown error',
        },
      },
    );
    logEvent('error', 'job.failed', {
      jobName,
      billingMonth,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
