import mongoose, { Schema, type Model } from 'mongoose';

export interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter: Model<ICounter> =
  mongoose.models.Counter || mongoose.model<ICounter>('Counter', counterSchema);

export async function nextCustomerCode(): Promise<string> {
  const doc = await Counter.findByIdAndUpdate(
    'customerCode',
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  ).lean();
  const num = doc?.seq ?? 1;
  return `MLK-${String(num).padStart(5, '0')}`;
}
