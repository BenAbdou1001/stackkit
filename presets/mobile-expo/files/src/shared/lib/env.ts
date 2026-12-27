import { z } from 'zod'

// EXPO_PUBLIC_* only: the bundle is public. Expo inlines each variable when it is read by its full name.
const schema = z.object({
  EXPO_PUBLIC_API_URL: z.url().default('{{apiUrl}}'),
})

export const env = schema.parse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
})
