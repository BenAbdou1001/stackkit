import { z } from 'zod';

/**
 * Validates the process environment.
 * @public
 */
export const AppEnvSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().positive().default({{apiPort}}),
    DATABASE_URL: z.string().min(1),
    // Browser origin of the web app (CORS)
    WEB_ORIGIN: z.url().default('http://localhost:{{webPort}}'),
    // Reverse-proxy hops to trust for the client IP (0 = none, 1 = one proxy in front)
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
});

/**
 * Validated environment variables, inferred from `AppEnvSchema`.
 * @public
 */
export type AppEnvDto = z.infer<typeof AppEnvSchema>;
