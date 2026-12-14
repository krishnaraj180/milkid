import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IMessageTemplate extends Document {
  templateKey: string;
  title: string;
  language: 'en' | 'ta';
  content: string;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const messageTemplateSchema = new Schema<IMessageTemplate>(
  {
    templateKey: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    language: { type: String, enum: ['en', 'ta'], required: true, default: 'en' },
    content: { type: String, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const MessageTemplate: Model<IMessageTemplate> =
  mongoose.models.MessageTemplate ||
  mongoose.model<IMessageTemplate>('MessageTemplate', messageTemplateSchema);
