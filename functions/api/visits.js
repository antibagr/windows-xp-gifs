// Send only a fixed public counter name. Never forward browser headers or cookies.
export async function onRequestPost({ request }) {
  const url = new URL(request.url)
  if (url.hostname !== 'xp.rudiemeant.com' || request.headers.get('Origin') !== url.origin) {
    return new Response(null, { status: 403 })
  }
  try {
    const result = await fetch('https://countapi.mileshilliard.com/api/v1/hit/windows-xp-gifs-xp-rudiemeant-com', {
      headers: { Accept: 'application/json', 'User-Agent': 'Windows-XP-GIFs/1.0 (https://xp.rudiemeant.com/)' },
      redirect: 'error',
      signal: AbortSignal.timeout(4500)
    })
    if (result.ok) {
      const visits = Number((await result.json()).value)
      if (Number.isSafeInteger(visits) && visits > 0) {
        return Response.json({ visits }, { headers: { 'Cache-Control': 'no-store' } })
      }
    }
  } catch { /* The gallery remains usable if the counter is offline. */ }
  return new Response(null, { status: 503 })
}
