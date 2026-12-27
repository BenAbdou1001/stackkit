import type { InferInsertModel, InferSelectModel } from 'drizzle-orm';
import type { usersTable } from '@modules/users/tables/users.table';

export type IUsers = InferSelectModel<typeof usersTable>;

export type IUsersCreate = Pick<
    InferInsertModel<typeof usersTable>,
    'email' | 'displayName' | 'avatarUrl' | 'googleSub' | 'passwordHash' | 'emailVerifiedAt'
>;

export interface IUsersGoogleProfile {
    sub: string;
    email: string;
    emailVerified: boolean;
    displayName: string;
    avatarUrl: string | null;
}
