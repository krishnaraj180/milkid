import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type MigrationStatus = 'dry_run' | 'in_progress' | 'completed' | 'failed';

export interface IMigrationRun extends Document {
  runId: string;
  checksum: string;
  schemaVersion: string;
  status: MigrationStatus;
  counts: {
    customersImported: number;
    deliveriesImported: number;
    paymentsImported: number;
    bottleOpeningsImported: number;
    skipped: number;
    errors: number;
  };
  startedAt: Date;
  completedAt?: Date;
  notes?: string;
}

const migrationRunSchema = new Schema<IMigrationRun>(
  {
    runId: { type: String, required: true, unique: true },
    checksum: { type: String, required: true, index: true },
    schemaVersion: { type: String, required: true, default: '1.0' },
    status: {
      type: String,
      enum: ['dry_run', 'in_progress', 'completed', 'failed'],
      required: true,
    },
    counts: {
      customersImported: { type: Number, default: 0 },
      deliveriesImported: { type: Number, default: 0 },
      paymentsImported: { type: Number, default: 0 },
      bottleOpeningsImported: { type: Number, default: 0 },
      skipped: { type: Number, default: 0 },
      errors: { type: Number, default: 0 },
    },
    startedAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date },
    notes: { type: String },
  },
  { timestamps: true },
);

export const MigrationRun: Model<IMigrationRun> =
  mongoose.models.MigrationRun ||
  mongoose.model<IMigrationRun>('MigrationRun', migrationRunSchema);
