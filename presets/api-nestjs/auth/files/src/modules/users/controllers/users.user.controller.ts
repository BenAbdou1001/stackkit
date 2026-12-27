import { Controller, Get } from '@nestjs/common';
import { AppUser } from '@app/decorators/app.decorator';
import { ApiSuccessResponse } from '@app/decorators/app.swagger.decorator';
import type { IAppRequestUser } from '@app/interfaces/app.interface';
import type { IResponseReturn } from '@common/response/interfaces/response.interface';
import { UsersMeResponseSchema } from '@modules/users/dtos/response/users.me.response.dto';
import type { UsersMeResponseDto } from '@modules/users/dtos/response/users.me.response.dto';
import { UsersHttpService } from '@modules/users/services/users.http.service';

@Controller({ version: '1', path: '/me' })
export class UsersUserController {
    constructor(private readonly usersHttpService: UsersHttpService) {}

    @Get()
    @ApiSuccessResponse('The signed-in user', UsersMeResponseSchema, 200)
    async me(@AppUser() user: IAppRequestUser): Promise<IResponseReturn<UsersMeResponseDto>> {
        return this.usersHttpService.me(user.id);
    }
}
