import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { isValidCalendarDate } from '@/validators/date.validator';

export type DeliveryStatus = 'pending' | 'delivered' | 'skipped';

export interface IDelivery extends Document {
  customerId: Types.ObjectId;
  deliveryDate: string;
  quantityMl: number;
  unitPricePaise: number;
  amountPaise: number;
  status: DeliveryStatus;
  deliveredAt?: Date;
  recordedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const deliverySchema = new Schema<IDelivery>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    deliveryDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      validate: { validator: (value: string) => isValidCalendarDate(value) },
    },
    quantityMl: { type: Number, required: true, min: 1 },
    unitPricePaise: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'delivered', 'skipped'],
      default: 'pending',
      required: true,
    },
    deliveredAt: { type: Date },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

deliverySchema.index({ customerId: 1, deliveryDate: 1 }, { unique: true });
deliverySchema.index({ deliveryDate: 1, status: 1 });

export const Delivery: Model<IDelivery> =
  mongoose.models.Delivery || mongoose.model<IDelivery>('Delivery', deliverySchema);
