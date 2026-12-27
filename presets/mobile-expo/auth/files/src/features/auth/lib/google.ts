import { env } from '@/shared/lib/env'

/** The Google ID token, or `null` when the person closes the sheet. */
export async function googleIdToken(): Promise<string | null> {
  // imported on demand: Expo Go has no native module, and email sign-in must still work there
  const { GoogleSignin, isSuccessResponse } =
    await import('@react-native-google-signin/google-signin')
  GoogleSignin.configure({
    webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  })
  await GoogleSignin.hasPlayServices()
  const response = await GoogleSignin.signIn()
  return isSuccessResponse(response) ? response.data.idToken : null
}
