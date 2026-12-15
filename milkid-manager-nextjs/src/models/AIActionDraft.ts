import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type DraftStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired';

export interface IAIActionDraft extends Document {
  draftId: string;
  ownerId: Types.ObjectId;
  intent: string;
  payload: Record<string, unknown>;
  status: DraftStatus;
  idempotencyKey: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const aiActionDraftSchema = new Schema<IAIActionDraft>(
  {
    draftId: { type: String, required: true, unique: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    intent: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'expired'],
      default: 'pending',
      required: true,
    },
    idempotencyKey: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

aiActionDraftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AIActionDraft: Model<IAIActionDraft> =
  mongoose.models.AIActionDraft ||
  mongoose.model<IAIActionDraft>('AIActionDraft', aiActionDraftSchema);
