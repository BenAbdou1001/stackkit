# Authentication

`app/Domain/Auth` and `app/Domain/Users`. Sanctum issues the access tokens. Do not add a second auth package.

## Rules

- A route that needs a user is under `auth:sanctum`; a public one says `// public: <reason>` (**checked**).
- Read the caller with `#[CurrentUser] User $user`. Every query on a user's data filters by that id.
- Web gets `httpOnly` cookies and no tokens in the body; mobile gets tokens and no cookies.
- A request with session cookies that changes something echoes the CSRF cookie in `x-csrf-token`.
- Refresh tokens rotate; reuse revokes the family. Only sha256 hashes of emailed and refresh tokens are stored.
- "Forgot password" answers the same for every address.
- Google never takes over a password account whose email is not verified.
- Auth fields are camelCase, unlike the rest of the API: the web and mobile clients share this contract.

## Configuration

Google client ids, `MAIL_MAILER=smtp` with `MAIL_*`, and `WEB_ORIGIN` (emailed links, CORS): see the example env file.
Schedule `php artisan schedule:run` in production so expired tokens are pruned.
