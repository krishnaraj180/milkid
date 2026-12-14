import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface ICostSettings extends Document {
  singletonKey: 'default';
  feedPaise: number;
  labourPaise: number;
  veterinaryPaise: number;
  packagingPaise: number;
  transportPaise: number;
  otherPaise: number;
  litresSoldPerDayMl: number;
  sellingPricePerLitrePaise: number;
  yieldPerCowPerDayMl: number;
  targetLitresPerDayMl: number;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const costSettingsSchema = new Schema<ICostSettings>(
  {
    singletonKey: {
      type: String,
      enum: ['default'],
      default: 'default',
      unique: true,
      required: true,
    },
    feedPaise: { type: Number, required: true, min: 0, default: 600000 },
    labourPaise: { type: Number, required: true, min: 0, default: 0 },
    veterinaryPaise: { type: Number, required: true, min: 0, default: 50000 },
    packagingPaise: { type: Number, required: true, min: 0, default: 150000 },
    transportPaise: { type: Number, required: true, min: 0, default: 150000 },
    otherPaise: { type: Number, required: true, min: 0, default: 50000 },
    litresSoldPerDayMl: { type: Number, required: true, min: 0, default: 9000 },
    sellingPricePerLitrePaise: { type: Number, required: true, min: 0, default: 9000 },
    yieldPerCowPerDayMl: { type: Number, required: true, min: 0, default: 8000 },
    targetLitresPerDayMl: { type: Number, required: true, min: 0, default: 30000 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const CostSettings: Model<ICostSettings> =
  mongoose.models.CostSettings ||
  mongoose.model<ICostSettings>('CostSettings', costSettingsSchema);
