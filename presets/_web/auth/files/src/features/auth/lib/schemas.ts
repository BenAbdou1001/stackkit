import { z } from 'zod'

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email')
  .pipe(z.email('Enter a valid email'))

const newPassword = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128, 'Use at most 128 characters')

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
})

export const registerSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter your name').max(80, 'Too long'),
  email,
  password: newPassword,
})

export const forgotSchema = z.object({ email })

export const resetSchema = z.object({ password: newPassword })

export const changeSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword,
})
