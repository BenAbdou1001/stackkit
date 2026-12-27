import { Module } from '@nestjs/common';
import { UsersHttpService } from '@modules/users/services/users.http.service';
import { UsersDomainModule } from '@modules/users/users.domain.module';

@Module({
    controllers: [],
    imports: [UsersDomainModule],
    providers: [UsersHttpService],
    exports: [UsersHttpService],
})
export class UsersHttpModule {}
