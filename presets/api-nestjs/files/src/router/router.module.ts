import { Module } from '@nestjs/common';
import { RouterHttpPublicModule } from '@router/http/router.http.public.module';

/** Scopes are access levels, not URL prefixes: controllers own their path under /v1. */
@Module({
    imports: [RouterHttpPublicModule],
})
export class RouterModule {}
