import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { isValidCalendarDate } from '@/validators/date.validator';

export type BottleTransactionType = 'issued' | 'returned' | 'adjustment';

export interface IBottleTransaction extends Document {
  customerId: Types.ObjectId;
  transactionType: BottleTransactionType;
  quantity: number;
  balanceBefore: number;
  balanceAfter: number;
  transactionDate: string;
  reason?: string;
  recordedBy?: Types.ObjectId;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bottleTransactionSchema = new Schema<IBottleTransaction>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    transactionType: {
      type: String,
      enum: ['issued', 'returned', 'adjustment'],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be a positive integer',
      },
    },
    balanceBefore: { type: Number, required: true, min: 0 },
    balanceAfter: { type: Number, required: true, min: 0 },
    transactionDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      validate: { validator: (value: string) => isValidCalendarDate(value) },
    },
    reason: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    idempotencyKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

bottleTransactionSchema.index({ customerId: 1, transactionDate: -1 });

export const BottleTransaction: Model<IBottleTransaction> =
  mongoose.models.BottleTransaction ||
  mongoose.model<IBottleTransaction>('BottleTransaction', bottleTransactionSchema);
