import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { EnumAppStatusCodeError } from '@app/enums/app.status-code.enum';
import { EnumRequestStatusCodeError } from '@common/request/enums/request.status-code.enum';
import type { IAppConfig } from '@configs/app.config';

/** Status-code enums by error-envelope `module`; `new:module` adds its own. */
export const SwaggerStatusCodeEnums: Record<string, object> = {
    app: EnumAppStatusCodeError,
    request: EnumRequestStatusCodeError,
};

const statusCodeTable = (): string =>
    [
        '| module | statusCode | statusCodeKey |',
        '| --- | --- | --- |',
        ...Object.entries(SwaggerStatusCodeEnums).flatMap(([module, codes]) =>
            Object.entries(codes)
                .filter(([, code]) => typeof code === 'number')
                .map(([key, code]) => `| ${module} | ${code} | ${key} |`),
        ),
    ].join('\n');

export function setupSwagger(app: INestApplication, env: IAppConfig['env']): void {
    if (env !== 'development') {
        return;
    }

    const config = new DocumentBuilder()
        .setTitle('{{name}} API')
        .setDescription(
            'Errors use one envelope. Clients key on `module` + `statusCodeKey`:\n\n' +
                statusCodeTable(),
        )
        .setVersion('1.0.0')
        .build();
    const document = SwaggerModule.createDocument(app, config);

    SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: 'openapi.json' });
}
