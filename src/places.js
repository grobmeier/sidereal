import cities from '../public/assets/cities.json'
import tzLookup from 'tz-lookup'
import { rad, delta } from './astronomy.js'

const regions = new Intl.DisplayNames(['en'], { type: 'region' })
const country = (code) => (code ? regions.of(code) : 'Selected point')
// Browser time-zone databases differ, especially for recently created zones.
function supported(zone) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return zone
  } catch {
    return 'UTC'
  }
}
const place = ([name, code, lat, lon, zone]) => ({
  name,
  country: country(code),
  lat,
  lon,
  zone: supported(zone),
})
const strip = (name) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
const keys = cities.map((c) => strip(c[0]))
const featured = ['Munich', 'Sydney', 'Reykjavík', 'Tokyo', 'New York City', 'Cape Town', 'Ushuaia']
  .map((name) => cities.find((c) => c[0] === name))
  .filter(Boolean)
export const initialPlace = place(featured[0])
export const coords = (p) =>
  Math.abs(p.lat).toFixed(2) +
  '° ' +
  (p.lat < 0 ? 'S' : 'N') +
  '   ' +
  Math.abs(p.lon).toFixed(2) +
  '° ' +
  (p.lon < 0 ? 'W' : 'E')
export function atPoint(lat, lon) {
  let nearest = null,
    dist = Infinity
  const factor = Math.cos(lat * rad)
  for (const city of cities) {
    const y = city[2] - lat
    if (Math.abs(y) > 3) continue
    const x = delta(lon, city[3]) * factor
    const d = x * x + y * y
    if (d < dist) {
      dist = d
      nearest = city
    }
  }
  let zone = tzLookup(lat, lon)
  if (zone.startsWith('Etc/') || zone === 'Factory') zone = 'UTC'
  const name = dist < 0.012 ? nearest[0] : dist < 0.36 ? 'Near ' + nearest[0] : 'Custom pin'
  return { lat, lon, name, country: dist < 0.36 ? country(nearest[1]) : 'Earth', zone: supported(zone) }
}
export function places(text) {
  let q = strip(text.trim())
  if (!q) return featured.map(place)
  if (q === 'munchen' || q === 'muenchen') q = 'munich'
  const match = q.match(/^([+-]?\d+(?:\.\d+)?)\s*[, ]\s*([+-]?\d+(?:\.\d+)?)$/)
  if (match) {
    const lat = +match[1],
      lon = +match[2]
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [atPoint(lat, lon)] : []
  }
  const exact = [],
    prefix = [],
    partial = []
  keys.forEach((s, i) => {
    if (s === q) exact.push(cities[i])
    else if (s.startsWith(q)) prefix.push(cities[i])
    else if (s.includes(q)) partial.push(cities[i])
  })
  return [...exact, ...prefix, ...partial].slice(0, 40).map(place)
}
