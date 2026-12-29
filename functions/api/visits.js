// Send only a fixed public counter name. Never forward browser headers or cookies.
export const onRequestPost = ({ request }) => counter(request, 'hit')
export const onRequestGet = ({ request }) => counter(request, 'get')

async function counter(request, action) {
  const url = new URL(request.url)
  if (url.hostname !== 'xp.rudiemeant.com' || (action === 'hit' && request.headers.get('Origin') !== url.origin)) {
    return new Response(null, { status: 403 })
  }
  try {
    const result = await fetch(`https://countapi.mileshilliard.com/api/v1/${action}/windows-xp-gifs-xp-rudiemeant-com`, {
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
