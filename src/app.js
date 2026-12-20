import { DateTime } from 'luxon'
import {
  tonight,
  nightFor,
  nextNight,
  entryTime,
  local,
  mod,
  delta,
  clamp,
  skyRotation,
  solarSystem,
  phaseName,
  compass,
} from './astronomy.js'
import { initialPlace, atPoint, coords, places } from './places.js'
import { makeWorld } from './world.js'
import { layout, pinPoint, pick, camera, smooth } from './projection.js'
import { drawSky, lunarPath, coordinates, findThings, groupName, arrival, targetAt } from './sky.js'
import { icon, addIcons } from './icons.js'
import { toggleSound, soundScene, flightMusic } from './audio.js'

const $ = (id) => document.getElementById(id)
const on = (id, fn) => $(id).addEventListener('click', fn)
const txt = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text
}
const pressed = (id, b) => $(id).setAttribute('aria-pressed', String(b))
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const canvas = $('stars'),
  ctx = canvas.getContext('2d')
const settings = { lines: true, names: true, trails: false }
const view = { lat: 30, lon: 15, zoom: 1, place: initialPlace }
let world,
  w,
  h,
  dpr,
  globe,
  progress = 0,
  mode = 'earth',
  flight = null,
  tween = null,
  dirty = true
let az = 180,
  alt = 23,
  fov = 75,
  ms = 0,
  night,
  rot,
  solar,
  lastSystem = -Infinity
let selected = null,
  hover = null,
  hit = [],
  playing = false,
  rate = 0,
  lastTick = 0,
  sessionSound = false
let toastTimer,
  manualDate = false,
  geoTicket = 0
