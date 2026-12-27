import type { ConfigService } from '@nestjs/config';
import { AuthEmailUtil } from '@modules/auth/utils/auth.email.util';

const configService = { getOrThrow: () => ({ origin: 'https://app.example' }) } as unknown as ConfigService;
const util = new AuthEmailUtil(configService);

describe('AuthEmailUtil', () => {
    it('links the reset and verification pages of the web app with the token encoded', () => {
        expect(util.passwordReset('a+b/c').text).toContain('https://app.example/reset-password?token=a%2Bb%2Fc');
        expect(util.emailVerification('t').html).toContain('https://app.example/verify-email?token=t');
    });
});
