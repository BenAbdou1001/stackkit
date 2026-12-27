import { z } from 'zod';

/**
 * Shapes the signed-in user on the wire (contracts `MeDto`).
 * @public
 */
export const UsersMeResponseSchema = z.object({
    id: z.uuid(),
    email: z.string(),
    emailVerified: z.boolean(),
    displayName: z.string(),
    avatarUrl: z.string().nullable(),
    hasPassword: z.boolean(),
    hasGoogle: z.boolean(),
});

/**
 * The signed-in user as it appears on the wire.
 * @public
 */
export type UsersMeResponseDto = z.infer<typeof UsersMeResponseSchema>;
