import { Global, Module } from '@nestjs/common';
import { ClockModule } from '@common/clock/clock.module';
import { DatabaseModule } from '@common/database/database.module';
import { EmailModule } from '@common/email/email.module';
import { PaginationModule } from '@common/pagination/pagination.module';
import { TokenModule } from '@common/token/token.module';

@Global()
@Module({
    imports: [ClockModule, DatabaseModule, EmailModule, PaginationModule, TokenModule],
    exports: [ClockModule, EmailModule, PaginationModule, TokenModule],
})
export class CommonModule {}
