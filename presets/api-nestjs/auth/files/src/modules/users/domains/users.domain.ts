import { Injectable } from '@nestjs/common';
import { ClockService } from '@common/clock/services/clock.service';
import type { IDatabaseTransactionClient } from '@common/database/interfaces/database.interface';
import { UsersEmailTakenException } from '@modules/users/exceptions/users.email-taken.exception';
import { UsersEmailUnverifiedException } from '@modules/users/exceptions/users.email-unverified.exception';
import { UsersGoogleEmailUnverifiedException } from '@modules/users/exceptions/users.google-email-unverified.exception';
import { UsersNotFoundException } from '@modules/users/exceptions/users.not-found.exception';
import type { IUsers, IUsersCreate, IUsersGoogleProfile } from '@modules/users/interfaces/users.interface';
import { UsersRepository } from '@modules/users/repositories/users.repository';

@Injectable()
export class UsersDomain {
    constructor(
        private readonly usersRepository: UsersRepository,
        private readonly clockService: ClockService,
    ) {}

    private async createOrThrow(values: IUsersCreate): Promise<IUsers> {
        const created = await this.usersRepository.create(values);
        if (!created) {
            throw new UsersEmailTakenException();
        }

        return created;
    }

    async getOneById(id: string): Promise<IUsers> {
        const found = await this.usersRepository.findOneById(id);
        if (!found) {
            throw new UsersNotFoundException();
        }

        return found;
    }

    async findOneByEmail(email: string): Promise<IUsers | null> {
        return this.usersRepository.findOneByEmail(email);
    }

    /** One email per account, whatever its case. */
    async createWithPassword(values: IUsersCreate & { passwordHash: string }): Promise<IUsers> {
        return this.createOrThrow(values);
    }

    async setPassword(userId: string, passwordHash: string, tx?: IDatabaseTransactionClient): Promise<void> {
        await this.usersRepository.setPassword(userId, passwordHash, tx);
    }

    /** Keeps the first verification time when the email is already verified. */
    async markEmailVerified(userId: string, tx?: IDatabaseTransactionClient): Promise<void> {
        const found = await this.usersRepository.findOneById(userId, tx);
        if (found && found.emailVerifiedAt === null) {
            await this.usersRepository.markEmailVerified(userId, this.clockService.now(), tx);
        }
    }

    /** The same verified email is one user: an existing account gets Google linked instead of a second one. */
    async resolveGoogleUser(profile: IUsersGoogleProfile): Promise<IUsers> {
        const bySub = await this.usersRepository.findOneByGoogleSub(profile.sub);
        if (bySub) {
            return bySub;
        }
        if (!profile.emailVerified) {
            throw new UsersGoogleEmailUnverifiedException();
        }
        const byEmail = await this.usersRepository.findOneByEmail(profile.email);
        if (!byEmail) {
            return this.createOrThrow({
                email: profile.email,
                displayName: profile.displayName,
                avatarUrl: profile.avatarUrl,
                googleSub: profile.sub,
                emailVerifiedAt: this.clockService.now(),
            });
        }
        if (byEmail.googleSub !== null) {
            // the email already belongs to another Google identity: never silently re-link it
            throw new UsersEmailTakenException();
        }
        if (byEmail.emailVerifiedAt === null) {
            // nobody proved owning this email, so its password may be a squatter's (pre-hijacking):
            // the owner signs in with the password and verifies the email before Google can be linked
            throw new UsersEmailUnverifiedException();
        }
        await this.usersRepository.linkGoogle(byEmail.id, profile.sub);

        return this.getOneById(byEmail.id);
    }
}
