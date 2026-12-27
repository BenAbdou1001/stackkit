// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared/lib/api-client'
import { ApiError } from '@/shared/types'
import { server } from '../../mocks/server'

const api = '{{apiUrl}}/v1'

afterEach(() => vi.unstubAllGlobals())

describe('apiClient', () => {
  it('turns an error response into an ApiError with status, message and body', async () => {
    server.use(
      http.get(`${api}/things`, () =>
        HttpResponse.json(
          { message: 'Not found', statusCodeKey: 'notFound' },
          { status: 404 },
        ),
      ),
    )

    const failure = await apiClient
      .get('/v1/things')
      .catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).toMatchObject({
      status: 404,
      message: 'Not found',
      body: { statusCodeKey: 'notFound' },
    })
  })

  it('echoes the CSRF cookie on a mutation', async () => {
    vi.stubGlobal('document', { cookie: 'a=1; {{name}}_csrf=token-1' })
    let sent: string | null = null
    server.use(
      http.post(`${api}/things`, ({ request }) => {
        sent = request.headers.get('x-csrf-token')
        return HttpResponse.json({})
      }),
    )

    await apiClient.post('/v1/things', {})

    expect(sent).toBe('token-1')
  })

  it('refreshes once for concurrent 401s, then retries each request', async () => {
    let refreshes = 0
    let signedIn = false
    server.use(
      http.get(`${api}/things`, () =>
        signedIn
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({}, { status: 401 }),
      ),
      http.post(`${api}/auth/refresh`, () => {
        refreshes += 1
        signedIn = true
        return HttpResponse.json({})
      }),
    )

    const answers = await Promise.all([
      apiClient.get('/v1/things'),
      apiClient.get('/v1/things'),
    ])

    expect(answers.map((answer) => answer.status)).toEqual([200, 200])
    expect(refreshes).toBe(1)
  })
})
