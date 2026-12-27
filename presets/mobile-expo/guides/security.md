# Mobile security

- The bundle is public: no secret, no private key, nothing secret in `EXPO_PUBLIC_*` (**checked**: names that look secret).
- Tokens live only in SecureStore, through `shared/lib/secure-store.ts` (**checked**). Never log them.
- Production traffic is HTTPS only.
- Parse deep-link params and server data before trusting them.
- The API authorises every request; hiding a screen is not permission.
- Ask for a device permission when it is needed, with the reason, and work without it.
