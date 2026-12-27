import type { ExecutionContext } from '@nestjs/common';
import { normalizeIp } from '@nestjs/throttler';
import type { ThrottlerOptions } from '@nestjs/throttler';
import { AppPublicMetaKey } from '@app/constants/app.constant';

const byIp = (req: Record<string, unknown>): string => {
    const { ip } = req as { ip?: string };

    return ip ? normalizeIp(ip) : 'unknown';
};

/**
 * Named throttler policies, registered in `AppModule`. `default` guards every route, 200/min per IP;
 * `public` is stricter and applies to routes marked `@AppPublic()`. Storage is in memory: one API instance.
 * @public
 */
export const AppThrottlers: ThrottlerOptions[] = [
    { name: 'default', ttl: 60000, limit: 200, getTracker: byIp },
    {
        name: 'public',
        ttl: 60000,
        limit: 30,
        getTracker: byIp,
        skipIf: (context: ExecutionContext): boolean =>
            !(
                Reflect.getMetadata(AppPublicMetaKey, context.getHandler()) ??
                Reflect.getMetadata(AppPublicMetaKey, context.getClass())
            ),
    },
];
