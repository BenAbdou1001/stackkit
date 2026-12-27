import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '@common/database/database.module';
import { PaginationModule } from '@common/pagination/pagination.module';

@Global()
@Module({
    imports: [DatabaseModule, PaginationModule],
    exports: [PaginationModule],
})
export class CommonModule {}
