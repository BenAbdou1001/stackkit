import type { ArgumentsHost } from '@nestjs/common';
import { AppBaseExceptionFilter } from '@app/filters/app.base-exception.filter';
import { AppTooManyRequestsException } from '@app/exceptions/app.too-many-requests.exception';

describe('AppBaseExceptionFilter', () => {
    it('maps a typed exception to its HTTP status and error envelope', () => {
        const json = vi.fn();
        const status = vi.fn().mockReturnValue({ json });
        const host = {
            switchToHttp: () => ({ getResponse: () => ({ status }) }),
        } as unknown as ArgumentsHost;

        new AppBaseExceptionFilter().catch(new AppTooManyRequestsException(30), host);

        expect(status).toHaveBeenCalledWith(429);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 50004,
                statusCodeKey: 'tooManyRequests',
                module: 'app',
            }),
        );
    });
});
