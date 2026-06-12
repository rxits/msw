/**
 * @vitest-environment node
 */
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

// A "global" server, e.g. one started from a test setup file.
// Its handlers are unrelated to the request under test.
const globalServer = setupServer(
  http.get('http://localhost/unrelated', () => {
    return HttpResponse.json({ unrelated: true })
  }),
)

const server = setupServer()

beforeAll(() => {
  globalServer.listen({ onUnhandledRequest: 'bypass' })
  server.listen({ onUnhandledRequest: 'bypass' })
})

afterEach(() => {
  server.resetHandlers()
})

afterAll(() => {
  server.close()
  globalServer.close()
})

it('handles each request once while multiple servers are listening', async () => {
  const requestStartIds: Array<string> = []
  server.events.on('request:start', ({ requestId }) => {
    requestStartIds.push(requestId)
  })

  const unhandledExceptions: Array<Error> = []
  server.events.on('unhandledException', ({ error }) => {
    unhandledExceptions.push(error)
  })

  server.use(
    http.post<never, { name: string }>(
      'http://localhost/resource',
      async ({ request }) => {
        return HttpResponse.json({ ok: true, body: await request.json() })
      },
    ),
  )

  const response = await fetch('http://localhost/resource', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'john' }),
  })

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    ok: true,
    body: { name: 'john' },
  })
  expect(unhandledExceptions).toEqual([])
  expect(requestStartIds).toHaveLength(1)
})
