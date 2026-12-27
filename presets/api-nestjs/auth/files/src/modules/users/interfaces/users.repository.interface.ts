import type { IDatabaseTransactionClient } from '@common/database/interfaces/database.interface';
import type { IUsers, IUsersCreate } from '@modules/users/interfaces/users.interface';

export interface IUsersRepository {
    findOneById(id: string, tx?: IDatabaseTransactionClient): Promise<IUsers | null>;
    /** Case-insensitive: emails are stored in lowercase. */
    findOneByEmail(email: string): Promise<IUsers | null>;
    findOneByGoogleSub(googleSub: string): Promise<IUsers | null>;
    /** Null when the email or the Google identity is already taken. */
    create(values: IUsersCreate): Promise<IUsers | null>;
    linkGoogle(userId: string, googleSub: string): Promise<IUsers | null>;
    setPassword(userId: string, passwordHash: string, tx?: IDatabaseTransactionClient): Promise<IUsers | null>;
    markEmailVerified(userId: string, at: Date, tx?: IDatabaseTransactionClient): Promise<IUsers | null>;
}
