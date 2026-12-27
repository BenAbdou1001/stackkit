import { z } from 'zod'

const schema = z.object({
  VITE_API_URL: z.url().default('{{apiUrl}}'),
})

export const env = schema.parse(import.meta.env)
