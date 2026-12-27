// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { apiClient } from '@/shared/lib/api-client'
import { ApiError } from '@/shared/types'
import { server } from '../../mocks/server'

const url = '{{apiUrl}}/v1/things'

describe('apiClient', () => {
  it('turns an error response into an ApiError with status, message and body', async () => {
    server.use(
      http.get(url, () =>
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
})
