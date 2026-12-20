const DEFAULT_API_ORIGIN = 'http://127.0.0.1:4000'
const PROXY_TIMEOUT_MS = 50_000

function upstreamHeaders(request: Request): Headers {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  const clientIp = request.headers.get('x-real-ip')

  // Доверяем IP только за прокси, который перезаписывает заголовок.
  if (process.env.FORWARD_IP === 'true' && clientIp) {
    headers.set('x-forwarded-for', clientIp)
  }

  return headers
}

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get('x-brief') !== '1') {
    return new Response(null, { status: 403 })
  }

  const origin = process.env.API_ORIGIN || DEFAULT_API_ORIGIN

  try {
    const upstream = await fetch(new URL('/api/brief', origin), {
      method: 'POST',
      headers: upstreamHeaders(request),
      body: request.body,
      duplex: 'half',
      signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
    } as RequestInit)

    const payload: unknown = await upstream.json()

    return Response.json(payload, {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({ error: 'Нет связи с сервером.' }, { status: 502 })
  }
}
