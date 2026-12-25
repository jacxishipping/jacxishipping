import { z } from 'zod';

export const quoteSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name'),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z.string().trim().min(7, 'Please enter a valid phone number'),
  vehicleMake: z.string().trim().min(2, 'Vehicle make is required'),
  vehicleModel: z.string().trim().min(1, 'Vehicle model is required'),
  vehicleYear: z.string().trim().regex(/^\d{4}$/, 'Enter a 4-digit year'),
  pickupLocation: z.string().trim().min(2, 'Origin city or state is required'),
  destinationProvince: z.string().trim().min(2, 'Destination province is required'),
  additionalNotes: z.string().optional(),
  website: z.string().optional(),
});

export type QuoteFormData = z.infer<typeof quoteSchema>;

const vehicleStepSchema = quoteSchema.pick({
  vehicleMake: true,
  vehicleModel: true,
  vehicleYear: true,
});

const routeStepSchema = quoteSchema.pick({
  pickupLocation: true,
  destinationProvince: true,
});

const contactStepSchema = quoteSchema.pick({
  fullName: true,
  email: true,
  phone: true,
});

export function validateQuoteStep(
  step: 1 | 2 | 3,
  _schema: typeof quoteSchema,
  data: Record<string, unknown>,
) {
  if (step === 1) return vehicleStepSchema.safeParse(data);
  if (step === 2) return routeStepSchema.safeParse(data);
  return contactStepSchema.safeParse(data);
}
