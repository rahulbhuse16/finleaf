import { z } from 'zod'

export const newPassword = z.string().min(12, 'Use at least 12 characters.')
  .refine(s => !!s.trim() && new TextEncoder().encode(s).length <= 72, 'Use a nonblank password up to 72 UTF-8 bytes.')
export const displayName = z.string().trim().min(1, 'Enter your name.').max(80)
