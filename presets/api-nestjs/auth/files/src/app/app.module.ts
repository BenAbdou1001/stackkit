import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlers } from '@app/constants/app.throttler.constant';
import { AppBaseExceptionFilter } from '@app/filters/app.base-exception.filter';
import { AppGeneralFilter } from '@app/filters/app.general.filter';
import { AppHttpFilter } from '@app/filters/app.http.filter';
import { AppValidationFilter } from '@app/filters/app.validation.filter';
import { AppAuthGuard } from '@app/guards/app.auth.guard';
import { AppThrottlerGuard } from '@app/guards/app.throttler.guard';
import { CommonModule } from '@common/common.module';
import { Configs } from '@configs/index';
import { RouterModule } from '@router/router.module';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, cache: true, load: Configs }),
        ThrottlerModule.forRoot(AppThrottlers),
        CommonModule,
        RouterModule,
    ],
    providers: [
        // Auth runs first so the throttler can track the signed-in user. Trade-off: a 401 is not counted;
        // it costs one HS256 check and no query. Flooding protection belongs at the edge.
        { provide: APP_GUARD, useClass: AppAuthGuard },
        { provide: APP_GUARD, useClass: AppThrottlerGuard },
        // Nest evaluates filters in reverse: the most specific catch runs first.
        { provide: APP_FILTER, useClass: AppGeneralFilter },
        { provide: APP_FILTER, useClass: AppBaseExceptionFilter },
        { provide: APP_FILTER, useClass: AppHttpFilter },
        { provide: APP_FILTER, useClass: AppValidationFilter },
    ],
})
export class AppModule {}
