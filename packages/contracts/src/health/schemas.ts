import { z } from 'zod';

export const healthResponseSchema = z
  .object({
    status: z.literal('ok'),
  })
  .meta({ id: 'HealthResponse' });

export const readinessResponseSchema = z
  .object({
    status: z.enum(['ok', 'unavailable']),
    checks: z.object({
      database: z.enum(['ok', 'unavailable']),
    }),
  })
  .meta({ id: 'ReadinessResponse' });

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;
