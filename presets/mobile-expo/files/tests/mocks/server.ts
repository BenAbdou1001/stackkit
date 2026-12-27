import { setupServer } from 'msw/native'

/** Tests add handlers with `server.use(...)`. */
export const server = setupServer()
