const $ = id => document.getElementById(id)
const viewer = $('viewer')
const site = 'Windows XP GIFs'
const perDisc = 36
const sets = new Map()
let collection = 'All GIFs', page = 0, list = [], at = -1
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
const seconds = item => Number(item.video.split('=')[1])
const stamp = item => Math.floor(seconds(item) / 60) + ':' + String(seconds(item) % 60).padStart(2, '0')
const notes = {
  'Period sources': 'Disc files and GeoCities captures through 2009',
  'Other copies': 'Original GIF dates uncertain, including later reposts',
  'Later conversions': 'Classic animations exported to GIF later',
  'Redlyne’s video': 'Open a GIF for its timestamp',
  'New finds': 'Latest additions to the collection'
}

function addSet(group, key, rows) {
  sets.set(key, rows)
  const btn = document.createElement('button')
  btn.className = 'tab'
  btn.dataset.key = key
  btn.textContent = key
  if (key === 'New finds') btn.append(Object.assign(document.createElement('b'), { className:'new', textContent:'NEW!' }))
  btn.append(Object.assign(document.createElement('span'), { textContent: rows.length }))
  btn.onclick = () => choose(key)
  $(group).append(btn)
  $('mobile').add(new Option(key + ' (' + rows.length + ')', key))
}

function choose(key) {
  collection = key
  $('mobile').value = key
  $('search').value = ''
  page = 0
  render()
}

function render(scroll = true) {
  if (scroll) window.scrollTo(0, 0)
  const terms = $('search').value.toLowerCase().trim().split(/\s+/)
  list = sets.get(collection).filter(x => terms.every(term =>
    [x.title, x.category, x.origin, x.provenance, x.file].join(' ').toLowerCase().includes(term)))
  const start = page * perDisc
  const pages = Math.ceil(list.length / perDisc)
  document.body.classList.toggle('paused', paused)
  $('motion').textContent = paused ? 'Play GIFs' : 'Pause GIFs'
  $('heading').textContent = collection
  $('status').textContent = list.length ? (start + 1) + '–' + Math.min(start + perDisc, list.length) +
    ' of ' + list.length + ' GIFs' + (notes[collection] ? '  ·  ' + notes[collection] : '') : '0 GIFs'
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === collection)))
  document.querySelectorAll('nav').forEach(el => {
    el.hidden = pages <= 1
    el.querySelector('.prev').disabled = page === 0
    el.querySelector('.next').disabled = page >= pages - 1
    el.querySelector('.page').textContent = 'Disc ' + (page + 1) + ' of ' + pages
  })
  $('empty').hidden = list.length > 0
  $('lucky').disabled = !list.length
  $('grid').replaceChildren(...list.slice(start, start + perDisc).map((x, i) => tile(x, start + i)))
}

function picture(x, still, alt = '') {
  const img = new Image()
  img.alt = alt
  if (!alt && !still) img.loading = 'lazy'
  if (!still) {
    img.src = '/' + x.file
    return img
  }
  const c = document.createElement('canvas')
  c.width = x.width
  c.height = x.height
  if (alt) {
    c.setAttribute('role', 'img')
    c.setAttribute('aria-label', alt)
  }
  img.onload = () => c.getContext('2d').drawImage(img, 0, 0)
  img.src = '/' + x.file
  return c
}

function tile(x, index) {
  const btn = document.createElement('button')
  const preview = document.createElement('span')
  btn.className = 'tile'
  preview.className = 'preview'
  preview.append(picture(x, paused))
  if (x.video) preview.append(Object.assign(document.createElement('em'), { textContent: stamp(x) }))
  btn.append(preview, Object.assign(document.createElement('span'), { textContent: x.title }),
    Object.assign(document.createElement('small'), { textContent: x.width + ' × ' + x.height + '  ·  ' + x.frames + ' frames' }))
  btn.onclick = () => show(index)
  return btn
}

function permalink(x) {
  const url = new URL('/', location.origin)
  url.searchParams.set('gif', x.id)
  return url.href
}

function showPicture(x, still) {
  $('large').replaceChildren(picture(x, still, x.title))
  $('toggleGif').textContent = still ? 'Play' : 'Pause'
  $('toggleGif').onclick = () => showPicture(x, !still)
}

function show(index, fromHistory = false) {
  at = (index + list.length) % list.length
  const x = list[at]
  if (!fromHistory) {
    if (viewer.open) history.replaceState(history.state, '', permalink(x))
    else history.pushState({ preview: true }, '', permalink(x))
  }
  document.title = x.title + ' — ' + site
  $('title').textContent = x.title
  showPicture(x, paused)
  $('info').textContent = x.width + ' × ' + x.height + ' px  ·  ' + x.frames + ' frames  ·  ' + Math.max(1, Math.round(x.bytes / 1024)) + ' KB'
  $('history').textContent = x.provenance + ' • ' + x.dating_note
  $('source').textContent = x.origin + ' ↗'
  $('source').href = x.source_page
  $('moment').hidden = !x.video
  if (x.video) {
    $('moment').textContent = ' · Redlyne at ' + stamp(x) + ' ↗'
    $('moment').href = x.video
  }
  $('save').href = '/' + x.file
  $('save').download = x.id + '.gif'
  $('before').disabled = $('after').disabled = list.length === 1
  viewer.querySelector('.feedback').textContent = ''
  if (!viewer.open) viewer.showModal()
}

function fromAddress() {
  const id = new URLSearchParams(location.search).get('gif')
  if (!id) {
    viewer.close()
    return
  }
  if (!list.some(x => x.id === id)) choose('All GIFs')
  const pos = list.findIndex(x => x.id === id)
  if (pos >= 0) show(pos, true)
  else {
    history.replaceState(null, '', '/')
    $('status').textContent = 'That GIF could not be found. Browse the collection below.'
  }
}

