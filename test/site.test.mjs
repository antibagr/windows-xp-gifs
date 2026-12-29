import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { onRequestGet, onRequestPost } from '../functions/api/visits.js'

const catalog = JSON.parse(readFileSync('public/gallery.json', 'utf8'))
const manifest = readFileSync('public/sources.csv', 'utf8')
const digests = new Map([...manifest.matchAll(/,(gifs\/[a-z0-9-]+\.gif),.*?,([a-f0-9]{64}),/g)].map(m => [m[1],m[2]]))

test('every permalink resolves to one matching original on disk', () => {
  assert.ok(catalog.length > 0)
  assert.equal(catalog.length, new Set(catalog.map(x => x.id)).size)
  assert.equal(catalog.length, readdirSync('public/gifs').length)
  assert.equal(catalog.length, digests.size)
  for (const x of catalog) {
    assert.match(x.id, /^[a-z0-9-]+$/)
    assert.equal(x.file, 'gifs/' + x.id + '.gif')
    assert.ok(x.frames > 1)
    assert.ok(x.source_page.startsWith('https://'))
    if (x.video) assert.match(x.video, /^https:\/\/youtu\.be\/JN38JoH5Vec\?t=\d+$/)
    const b = readFileSync('public/' + x.file)
    assert.match(b.toString('ascii',0,6), /^GIF8[79]a$/)
    assert.equal(b.readUInt16LE(6), x.width)
    assert.equal(b.readUInt16LE(8), x.height)
    assert.equal(b.length, x.bytes)
    assert.equal(createHash('sha256').update(b).digest('hex'), digests.get(x.file), x.id)
  }
})

test('counter refuses foreign origins and strips visitor data', async t => {
  const origin = 'https://xp.rudiemeant.com'
  const request = from => new Request(origin + '/api/visits', { method:'POST', headers:{ Origin:from, Cookie:'test=1' } })
  const mock = t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(new URL(url).host, 'countapi.mileshilliard.com')
    assert.equal(new Headers(opts.headers).has('Cookie'), false)
    return Response.json({ value: '42' })
  })
  assert.equal((await onRequestPost({ request: request('https://example.org') })).status, 403)
  assert.equal(mock.mock.callCount(), 0)
  assert.deepEqual(await (await onRequestPost({ request: request(origin) })).json(), { visits:42 })
  mock.mock.mockImplementation(async () => Response.json({value:'unavailable'}))
  assert.equal((await onRequestPost({ request:request(origin) })).status, 503)
})

test('page loads count once and live refreshes only read the shared total', async t => {
  const origin = 'https://xp.rudiemeant.com'
  const url = origin + '/api/visits'
  let total = 9
  const upstream = t.mock.method(globalThis, 'fetch', async url => {
    if (url.includes('/hit/')) total++
    else assert.ok(url.includes('/get/'))
    return Response.json({ value: total })
  })
  const load = () => onRequestPost({ request: new Request(url, { method:'POST', headers:{ Origin:origin } }) })
  const refresh = () => onRequestGet({ request: new Request(url) })
  assert.equal((await onRequestGet({ request: new Request('https://example.org/api/visits') })).status, 403)
  assert.equal(upstream.mock.callCount(), 0)
  assert.deepEqual(await (await load()).json(), { visits:10 })
  total = 15
  const current = await refresh()
  assert.equal(current.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await current.json(), { visits:15 })
  assert.deepEqual(await (await load()).json(), { visits:16 })
  assert.equal(upstream.mock.callCount(), 3)
})

test('only gallery assets are in the upload folder', () => {
  const allowed = ['_headers', '_routes.json', 'badge.svg', 'disc.svg', 'gallery.js',
    'gallery.json', 'gifs', 'index.html', 'sources.csv', 'style.css']
  assert.deepEqual(readdirSync('public').sort(), allowed)
  assert.doesNotMatch(manifest, /[\w.+-]+@[\w.-]+\.[a-z]{2,}|file:\/\/|\/Users\/|\/home\//i)
  assert.doesNotMatch(manifest, /web\.archive\.org\/web\//i)
})

test('GIFs only contain image data, palettes, frame controls and loop instructions', () => {
  for (const { file } of catalog) {
    const bytes = readFileSync('public/' + file)
    const palette = flag => flag & 128 ? 6 << (flag & 7) : 0
    let i = 13 + palette(bytes[10])
    while (i < bytes.length && bytes[i] !== 0x3b) {
      if (bytes[i] === 0x2c) {
        i += 11 + palette(bytes[i + 9])
      } else {
        assert.equal(bytes[i], 0x21, file)
        if (bytes[i+1] === 0xff) {
          assert.match(bytes.toString('ascii',i+3,i+14), /^(NETSCAPE2\.0|ANIMEXTS1\.0)$/, file)
        } else assert.equal(bytes[i+1], 0xf9, file)
        i += 2
      }
      while (bytes[i]) i += 1 + bytes[i]
      i += 1
    }
    assert.equal(i, bytes.length - 1, file)
  }
})
