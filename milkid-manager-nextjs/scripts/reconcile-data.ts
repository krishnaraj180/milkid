import fs from 'node:fs';
import mongoose from 'mongoose';
import dns from 'node:dns';
import { getEnv } from '../src/lib/env';
import { reconcileLegacyData, validateLegacyPayload } from '../src/services/migration.service';

dns.setServers(['8.8.8.8', '1.1.1.1']);

const filePath = process.argv[2];
if (!filePath) {
  console.error('Usage: npm run reconcile-data -- <path-to-legacy-backup.json>');
  process.exit(1);
}

async function main() {
  const raw = fs.readFileSync(filePath, 'utf8');
  const { report, payload } = validateLegacyPayload(raw);
  if (!report.valid || !payload) {
    console.error('Validation failed:', report.errors);
    process.exit(1);
  }

  const { MONGODB_URI } = getEnv();
  await mongoose.connect(MONGODB_URI, { dbName: 'milkid_db' });
  try {
    const result = await reconcileLegacyData(payload);
    console.log('RECONCILIATION REPORT:', JSON.stringify(result, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(err => {
  console.error('Reconciliation error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
