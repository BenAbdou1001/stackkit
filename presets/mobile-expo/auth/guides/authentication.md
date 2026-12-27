# Authentication

The API owns sessions. The app keeps the two tokens in the device keychain.

## Rules

- Everything auth lives in `features/auth`. The signed-in user comes from `useSession()`; never copy it into a store.
- Tokens are stored by `shared/lib/secure-store.ts` only. Never AsyncStorage, never a log.
- `apiClient` adds the bearer token and refreshes once on a 401. A refused refresh signs out; being offline does not.
- Protect a screen by listing it under `Stack.Protected` in `app/_layout.tsx`. The API still checks every request.

## Google sign-in

Uses native code, so it needs a development build (`pnpm dlx expo run:ios`), not Expo Go. Email sign-in works in Expo Go.

1. At console.cloud.google.com create a web, an iOS and an Android OAuth client.
2. Put the web and iOS ids in the app env (see the example env file) and all three in the API env.
3. In `app.json` replace `iosUrlScheme` with the reversed iOS client id, and set `ios.bundleIdentifier` and
   `android.package` to the values registered with Google (Android also needs the SHA-1 of the signing key).

## Emailed links

The reset and confirmation emails open the web app. To open this app instead, send `{{name}}://reset-password?token=…`
or set up universal links.
