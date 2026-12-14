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
    feedPaise: { type: Number, required: true, min: 0, default: 0 },
    labourPaise: { type: Number, required: true, min: 0, default: 0 },
    veterinaryPaise: { type: Number, required: true, min: 0, default: 0 },
    packagingPaise: { type: Number, required: true, min: 0, default: 0 },
    transportPaise: { type: Number, required: true, min: 0, default: 0 },
    otherPaise: { type: Number, required: true, min: 0, default: 0 },
    litresSoldPerDayMl: { type: Number, required: true, min: 0, default: 0 },
    sellingPricePerLitrePaise: { type: Number, required: true, min: 0, default: 0 },
    yieldPerCowPerDayMl: { type: Number, required: true, min: 0, default: 0 },
    targetLitresPerDayMl: { type: Number, required: true, min: 0, default: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const CostSettings: Model<ICostSettings> =
  mongoose.models.CostSettings ||
  mongoose.model<ICostSettings>('CostSettings', costSettingsSchema);
