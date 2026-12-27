import type { UsersDomain } from '@modules/users/domains/users.domain';
import { UsersHttpService } from '@modules/users/services/users.http.service';
import { UsersUtil } from '@modules/users/utils/users.util';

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

describe('UsersHttpService', () => {
    it('wraps the signed-in user', async () => {
        const domain = { getOneById: vi.fn().mockResolvedValue(row) } as unknown as UsersDomain;
        const service = new UsersHttpService(domain, new UsersUtil());

        expect((await service.me('u1')).data.id).toBe('u1');
    });
});
