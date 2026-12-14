import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ICustomer extends Document {
  customerCode: string;
  legacyId?: number;
  name: string;
  phone?: string;
  area?: string;
  dailyQuantityMl: number;
  pricePerLitrePaise: number;
  bottleBalance: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    customerCode: { type: String, required: true, unique: true, trim: true },
    legacyId: { type: Number, sparse: true },
    name: { type: String, required: true, trim: true },
    phone: {
      type: String,
      trim: true,
      validate: {
        validator: (v: string | undefined) => !v || /^[6-9][0-9]{9}$/.test(v),
        message: 'Phone must be a valid 10-digit Indian mobile number',
      },
    },
    area: { type: String, trim: true, default: '' },
    dailyQuantityMl: { type: Number, required: true, min: 1 },
    pricePerLitrePaise: { type: Number, required: true, min: 0 },
    bottleBalance: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'bottleBalance must be an integer',
      },
    },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

customerSchema.index({ name: 'text', area: 1 });
customerSchema.index({ isActive: 1, area: 1 });

export const Customer: Model<ICustomer> =
  mongoose.models.Customer || mongoose.model<ICustomer>('Customer', customerSchema);
