import { z } from 'zod';

export const updateCostSettingsSchema = z
  .object({
    feedPaise: z.number().int().min(0),
    labourPaise: z.number().int().min(0),
    veterinaryPaise: z.number().int().min(0),
    packagingPaise: z.number().int().min(0),
    transportPaise: z.number().int().min(0),
    otherPaise: z.number().int().min(0),
    litresSoldPerDayMl: z.number().int().min(0),
    sellingPricePerLitrePaise: z.number().int().min(0),
    yieldPerCowPerDayMl: z.number().int().min(0),
    targetLitresPerDayMl: z.number().int().min(0),
  })
  .strict();
