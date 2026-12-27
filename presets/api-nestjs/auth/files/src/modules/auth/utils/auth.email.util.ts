import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IAppConfig } from '@configs/app.config';
import type { IAuthEmail } from '@modules/auth/interfaces/auth.interface';

interface IAuthEmailContent {
    subject: string;
    heading: string;
    body: string;
    action: string;
    link: string;
    note: string;
}

const Product = '{{name}}';

/** Transactional emails: subject, plain text and simple HTML. */
@Injectable()
export class AuthEmailUtil {
    private readonly webOrigin: string;

    constructor(configService: ConfigService) {
        this.webOrigin = configService.getOrThrow<IAppConfig['cors']>('app.cors').origin;
    }

    private escape(value: string): string {
        return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    private render(content: IAuthEmailContent): IAuthEmail {
        const { subject, heading, body, action, link, note } = content;
        const text = `${heading}\n\n${body}\n\n${action}:\n${link}\n\n${note}\n\n${Product}`;
        const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b">
<table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px">
<tr><td style="padding:24px">
<p style="font-size:18px;font-weight:700;margin:0 0 16px">${this.escape(Product)}</p>
<h1 style="font-size:20px;margin:0 0 8px">${this.escape(heading)}</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 20px">${this.escape(body)}</p>
<p style="margin:0 0 20px"><a href="${this.escape(link)}" style="display:inline-block;padding:12px 24px;background:#18181b;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600">${this.escape(action)}</a></p>
<p style="font-size:13px;line-height:1.6;color:#71717a;margin:0">${this.escape(note)}</p>
</td></tr>
</table>
</body>
</html>`;

        return { subject, text, html };
    }

    private link(path: string, token: string): string {
        return `${this.webOrigin}${path}?token=${encodeURIComponent(token)}`;
    }

    passwordReset(token: string): IAuthEmail {
        return this.render({
            subject: `Reset your password · ${Product}`,
            heading: 'Reset your password',
            body: 'We received a request to reset your password. The link works once, for one hour.',
            action: 'Set a new password',
            link: this.link('/reset-password', token),
            note: 'If you did not ask for this, ignore this email. Nothing changes on your account.',
        });
    }

    emailVerification(token: string): IAuthEmail {
        return this.render({
            subject: `Confirm your email · ${Product}`,
            heading: 'Confirm your email',
            body: 'Confirm your email address to finish your account. The link works once, for 24 hours.',
            action: 'Confirm email',
            link: this.link('/verify-email', token),
            note: 'If you did not create an account, ignore this email.',
        });
    }
}
