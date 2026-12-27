import { server } from './mocks/server'

// the keychain does not exist in Jest
jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>()
  return {
    getItemAsync: async (key: string) => values.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {
      values.set(key, value)
    },
    deleteItemAsync: async (key: string) => {
      values.delete(key)
    },
  }
})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
