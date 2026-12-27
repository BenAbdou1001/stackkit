# Config and env

- The environment is validated once by `AppEnvSchema` (`src/app/dtos/app.env.dto.ts`); the app refuses to start on an invalid
  value. Each concern reads it through one `registerAs` file in `src/configs` and is injected with `ConfigService`.
- `process.env` is read only in `src/configs` (**checked**).
- `.env.example` lists every variable with a safe development value. Real `.env` files are never committed or read by an AI
  session.
- Production requires a real value for every secret and refuses development defaults.

Adding a variable:

1. Add it to `AppEnvSchema` (with the production requirement if it is a secret).
2. Expose it in the concern's `src/configs/<concern>.config.ts` and register it in `src/configs/index.ts`.
3. Add it to `.env.example` with a comment.
