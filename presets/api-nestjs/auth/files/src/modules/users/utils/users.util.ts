import { Injectable } from '@nestjs/common';
import type { MeDto } from '{{contracts}}';
import type { IUsers } from '@modules/users/interfaces/users.interface';

@Injectable()
export class UsersUtil {
    /** Never exposes `passwordHash` or `googleSub`, only whether they are set. */
    mapMe(user: IUsers): MeDto {
        return {
            id: user.id,
            email: user.email,
            emailVerified: user.emailVerifiedAt !== null,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            hasPassword: user.passwordHash !== null,
            hasGoogle: user.googleSub !== null,
        };
    }
}
