import type { ClockService } from '@common/clock/services/clock.service';
import { UsersDomain } from '@modules/users/domains/users.domain';
import { UsersEmailTakenException } from '@modules/users/exceptions/users.email-taken.exception';
import { UsersEmailUnverifiedException } from '@modules/users/exceptions/users.email-unverified.exception';
import type { UsersRepository } from '@modules/users/repositories/users.repository';

const row = {
    id: 'u1',
    email: 'a@example.com',
    emailVerifiedAt: null,
    displayName: 'A',
    avatarUrl: null,
    googleSub: null,
    passwordHash: 'h',
    createdAt: new Date('2026-12-02'),
    updatedAt: new Date('2026-12-02'),
};
const profile = { sub: 'g1', email: 'a@example.com', emailVerified: true, displayName: 'A', avatarUrl: null };

describe('UsersDomain.resolveGoogleUser', () => {
    const repository = {
        findOneById: vi.fn(),
        findOneByEmail: vi.fn(),
        findOneByGoogleSub: vi.fn(),
        create: vi.fn(),
        linkGoogle: vi.fn(),
    };
    const domain = new UsersDomain(
        repository as unknown as UsersRepository,
        { now: () => new Date('2026-12-02') } as ClockService,
    );

    beforeEach(() => vi.resetAllMocks());

    it('never links Google to a password account whose email nobody verified', async () => {
        repository.findOneByEmail.mockResolvedValue(row);

        await expect(domain.resolveGoogleUser(profile)).rejects.toThrow(UsersEmailUnverifiedException);
        expect(repository.linkGoogle).not.toHaveBeenCalled();
    });

    it('never re-links an email that belongs to another Google identity', async () => {
        repository.findOneByEmail.mockResolvedValue({ ...row, googleSub: 'other' });

        await expect(domain.resolveGoogleUser(profile)).rejects.toThrow(UsersEmailTakenException);
    });

    it('creates a verified account for a new email', async () => {
        repository.create.mockResolvedValue(row);

        await domain.resolveGoogleUser(profile);

        expect(repository.create).toHaveBeenCalledWith(
            expect.objectContaining({ googleSub: 'g1', emailVerifiedAt: new Date('2026-12-02') }),
        );
    });
});
