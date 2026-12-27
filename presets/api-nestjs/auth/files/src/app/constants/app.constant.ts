/**
 * Route metadata key set by `@AppPublic()`.
 * @public
 */
export const AppPublicMetaKey = 'AppPublicMetaKey';

/**
 * Access-token cookie of the web client.
 * @public
 */
export const AppAccessCookie = '{{name}}_at';

/**
 * Refresh-token cookie of the web client.
 * @public
 */
export const AppRefreshCookie = '{{name}}_rt';

/**
 * Readable CSRF cookie of the web client.
 * @public
 */
export const AppCsrfCookie = '{{name}}_csrf';

/**
 * Header that must echo the CSRF cookie on cookie-authenticated mutations.
 * @public
 */
export const AppCsrfHeader = 'x-csrf-token';
