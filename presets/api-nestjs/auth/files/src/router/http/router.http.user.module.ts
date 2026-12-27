import { Module } from '@nestjs/common';
import { AuthHttpModule } from '@modules/auth/auth.http.module';
import { AuthUserController } from '@modules/auth/controllers/auth.user.controller';
import { UsersUserController } from '@modules/users/controllers/users.user.controller';
import { UsersHttpModule } from '@modules/users/users.http.module';

@Module({
    controllers: [AuthUserController, UsersUserController],
    imports: [AuthHttpModule, UsersHttpModule],
})
export class RouterHttpUserModule {}
