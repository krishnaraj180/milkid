import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type ReportType =
  | 'daily_deliveries'
  | 'monthly_billing'
  | 'customers'
  | 'costs';

export type DeliveryChannelStatus =
  | 'disabled'
  | 'pending'
  | 'accepted'
  | 'delivered'
  | 'failed';

export interface IReport extends Document {
  reportId: string;
  reportType: ReportType;
  reportingPeriod: string;
  fileName: string;
  fileChecksum: string;
  fileSize: number;
  pdfBase64: string;
  generatedBy: Types.ObjectId;
  generatedAt: Date;
  emailDeliveryStatus: DeliveryChannelStatus;
  whatsappDeliveryStatus: DeliveryChannelStatus;
  emailMessageId?: string;
  whatsappMessageId?: string;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    reportId: { type: String, required: true, unique: true },
    reportType: {
      type: String,
      enum: ['daily_deliveries', 'monthly_billing', 'customers', 'costs'],
      required: true,
    },
    reportingPeriod: { type: String, required: true },
    fileName: { type: String, required: true },
    fileChecksum: { type: String, required: true },
    fileSize: { type: Number, required: true },
    pdfBase64: { type: String, required: true, select: false },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    generatedAt: { type: Date, required: true, default: Date.now },
    emailDeliveryStatus: {
      type: String,
      enum: ['disabled', 'pending', 'accepted', 'delivered', 'failed'],
      default: 'disabled',
    },
    whatsappDeliveryStatus: {
      type: String,
      enum: ['disabled', 'pending', 'accepted', 'delivered', 'failed'],
      default: 'disabled',
    },
    emailMessageId: { type: String },
    whatsappMessageId: { type: String },
    idempotencyKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

reportSchema.index({ createdAt: -1 });

export const Report: Model<IReport> =
  mongoose.models.Report || mongoose.model<IReport>('Report', reportSchema);
