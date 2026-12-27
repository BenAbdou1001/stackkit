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

describe('UsersUtil', () => {
    it('tells whether a password and Google are set without exposing either', () => {
        const me = new UsersUtil().mapMe(row);

        expect(me).toMatchObject({ hasPassword: true, hasGoogle: false, emailVerified: false });
        expect(me).not.toHaveProperty('passwordHash');
        expect(me).not.toHaveProperty('googleSub');
    });
});