function feedback(dialog, message) {
  dialog.querySelector('.feedback').textContent = message
}
async function copyText(dialog, value, message) {
  try {
    await navigator.clipboard.writeText(value)
    feedback(dialog, message)
  } catch {
    const input = document.createElement('textarea')
    input.value = value
    input.readOnly = true
    input.setAttribute('aria-label', 'Copy manually')
    dialog.querySelector('.feedback').replaceChildren('Copy the selection manually ', input)
    input.focus()
    input.select()
  }
}

async function copyGif() {
  const url = $('save').href
  const html = Object.assign(new Image(), { src:url, alt:list[at].title }).outerHTML
  feedback(viewer, 'Copying…')
  try {
    const types = { 'text/plain': new Blob([url], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) }
    const format = ['image/gif', 'web image/gif'].find(t => ClipboardItem.supports?.(t))
    if (format) {
      const res = await fetch(url, { cache:'force-cache' })
      if (!res.ok) throw new Error('GIF unavailable')
      types[format] = await res.blob()
    }
    const write = () => Promise.race([
      navigator.clipboard.write([new ClipboardItem(types)]),
      new Promise((_, reject) => setTimeout(reject, 1800))
    ])
    try { await write() } catch (err) {
      if (!format) throw err
      delete types[format]
      await write()
    }
    feedback(viewer, 'Copied the animation for rich text. Plain text pastes the direct GIF link.')
  } catch {
    await copyText(viewer, url, 'Your browser copied the direct GIF link. Download saves the GIF.')
  }
}

async function countVisit() {
  const title = $('visits').title
  let pending = false
  async function update(method) {
    if (pending) return
    pending = true
    let visits
    try {
      const response = await fetch('/api/visits', { method, credentials: 'omit', cache: 'no-store' })
      if (!response.ok) throw new Error('Counter unavailable')
      visits = (await response.json()).visits
      if (!Number.isSafeInteger(visits) || visits <= 0) throw new Error('Invalid count')
      $('visitLabel').textContent = 'Visits'
      $('visits').title = title
    } catch {
      if (method === 'GET') return
      $('visitLabel').textContent = 'Your visits'
      $('visits').title = 'Local count in this browser while the public counter is unavailable'
      try {
        visits = Number(localStorage.getItem('local-visits')) + 1
        localStorage.setItem('local-visits', visits)
      } catch { visits = 1 }
    } finally {
      pending = false
    }
    $('digits').textContent = String(visits).padStart(7, '0')
  }

  await update('POST')
  function refresh() {
    if (!document.hidden) update('GET')
  }
  document.addEventListener('visibilitychange', refresh)
  setInterval(refresh, 30_000)
}

async function start() {
  const res = await fetch('/gallery.json')
  if (!res.ok) throw new Error('Catalog unavailable')
  const items = await res.json()
  $('count').textContent = items.length + ' files'
  addSet('sets', 'All GIFs', items)
  addSet('sets', 'New finds', items.filter(x => x.added))
  addSet('sets', 'Redlyne’s video', items.filter(x => x.video).sort((a, b) => seconds(a) - seconds(b)))
  addSet('sets', 'Animation Factory', items.filter(x => x.origin === 'Animation Factory'))
  for (const p of ['Period sources', 'Later conversions', 'Other copies']) addSet('period', p, items.filter(x => x.provenance === p))
  for (const c of [...new Set(items.map(x => x.category))].sort()) addSet('folders', c, items.filter(x => x.category === c))
  $('end').replaceChildren(...Array.from($('pages').children, el => el.cloneNode(true)))
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => {
    page += b.className === 'next' ? 1 : -1
    render()
  }
  $('mobile').onchange = e => choose(e.target.value)
  $('search').oninput = () => { page = 0; render() }
  $('motion').disabled = false
  $('motion').onclick = () => { paused = !paused; render(false) }
  $('paper').onchange = e => document.documentElement.style.setProperty('--paper', e.target.value)
  $('lucky').onclick = () => {
    let index = Math.floor(Math.random() * list.length)
    if (index === at && list.length > 1) index = (index + 1) % list.length
    show(index)
  }
  $('share').onclick = () => copyText(viewer, permalink(list[at]), 'Share link copied.')
  $('copy').onclick = copyGif
  $('before').onclick = () => show(at - 1)
  $('after').onclick = () => show(at + 1)
  viewer.onkeydown = e => {
    if (e.target.tagName === 'TEXTAREA') return
    if (e.key === 'ArrowLeft') show(at - 1)
    if (e.key === 'ArrowRight') show(at + 1)
  }
  viewer.onclose = () => {
    $('large').replaceChildren()
    document.title = site
    if (location.search.includes('gif=')) {
      if (history.state?.preview) history.back()
      else history.replaceState(null, '', '/')
    }
  }
  for (const b of document.querySelectorAll('.close')) b.onclick = () => b.closest('dialog').close()
  $('badge').onclick = () => {
    feedback($('embed'), '')
    $('embed').showModal()
  }
  $('copyCode').onclick = () => copyText($('embed'), $('code').value, 'Button HTML copied.')
  $('code').onclick = () => $('code').select()
  choose(location.hash === '#new' ? 'New finds' : 'All GIFs')
  window.onpopstate = fromAddress
  fromAddress()
  countVisit()
}

start().catch(() => { $('status').textContent = 'Couldn’t load the gallery. Please refresh to try again.' })
