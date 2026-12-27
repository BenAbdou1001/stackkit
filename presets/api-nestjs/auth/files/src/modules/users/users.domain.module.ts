import { Module } from '@nestjs/common';
import { ClockModule } from '@common/clock/clock.module';
import { UsersDomain } from '@modules/users/domains/users.domain';
import { UsersRepositoryModule } from '@modules/users/users.repository.module';
import { UsersUtil } from '@modules/users/utils/users.util';

@Module({
    controllers: [],
    imports: [ClockModule, UsersRepositoryModule],
    providers: [UsersDomain, UsersUtil],
    exports: [UsersDomain, UsersUtil],
})
export class UsersDomainModule {}
