import { http, HttpResponse } from 'msw'
import { apiClient } from '@/shared/lib/api-client'
import { tokenStore } from '@/shared/lib/secure-store'
import { ApiError } from '@/shared/types'
import { server } from '../../mocks/server'

const api = '{{apiUrl}}/v1'

afterEach(() => tokenStore.clear())

describe('apiClient', () => {
  it('turns an error response into an ApiError with status and message', async () => {
    server.use(
      http.get(`${api}/missing`, () =>
        HttpResponse.json({ message: 'Not found' }, { status: 404 }),
      ),
    )

    const error: unknown = await apiClient
      .get('/v1/missing')
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, message: 'Not found' })
  })

  it('refreshes once for concurrent 401s and retries with the new token', async () => {
    await tokenStore.save({ accessToken: 'old', refreshToken: 'r1' })
    let refreshes = 0
    server.use(
      http.get(`${api}/things`, ({ request }) =>
        request.headers.get('authorization') === 'Bearer new'
          ? HttpResponse.json({})
          : HttpResponse.json({}, { status: 401 }),
      ),
      http.post(`${api}/auth/refresh`, () => {
        refreshes += 1
        return HttpResponse.json({
          data: { tokens: { accessToken: 'new', refreshToken: 'r2' } },
        })
      }),
    )

    await Promise.all([
      apiClient.get('/v1/things'),
      apiClient.get('/v1/things'),
    ])

    expect(refreshes).toBe(1)
    expect(await tokenStore.refresh()).toBe('r2')
  })

  it('drops the tokens when the refresh is refused', async () => {
    await tokenStore.save({ accessToken: 'old', refreshToken: 'r1' })
    server.use(
      http.get(`${api}/things`, () => HttpResponse.json({}, { status: 401 })),
      http.post(`${api}/auth/refresh`, () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    )

    await expect(apiClient.get('/v1/things')).rejects.toThrow()

    expect(await tokenStore.refresh()).toBeNull()
  })
})
