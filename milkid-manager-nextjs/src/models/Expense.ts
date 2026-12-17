import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { isValidCalendarDate } from '@/validators/date.validator';

export type ExpenseEntrySource = 'manual' | 'voice' | 'receipt_scan';

export interface IExpense extends Document {
  vendorName: string;
  receiptNumber?: string;
  receiptDate: string;
  category: string;
  amountPaise: number;
  entrySource: ExpenseEntrySource;
  receiptHash?: string;
  notes?: string;
  recordedBy: Types.ObjectId;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    vendorName: { type: String, required: true, trim: true },
    receiptNumber: { type: String, trim: true },
    receiptDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      validate: { validator: (value: string) => isValidCalendarDate(value) },
    },
    category: { type: String, required: true, trim: true },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer',
      },
    },
    entrySource: {
      type: String,
      enum: ['manual', 'voice', 'receipt_scan'],
      default: 'manual',
      required: true,
    },
    receiptHash: { type: String, index: true },
    notes: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

expenseSchema.index({ receiptDate: -1 });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>('Expense', expenseSchema);
