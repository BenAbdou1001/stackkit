import { Injectable } from '@nestjs/common';
import type { IResponseReturn } from '@common/response/interfaces/response.interface';
import { UsersDomain } from '@modules/users/domains/users.domain';
import type { UsersMeResponseDto } from '@modules/users/dtos/response/users.me.response.dto';
import { UsersUtil } from '@modules/users/utils/users.util';

@Injectable()
export class UsersHttpService {
    constructor(
        private readonly usersDomain: UsersDomain,
        private readonly usersUtil: UsersUtil,
    ) {}

    async me(userId: string): Promise<IResponseReturn<UsersMeResponseDto>> {
        return { data: this.usersUtil.mapMe(await this.usersDomain.getOneById(userId)) };
    }
}
