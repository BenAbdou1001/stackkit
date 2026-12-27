import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { IDatabaseTransactionClient } from '@common/database/interfaces/database.interface';
import { DatabaseService } from '@common/database/services/database.service';
import type { IUsers, IUsersCreate } from '@modules/users/interfaces/users.interface';
import type { IUsersRepository } from '@modules/users/interfaces/users.repository.interface';
import { usersTable } from '@modules/users/tables/users.table';

@Injectable()
export class UsersRepository implements IUsersRepository {
    constructor(private readonly databaseService: DatabaseService) {}

    private async findOneWhere(where: SQL, tx?: IDatabaseTransactionClient): Promise<IUsers | null> {
        const rows = await (tx ?? this.databaseService.client).select().from(usersTable).where(where).limit(1);

        return rows[0] ?? null;
    }

    private async updateUser(
        userId: string,
        values: Partial<IUsers>,
        tx?: IDatabaseTransactionClient,
    ): Promise<IUsers | null> {
        const rows = await (tx ?? this.databaseService.client)
            .update(usersTable)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(usersTable.id, userId))
            .returning();

        return rows[0] ?? null;
    }

    async findOneById(id: string, tx?: IDatabaseTransactionClient): Promise<IUsers | null> {
        return this.findOneWhere(eq(usersTable.id, id), tx);
    }

    async findOneByEmail(email: string): Promise<IUsers | null> {
        return this.findOneWhere(eq(usersTable.email, email.toLowerCase()));
    }

    async findOneByGoogleSub(googleSub: string): Promise<IUsers | null> {
        return this.findOneWhere(eq(usersTable.googleSub, googleSub));
    }

    async create(values: IUsersCreate): Promise<IUsers | null> {
        const rows = await this.databaseService.client
            .insert(usersTable)
            .values({ ...values, email: values.email.toLowerCase() })
            .onConflictDoNothing()
            .returning();

        return rows[0] ?? null;
    }

    async linkGoogle(userId: string, googleSub: string): Promise<IUsers | null> {
        return this.updateUser(userId, { googleSub });
    }

    async setPassword(
        userId: string,
        passwordHash: string,
        tx?: IDatabaseTransactionClient,
    ): Promise<IUsers | null> {
        return this.updateUser(userId, { passwordHash }, tx);
    }

    async markEmailVerified(userId: string, at: Date, tx?: IDatabaseTransactionClient): Promise<IUsers | null> {
        return this.updateUser(userId, { emailVerifiedAt: at }, tx);
    }
}
