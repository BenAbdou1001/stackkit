# Security

- **Isolation**: every query on user data filters by the signed-in user; another user's row is "not found". Each endpoint has a
  test with a second user.
- **Default deny**: with sign-in, a route is under `auth:sanctum` unless it says `// public: <reason>` (**checked**).
- Validate every input with a FormRequest; pass `validated()` or typed values on, never `all()` (**checked**).
- No raw SQL built from PHP variables (**checked**): use bindings.
- No `$guarded = []` (**checked**).
- Secrets come from the environment through `config/`; never commit them, log them or return them. Compare them with
  `hash_equals`.
- Rate-limit public and sign-in routes (`throttle`).
- CORS allows only the web origin, with credentials.
- Uploads: check type and size, store outside the public root or with a fixed content type.
- Logs never contain emails, tokens or user text.
- A new package needs the owner; audit findings are fixed before release.

Skill `security-and-hardening`.
