import * as SecureStore from 'expo-secure-store'

// The only place tokens are stored: the keychain on iOS, encrypted storage on Android.
const ACCESS = '{{name}}_access'
const REFRESH = '{{name}}_refresh'

const listeners = new Set<() => void>()

export const tokenStore = {
  access: () => SecureStore.getItemAsync(ACCESS),
  refresh: () => SecureStore.getItemAsync(REFRESH),
  async save(tokens: { accessToken: string; refreshToken: string }) {
    await SecureStore.setItemAsync(ACCESS, tokens.accessToken)
    await SecureStore.setItemAsync(REFRESH, tokens.refreshToken)
  },
  async clear() {
    await SecureStore.deleteItemAsync(ACCESS)
    await SecureStore.deleteItemAsync(REFRESH)
    listeners.forEach((listener) => listener())
  },
  /** Called whenever the tokens are dropped, by signing out or by a refused refresh. */
  onCleared(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
