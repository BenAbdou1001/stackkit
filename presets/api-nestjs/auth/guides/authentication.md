# Authentication

`modules/auth` (sessions, passwords, Google, email links) and `modules/users` (the account). Do not add a second auth
library.

## Rules

- Default deny: `AppAuthGuard` is global. A route without a signed-in user needs `@AppPublic({ reason })`.
- Read the caller with `@AppUser()`. Every query on a user's data filters by that id.
- Web gets `httpOnly` cookies and no tokens in the body. Mobile gets tokens in the body and no cookies.
- A cookie-authenticated mutation must echo the CSRF cookie in the `x-csrf-token` header.
- Access tokens are short HS256 JWTs. Refresh, reset and verification tokens are random; only their sha256 is stored.
- Refresh rotates. Reusing a revoked token revokes the whole family.
- Passwords: scrypt (`TokenPasswordUtil`), 10 to 128 characters. Never log or return a hash.
- Sign-in, forgot-password and change-password are capped per email and IP, in memory: one API instance.
- "Forgot password" answers the same for every address.
- Google never takes over a password account whose email is not verified.

## Routes

| Route | Does |
| --- | --- |
| `POST /v1/auth/register`, `login`, `refresh`, `logout` | email and password sessions |
| `GET /v1/auth/google`, `google/callback` | web redirect with state and PKCE |
| `POST /v1/auth/google/token` | mobile: exchanges a Google ID token |
| `POST /v1/auth/password/forgot`, `password/reset` | emailed reset link |
| `POST /v1/auth/email/verify` | emailed confirmation link |
| `GET /v1/me`, `PUT /v1/me/password` | the signed-in user |

## Configuration

- Google: create OAuth client ids at console.cloud.google.com. Redirect URI: `<API_ORIGIN>/v1/auth/google/callback`.
- Email: `EMAIL_PROVIDER=smtp` with the `EMAIL_SMTP_*` variables. `log` is refused in production.
- Email links open `<WEB_ORIGIN>/reset-password` and `/verify-email`.
- `JWT_SECRET` is required outside development.

## Accounts

- A user signs in with **Google** or **email + password**. One email = one user: a Google sign-in with a verified email links to
  an existing account only when that account's email is verified; registering an email that has a Google-only account is refused
  with "use Google" (a password can be added through reset).
- Passwords are hashed with `node:crypto` scrypt and compared in constant time. A failed sign-in always answers the same
  message, and an unknown email still costs one hash, so timing tells nothing.
- Email verification and password reset use single-use tokens stored as sha256. "Forgot password" answers the same for unknown
  emails.
- Changing the password asks for the current one, ends every session and open reset link, and signs the caller in again. A wrong
  current password answers 422, not 401: the session is fine.

## Sessions

- Every refresh **rotates**: the presented token is revoked and a new one is issued in the same family. Presenting a revoked
  token revokes the whole family. Two concurrent refreshes with one token: exactly one wins.
- Sign-out revokes the family and clears cookies.
- `AppAuthGuard` is global and **default-deny**. `AppPermissionGuard` enforces `@AppPermission(...)` where declared; data
  isolation is still done by filtering every query on the signed-in user's id.
