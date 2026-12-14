import fs from 'node:fs';
import { validateLegacyPayload } from '../src/services/migration.service';

const filePath = process.argv[2];
if (!filePath) {
  console.error('Usage: npm run validate-legacy -- <path-to-legacy-backup.json>');
  process.exit(1);
}

const raw = fs.readFileSync(filePath, 'utf8');
const { report } = validateLegacyPayload(raw);
console.log(JSON.stringify(report, null, 2));
if (!report.valid) process.exit(1);
