import { DateTime } from 'luxon'
import {
  Rotation_EQJ_HOR,
  Observer,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  SearchRiseSet,
} from 'astronomy-engine'

export const rad = Math.PI / 180
export const day = 86400000
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const mod = (x, n = 360) => ((x % n) + n) % n
export const delta = (a, b) => mod(b - a + 180) - 180
export const local = (ms, place) => DateTime.fromMillis(ms, { zone: place.zone, locale: 'en-GB' })
export const observer = (p) => new Observer(p.lat, p.lon, 0)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const equatorial = (ra, dec) => [
  Math.cos(ra * rad) * Math.cos(dec * rad),
  Math.sin(ra * rad) * Math.cos(dec * rad),
  Math.sin(dec * rad),
]
export const direction = (az, alt) => equatorial(-az, alt)
export const compass = (az) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(mod(az) / 45) % 8]
export const horizontal = (v) => ({
  alt: Math.asin(clamp(v[2], -1, 1)) / rad,
  az: mod(Math.atan2(-v[1], v[0]) / rad),
})
export function skyRotation(ms, p) {
  // Column vectors transform equatorial J2000 to local north, west, zenith.
  const columns = Rotation_EQJ_HOR(new Date(ms), observer(p)).rot
  return [0, 1, 2].map((i) => columns.map((c) => c[i]))
}
export function localVector(rot, v) {
  return [dot(rot[0], v), dot(rot[1], v), dot(rot[2], v)]
}
export function body(name, ms, p) {
  const time = new Date(ms),
    obs = observer(p)
  const eq = Equator(name, time, obs, true, true)
  const hz = Horizon(time, obs, eq.ra, eq.dec)
  return { name, alt: hz.altitude, az: hz.azimuth, v: direction(hz.azimuth, hz.altitude) }
}
export function solarSystem(ms, p) {
  const sun = body('Sun', ms, p)
  const objects = ['Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'].map(
    (name) => {
      const item = body(name, ms, p)
      const light = Illumination(name, new Date(ms))
      return {
        ...item,
        mag: light.mag,
        phase: light.phase_fraction,
        kind: name === 'Moon' ? 'Moon' : 'Planet',
      }
    },
  )
  const phase = MoonPhase(new Date(ms))
  return { sun, objects, phase }
}
export function phaseName(angle) {
  return [
    'New moon',
    'Waxing crescent',
    'First quarter',
    'Waxing gibbous',
    'Full moon',
    'Waning gibbous',
    'Last quarter',
    'Waning crescent',
  ][Math.round(angle / 45) % 8]
}
function event(p, ms, direction, limit = 1.05) {
  return SearchRiseSet('Sun', observer(p), direction, new Date(ms), limit)?.date.getTime()
}
// The selected date identifies the evening. Durations use elapsed UTC, including on DST nights.
export function nightFor(date, p) {
  const midday = DateTime.fromISO(date, { zone: p.zone }).set({ hour: 12 }).toMillis()
  const start = event(p, midday, -1, 1)
  if (start !== undefined) {
    const rise = event(p, start, 1, 1)
    return { start, end: rise ?? start + day, date, polar: rise ? '' : 'dark' }
  }
  const end = midday + day
  const rise = event(p, midday, 1, 1)
  if (body('Sun', midday, p).alt < -0.83)
    return { start: midday, end: rise ?? end, date, polar: rise ? '' : 'dark' }
  return { start: midday, end, date, polar: 'light', next: event(p, midday, -1, 370) }
}
export function tonight(ms, p) {
  const now = local(ms, p)
  const previous = nightFor(now.minus({ days: 1 }).toISODate(), p)
  return previous.start <= ms && previous.end > ms && previous.polar !== 'light'
    ? previous
    : nightFor(now.toISODate(), p)
}
export function entryTime(night, ms) {
  if (ms >= night.start && ms < night.end) return ms
  // For a future or past evening, allow twilight to fade before arrival.
  return night.start + Math.min(90 * 60000, (night.end - night.start) * 0.36)
}
export function nextNight(n, p) {
  if (n.polar === 'light' && n.next)
    return nightFor(
      local(n.next - 1000, p)
        .minus({ hours: 12 })
        .toISODate(),
      p,
    )
  return nightFor(DateTime.fromISO(n.date, { zone: p.zone }).plus({ days: 1 }).toISODate(), p)
}
