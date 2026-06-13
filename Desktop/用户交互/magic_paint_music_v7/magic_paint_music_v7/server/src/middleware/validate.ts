import { z } from 'zod';

const timedPointSchema = z.object({
  x: z.number(),
  y: z.number(),
  t: z.number(),
  pressure: z.number().optional(),
});

export const strokeStartSchema = z.object({
  strokeId: z.string().min(1),
  userId: z.string().min(1),
  brushId: z.enum(['blue', 'orange', 'green', 'red', 'purple', 'cyan', 'yellow']),
  strokeWidth: z.number().min(1).max(20),
  point: timedPointSchema,
  timestamp: z.number(),
});

export const strokeMoveSchema = z.object({
  strokeId: z.string().min(1),
  userId: z.string().min(1),
  points: z.array(timedPointSchema).min(1).max(50),
  timestamp: z.number(),
});

export const strokePayloadSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  brushId: z.enum(['blue', 'orange', 'green', 'red', 'purple', 'cyan', 'yellow']),
  shape: z.enum(['circle', 'line', 'dot', 'free']),
  localPoints: z.array(timedPointSchema).max(2000),
  worldX: z.number(),
  worldY: z.number(),
  rotation: z.number(),
  stretchFactor: z.number().min(0.1).max(10),
  pathLength: z.number(),
  avgSpeed: z.number(),
  strokeWidth: z.number(),
  zIndex: z.number(),
  createdAt: z.number(),
  notes: z.array(z.string()),
  pathDirectionSemitones: z.number(),
});

export const strokeEndSchema = z.object({
  stroke: strokePayloadSchema,
  timestamp: z.number(),
});

export const transformSchema = z.object({
  strokeId: z.string().min(1),
  worldX: z.number(),
  worldY: z.number(),
  rotation: z.number(),
  stretchFactor: z.number().min(0.1).max(10),
  shape: z.enum(['circle', 'line', 'dot', 'free']),
  timestamp: z.number(),
});

export const roomJoinSchema = z.object({
  roomId: z.string().min(6).max(6),
  userName: z.string().max(32).optional(),
  password: z.string().max(16).optional(),
  role: z.enum(['painter', 'spectator']).optional(),
});

export function parseOrNull<T>(schema: z.ZodType<T>, data: unknown): T | null {
  const result = schema.safeParse(data);
  return result.success ? result.data : null;
}
