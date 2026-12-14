import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type JobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface IJobRun extends Document {
  jobName: string;
  periodKey: string;
  executionId: string;
  status: JobStatus;
  retryCount: number;
  startedAt: Date;
  completedAt?: Date;
  errorMessage?: string;
}

const jobRunSchema = new Schema<IJobRun>(
  {
    jobName: { type: String, required: true },
    periodKey: { type: String, required: true },
    executionId: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed'],
      required: true,
    },
    retryCount: { type: Number, default: 0 },
    startedAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date },
    errorMessage: { type: String },
  },
  { timestamps: true },
);

jobRunSchema.index({ jobName: 1, periodKey: 1 }, { unique: true });

export const JobRun: Model<IJobRun> =
  mongoose.models.JobRun || mongoose.model<IJobRun>('JobRun', jobRunSchema);
