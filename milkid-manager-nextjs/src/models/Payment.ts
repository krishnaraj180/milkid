import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { isValidCalendarDate, isValidCalendarMonth } from '@/validators/date.validator';

export type PaymentMethod = 'cash' | 'UPI' | 'bank_transfer' | 'other';
export type PaymentStatus = 'recorded' | 'reversed';

export interface IPayment extends Document {
  customerId: Types.ObjectId;
  amountPaise: number;
  billingMonth: string;
  paymentDate: string;
  paymentMethod?: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  recordedBy?: Types.ObjectId;
  idempotencyKey?: string;
  status: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be a positive integer',
      },
    },
    billingMonth: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
      validate: { validator: (value: string) => isValidCalendarMonth(value) },
    },
    paymentDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      validate: { validator: (value: string) => isValidCalendarDate(value) },
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'UPI', 'bank_transfer', 'other'],
      default: 'cash',
    },
    referenceNumber: { type: String, trim: true },
    notes: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    idempotencyKey: { type: String, unique: true, sparse: true },
    status: {
      type: String,
      enum: ['recorded', 'reversed'],
      default: 'recorded',
      required: true,
    },
  },
  { timestamps: true },
);

paymentSchema.index({ customerId: 1, billingMonth: 1 });

export const Payment: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>('Payment', paymentSchema);
