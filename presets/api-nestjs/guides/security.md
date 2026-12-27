# Security

- **Isolation**: every repository method on user data takes `userId`; an object that belongs to another user is answered as
  "not found". Each endpoint has a test proving a second user cannot read or change it.
- **Default deny**: once the app has sign-in, every route needs a signed-in user unless it is `@AppPublic({ reason })`.
- **Secrets**: compared in constant time; tokens and passwords are never logged.
- **Cookies**: `HttpOnly`, `Secure`, `SameSite=Lax`; every cookie-authenticated mutation needs the CSRF header; CORS allows only
  `WEB_ORIGIN` with credentials.
- **Rate limits**: global throttler, stricter on sign-in routes ([http-routing](http-routing.md)).
- **Input**: all input through Zod; no raw SQL built from strings (Drizzle parameters only).
- **Uploads**: check the bytes, not the extension, and the size; serve with a fixed content type and `nosniff`.
- **Privacy**: collect only what a feature needs. Logs and error reports never contain emails, tokens or user text.
- **Dependencies**: no new package without the owner; audit findings are fixed before release.

Skill `security-and-hardening`.
