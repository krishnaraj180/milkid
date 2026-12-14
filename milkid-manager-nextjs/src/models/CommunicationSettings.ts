import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface ICommunicationSettings extends Document {
  singletonKey: 'default';
  ownerName: string;
  email: string;
  whatsappNumber: string;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const communicationSettingsSchema = new Schema<ICommunicationSettings>(
  {
    singletonKey: {
      type: String,
      enum: ['default'],
      default: 'default',
      unique: true,
      required: true,
    },
    ownerName: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    whatsappNumber: { type: String, trim: true, default: '' },
    emailEnabled: { type: Boolean, default: false },
    whatsappEnabled: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const CommunicationSettings: Model<ICommunicationSettings> =
  mongoose.models.CommunicationSettings ||
  mongoose.model<ICommunicationSettings>('CommunicationSettings', communicationSettingsSchema);