const timeLabel = (t) => local(t, view.place).toFormat('HH:mm')
const zoneLabel = (t) => {
  const dt = local(t, view.place)
  return dt.offsetNameShort.replace('GMT', 'UTC')
}
function notify(text) {
  clearTimeout(toastTimer)
  txt('notice', text)
  $('notice').hidden = false
  toastTimer = setTimeout(() => ($('notice').hidden = true), 3200)
}
function updateSite() {
  const p = view.place
  txt('city', p.name)
  txt('country', p.country)
  txt('coordinate', coords(p))
  txt('tag', p.name)
  $('city').className = p.name.length > 13 ? 'long' : p.name.length > 7 ? 'medium' : ''
  $('site').querySelector('span').textContent = p.name
  $('choose').setAttribute('aria-label', 'Choose location, ' + p.name + ', ' + p.country)
  $('set').querySelector('i').textContent = (night.polar === 'dark' ? 'Start ' : '') + timeLabel(night.start)
  $('rise').querySelector('i').textContent = (night.polar === 'dark' ? 'End ' : '') + timeLabel(night.end)
  $('enter').querySelector('span').textContent =
    night.polar === 'light' ? 'Find next sunset' : 'Explore night sky'
  const today = local(Date.now(), p)
  txt(
    'timeNote',
    night.polar === 'light'
      ? 'No sunset on this date.'
      : night.polar === 'dark'
        ? 'Extended darkness · 24-hour view'
        : !manualDate && night.start > Date.now() && today.toISODate() === night.date
          ? 'Daylight now · Previewing tonight'
          : '',
  )
}
function moonBadge() {
  const g = $('moon').getContext('2d')
  g.clearRect(0, 0, 96, 96)
  g.save()
  g.translate(48, 48)
  g.rotate(-0.43)
  g.beginPath()
  g.arc(0, 0, 41, 0, Math.PI * 2)
  g.clip()
  g.fillStyle = '#2e384c'
  g.fillRect(-42, -42, 84, 84)
  if (solar.phase >= 180) g.scale(-1, 1)
  lunarPath(g, 41, solar.objects[0].phase)
  g.fillStyle = '#efdfbf'
  g.fill()
  for (let j = 0; j < 90; j++) {
    g.fillStyle = 'rgba(10,21,39,' + (0.03 + 0.09 * Math.sin(j) ** 2) + ')'
    g.beginPath()
    g.arc(36 * Math.sin(32 * j), 40 * Math.cos(21 * j), 2 + 7 * Math.cos(j) ** 4, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
  txt('phase', phaseName(solar.phase))
  txt('illumination', Math.round(solar.objects[0].phase * 100) + '% illuminated')
}
function setTime(value, force = false) {
  ms = clamp(value, night.start, night.end)
  const p = view.place
  rot = skyRotation(ms, p)
  if (force || Math.abs(lastSystem - ms) >= (playing ? 12000 : 1000) || ms === night.end) {
    solar = solarSystem(ms, p)
    lastSystem = ms
    if (selected && !selected.eq) selected = solar.objects.find((x) => x.name === selected.name) || null
    if (hover && !hover.eq) hover = null
  }
  const dt = local(ms, p)
  txt('evening', dt.toFormat('ccc, d LLL yyyy'))
  txt('localTime', timeLabel(ms) + ' ' + zoneLabel(ms))
  txt('hour', dt.toFormat('HH:mm'))
  txt('day', dt.toFormat('d LLL') + ' · ' + zoneLabel(ms))
  const fraction = (ms - night.start) / (night.end - night.start)
  $('slider').value = Math.round(fraction * 10000)
  $('slider').style.setProperty('--amount', fraction * 100 + '%')
  $('slider').setAttribute('aria-valuetext', dt.toFormat('d LLL HH:mm ZZZZ'))
  if (mode === 'earth' || force) moonBadge()
  dirty = true
}
function changeNight(n, instant) {
  $('notice').hidden = true
  pause()
  night = n
  clearSelection()
  setTime(instant ?? entryTime(n, Date.now()), true)
  updateSite()
}
function orbitHome() {
  const { lat, lon } = view.place
  return { lat: lat * 0.66, lon: lon + 5, zoom: 1 }
}
function moveTo(goal) {
  const atSky = mode === 'sky'
  const from = atSky ? { az, alt, fov } : { lon: view.lon, lat: view.lat, zoom: view.zoom }
  const a = atSky ? 'az' : 'lon'
  const dest = { ...from, ...goal }
  dest[a] = from[a] + delta(from[a], dest[a])
  tween = { from, dest, start: performance.now(), atSky }
  dirty = true
}
function choosePlace(p, recenter = true) {
  const date = night.date
  const pickedTime = local(ms, view.place).toISO({ includeOffset: false })
  view.place = p
  const n = manualDate ? nightFor(date, p) : tonight(Date.now(), p)
  const instant = DateTime.fromISO(pickedTime, { zone: p.zone }).toMillis()
  changeNight(n, manualDate && instant >= n.start && instant <= n.end ? instant : undefined)
  if (mode === 'earth' && recenter) moveTo(orbitHome())
  if (mode === 'sky') {
    if (n.polar === 'light') showEarth()
    else moveTo({ az: arrival(rot, p.lat), alt: 23, fov: defaultFov() })
  }
}
function resize() {
  w = innerWidth
  h = innerHeight
  dpr = Math.min(devicePixelRatio, 2, Math.sqrt(4e6 / (w * h)))
  canvas.width = w * dpr
  canvas.height = h * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  world.resize(w, h, dpr)
  dirty = true
}
function defaultFov() {
  return w / h < 0.94 ? 89 : 74
}
function setMode(m) {
  $('notice').hidden = true
  mode = m
  soundScene(m === 'sky')
  document.body.dataset.view = m
  document.querySelector('.earthView').inert = m !== 'earth'
  document.querySelector('.skyView').inert = m !== 'sky'
  document.querySelector('header').inert = m === 'flight'
  document.querySelector('.zoom').inert = m === 'flight'
  pressed('earth', m === 'earth')
  pressed('sky', m === 'sky')
  canvas.setAttribute(
    'aria-label',
    m === 'sky'
      ? 'Night sky. Use arrow keys to look around or Find in sky to locate an object.'
      : 'Globe. Drag to turn or select a place by name.',
  )
  dirty = true
}
function showEarth() {
  flight = null
  tween = null
  progress = 0
  pause()
  clearSelection()
  Object.assign(view, orbitHome())
  setMode('earth')
  moonBadge()
  updateSite()
}
function finish() {
  flight = null
  progress = 1
  setMode('sky')
  canvas.focus({ preventScroll: true })
}
function fly() {
  if (mode !== 'earth') return
  if (night.polar === 'light') {
    const n = nextNight(night, view.place)
    if (n.polar === 'light') return notify('No sunset found. Choose another date or place.')
    changeNight(n)
    manualDate = true
  }
  tween = null
  az = arrival(rot, view.place.lat)
  alt = 23
  fov = defaultFov()
  if (reduce.matches) return finish()
  flight = { lat: view.lat, lon: view.lon, start: performance.now(), zoom: view.zoom }
  if (sessionSound) flightMusic()
  setMode('flight')
}
function pause() {
  playing = false
  pressed('play', false)
  $('play').innerHTML = icon('play')
}
function play() {
  if (playing) return pause()
  if (ms >= night.end) setTime(night.start, true)
  playing = true
  lastTick = performance.now()
  pressed('play', true)
  $('play').innerHTML = icon('pause')
  rate = +$('speed').value || (night.end - ms) / 30000
}
function clearSelection() {
  selected = null
  hover = null
  $('detail').hidden = true
  dirty = true
}
function focus(item) {
  const q = coordinates(item, rot)
  if (q.alt < 0) return notify('Below the horizon at this time.')
  moveTo({ az: q.az, alt: clamp(q.alt, 8, 90), fov: defaultFov() })
}
function describe() {
  if (!selected) return
  const s = selected,
    { alt: a, az: z } = coordinates(s, rot)
  txt('kind', s.kind)
  txt('object', s.name)
  txt(
    'position',
    (a < 0 ? 'Below horizon · ' : a.toFixed(1) + '° high · ') +
      compass(z) +
      ' ' +
      (Math.round(z) % 360) +
      '°',
  )
  const facts =
    s.kind === 'Star'
      ? [groupName(s.con), 'Magnitude ' + s.mag].filter(Boolean).join(' · ')
      : s.kind === 'Moon'
        ? phaseName(solar.phase) + ' · ' + Math.round(s.phase * 100) + '% lit'
        : s.kind === 'Planet'
          ? 'Magnitude ' + s.mag.toFixed(1)
          : s.byname === s.name
            ? ''
            : s.byname
  txt('facts', facts)
  $('detail').hidden = false
  $('focus').disabled = a < 0
}
function render(now) {
  if (flight) {
    const t = clamp((now - flight.start) / 5100, 0, 1)
    progress = t
    const k = smooth(t, 0, 0.4)
    view.lat = flight.lat + (view.place.lat - flight.lat) * k
    view.lon = flight.lon + delta(flight.lon, view.place.lon) * k
    view.zoom = flight.zoom + (1 - flight.zoom) * k
    if (t === 1) finish()
  }
  if (tween) {
    const k = reduce.matches ? 1 : smooth((now - tween.start) / 850)
    const { from, dest, atSky } = tween
    const lerp = (key) => from[key] + (dest[key] - from[key]) * k
    if (atSky) {
      az = lerp('az')
      alt = lerp('alt')
      fov = lerp('fov')
    } else {
      view.lat = lerp('lat')
      view.lon = lerp('lon')
      view.zoom = lerp('zoom')
    }
    if (k === 1) tween = null
  }
  if (playing) {
    setTime(ms + Math.max(0, now - lastTick) * rate)
    lastTick = now
    if (ms === night.end) {
      pause()
      notify(night.polar ? 'End of the 24-hour interval' : 'Sunrise · Playback stopped')
    }
  }
  globe = layout(w, h, view.zoom, progress)
  if (mode === 'earth') {
    const p = pinPoint(view, view.place, globe)
    const el = $('pin')
    el.hidden = !p.visible
    el.style.left = p.x + 'px'
    el.style.top = p.y + 'px'
    el.classList.toggle('flip', p.x > w - 165)
  }
  const tilt = mode === 'flight' ? -90 + (90 + alt) * smooth(progress, 0.52, 0.94) : alt
  const c = camera(w, h, az, tilt, fov)
  const s = reduce.matches ? 0 : now / 1000
  world.draw(globe, view, c, rot, solar.sun, progress, s, az, alt)
  ctx.clearRect(0, 0, w, h)
  if (progress > 0.69) {
    canvas.style.opacity = smooth(progress, 0.69, 0.92)
    settings.reveal = smooth(progress, 0.84, 1)
    hit = drawSky(ctx, c, rot, solar, settings, selected, hover, s)
    describe()
  } else canvas.style.opacity = 1
  dirty = false
}
let lastFrame = 0
function frame(now) {
  if (
    dirty ||
    flight ||
    playing ||
    tween ||
    (!reduce.matches && now - lastFrame > (mode === 'earth' ? 65 : 105))
  ) {
    render(now)
    lastFrame = now
  }
  requestAnimationFrame(frame)
}

function search(sky) {
  const box = $('searchBox'),
    q = $('query'),
    list = $('list')
  txt('searchTitle', sky ? 'Find in sky' : 'Choose location')
  q.placeholder = sky ? 'Star, planet or constellation' : 'City or latitude, longitude'
  q.value = ''
  $('geo').hidden = sky
  const fill = () => {
    list.replaceChildren()
    const matches = sky ? findThings(q.value, rot, solar) : places(q.value)
    for (const result of matches.slice(0, 60)) {
      const b = document.createElement('button'),
        sub = document.createElement('small')
      b.type = 'button'
      b.textContent = sky ? result.item.name : result.name
      sub.textContent = sky
        ? result.item.kind +
          ' · ' +
          (result.alt < 0 ? 'Below horizon' : Math.round(result.alt) + '° ' + compass(result.az))
        : result.country + ' · ' + coords(result)
      b.append(sub)
      list.append(b)
      b.onclick = () => {
        box.close()
        if (sky) {
          selected = result.item
          hover = null
          focus(selected)
          dirty = true
        } else choosePlace(result)
      }
    }
    if (!matches.length)
      list.textContent = sky ? 'No matching objects.' : 'No results. Try coordinates such as 48.14, 11.58.'
    list.scrollTop = 0
  }
  pause()
  q.oninput = fill
  q.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      list.querySelector('button')?.click()
    }
  }
  fill()
  box.showModal()
  q.focus()
}
function dateDialog() {
  pause()
  const p = view.place,
    dt = local(ms, p)
  const zone = $('zone')
  const zones = new Set([p.zone, 'UTC', ...Intl.supportedValuesOf('timeZone')])
  zone.replaceChildren(...Array.from(zones, (label) => new Option(label, label)))
  zone.value = p.zone
  $('date').value = night.date
  $('time').value = dt.toFormat('HH:mm')
  $('dateBox').showModal()
  dateHint()
}
function preview() {
  const p = { ...view.place, zone: $('zone').value },
    date = $('date').value
  if (!date || !$('date').validity.valid || !$('time').value) return null
  const n = nightFor(date, p)
  let t = DateTime.fromISO(date + 'T' + $('time').value, { zone: p.zone })
  if (t.hour < 12) t = t.plus({ days: 1 })
  return { p, n, t: t.toMillis() }
}
function dateHint() {
  const v = preview()
  if (!v) return txt('dateHint', 'Choose a date between 1900 and 2100.')
  const { p, n, t } = v
  const times = [n.start, n.end].map((x) => local(x, p).toFormat('HH:mm'))
  txt(
    'dateHint',
    n.polar === 'light'
      ? 'The Sun stays above the horizon.'
      : n.polar === 'dark'
        ? 'No sunrise during this interval.'
        : 'Sunset ' +
          times[0] +
          ' · Sunrise ' +
          times[1] +
          '. ' +
          (t < n.start || t > n.end
            ? 'Daylight falls outside this night. The clock will move to the nearest end.'
            : 'Times after midnight use the following date.'),
  )
}
function controls() {
  on('enter', fly)
  on('pin', fly)
  on('sky', fly)
  on('skip', finish)
  on('earth', () => {
    if (mode !== 'earth') showEarth()
    else moveTo(orbitHome())
  })
  on('choose', () => search(false))
  on('site', () => search(false))
  on('look', () => search(true))
  on('info', () => {
    $('guide').showModal()
    pause()
  })
  on('geo', () => {
    if (!navigator.geolocation) {
      $('searchBox').close()
      return notify('Location is unavailable. Search for a city.')
    }
    const ticket = ++geoTicket
    $('geo').disabled = true
    navigator.geolocation.getCurrentPosition(
      ({ coords: p }) => {
        if (ticket !== geoTicket) return
        $('searchBox').close()
        choosePlace(atPoint(p.latitude, p.longitude))
      },
      () => {
        if (ticket === geoTicket) {
          $('searchBox').close()
          notify('Location unavailable. Choose a city or drop a pin.')
        }
      },
      { timeout: 10000 },
    )
  })
  $('searchBox').onclose = () => {
    geoTicket++
    $('geo').disabled = false
  }
  for (const id of ['when', 'clock', 'moment']) on(id, dateDialog)
  $('dateForm').oninput = dateHint
  $('dateForm').onsubmit = (e) => {
    e.preventDefault()
    const v = preview()
    if (!v) return
    manualDate = true
    view.place = v.p
    changeNight(v.n, v.t)
    $('dateBox').close()
    if (mode === 'sky' && night.polar === 'light') showEarth()
  }
  on('today', () => {
    manualDate = false
    changeNight(tonight(Date.now(), view.place))
    $('dateBox').close()
    if (mode === 'sky' && night.polar === 'light') showEarth()
  })
  for (const d of document.querySelectorAll('dialog')) {
    d.querySelector('.close').onclick = () => d.close()
    d.onclick = (e) => {
      if (
        e.target === d &&
        !(
          e.clientX > d.offsetLeft &&
          e.clientX < d.offsetLeft + d.offsetWidth &&
          e.clientY > d.offsetTop &&
          e.clientY < d.offsetTop + d.offsetHeight
        )
      )
        d.close()
    }
  }
  on('sound', async () => {
    $('sound').disabled = true
    try {
      await toggleSound(!sessionSound)
      sessionSound = !sessionSound
      $('sound').innerHTML = icon(sessionSound ? 'sound' : 'mute')
      pressed('sound', sessionSound)
    } catch {
      notify('Audio is unavailable in this browser.')
    } finally {
      $('sound').disabled = false
    }
  })
  $('full').hidden = !document.fullscreenEnabled
  on('full', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('Full screen is unavailable.')
    }
  })
  on('pole', () =>
    moveTo({ az: view.place.lat < 0 ? 180 : 0, alt: Math.abs(view.place.lat), fov: defaultFov() }),
  )
  on('focus', () => focus(selected))
  $('detail').querySelector('.close').onclick = clearSelection
  for (const id of Object.keys(settings))
    on(id, () => {
      settings[id] = !settings[id]
      pressed(id, settings[id])
      dirty = true
      if (id === 'trails') {
        $('pole').hidden = !settings.trails
        if (settings.trails) notify('Star trails · Previous two hours')
      }
    })
  on('play', play)
  on('restart', () => {
    pause()
    setTime(night.start, true)
  })
  on('next', () => {
    manualDate = true
    const n = nextNight(night, view.place)
    changeNight(n, n.start)
    if (n.polar === 'light') showEarth()
  })
  $('speed').onchange = () => {
    if (playing) {
      pause()
      play()
    }
  }
  $('slider').oninput = (e) => {
    pause()
    setTime(night.start + ((night.end - night.start) * e.target.value) / 10000, true)
  }
  on('plus', () => zoom(1.23))
  on('minus', () => zoom(1 / 1.23))
  on('reset', () =>
    mode === 'earth'
      ? moveTo(orbitHome())
      : moveTo({ az: arrival(rot, view.place.lat), alt: 23, fov: defaultFov() }),
  )
}
function zoom(factor) {
  if (flight) return
  tween = null
  if (mode === 'sky') fov = clamp(fov / factor, 20, 105)
  else view.zoom = clamp(view.zoom * factor, 0.58, 5)
  dirty = true
}
function drag(dx, dy) {
  tween = null
  if (mode === 'earth') {
    view.lon = mod(view.lon - (dx / globe.r) * 53 + 180) - 180
    view.lat = clamp(view.lat + (dy / globe.r) * 53, -90, 90)
  } else {
    az = mod(az - (dx / h) * fov)
    alt = clamp(alt + (dy / h) * fov, 0, 90)
  }
  dirty = true
}
const pointers = new Map()
function input() {
  let moved = false,
    start
  const length = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    if (flight || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    start = e
    moved = pointers.size > 1
    tween = null
  }
  canvas.onpointermove = (e) => {
    if (flight) return
    const prev = pointers.get(e.pointerId)
    if (!prev) {
      if (mode === 'sky' && e.pointerType === 'mouse') {
        const s = targetAt(hit, e.x, e.y, false)
        if (hover !== s) {
          hover = s
          dirty = true
        }
        canvas.style.cursor = s ? 'pointer' : 'grab'
      }
      return
    }
    const before = pointers.size === 2 ? length() : 0
    pointers.set(e.pointerId, e)
    if (before) {
      zoom(length() / before)
      return
    }
    if (Math.hypot(e.x - start.x, e.y - start.y) > 4) moved = true
    if (moved) {
      hover = null
      drag(e.x - prev.x, e.y - prev.y)
    }
  }
  canvas.onpointerleave = () => {
    hover = null
    dirty = true
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    moved = true
  }
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId) || moved || flight) return
    if (mode === 'earth') {
      const point = pick(view, globe, e.x, e.y)
      if (point) choosePlace(atPoint(point.lat, point.lon), false)
    } else {
      clearSelection()
      selected = targetAt(hit, e.x, e.y, e.pointerType !== 'mouse')
    }
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY, -150, 150) * 0.002))
  }
  window.addEventListener('keydown', (e) => {
    if (
      document.querySelector('dialog[open]') ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target.matches('input,select')
    )
      return
    if (e.key === 'Escape') {
      if (flight) showEarth()
      else clearSelection()
      return
    }
    if (flight) return
    const directions = { ArrowLeft: [35, 0], ArrowRight: [-35, 0], ArrowUp: [0, 35], ArrowDown: [0, -35] }
    if (directions[e.key]) {
      e.preventDefault()
      drag(...directions[e.key])
    }
    if (e.key === '+' || e.key === '=') zoom(1.2)
    if (e.key === '-') zoom(1 / 1.2)
    if (e.code === 'Space' && mode === 'sky' && !e.target.matches('button')) {
      e.preventDefault()
      play()
    }
  })
}
async function boot() {
  addIcons()
  world = await makeWorld($('world'))
  Object.assign(view, orbitHome())
  resize()
  window.addEventListener('resize', resize)
  changeNight(tonight(Date.now(), view.place))
  controls()
  input()
  setMode('earth')
  frame(performance.now())
  $('loading').hidden = true
}
boot().catch((err) => {
  console.error(err)
  $('loading').querySelector('p').textContent =
    'The sky could not load. Use a browser with WebGL 2 and hardware acceleration enabled.'
})
