import { clamp, rad, dot, direction, equatorial } from './astronomy.js'

export const smooth = (x, a = 0, b = 1) => {
  const u = clamp((x - a) / (b - a), 0, 1)
  return u * u * (3 - 2 * u)
}
export const frame = (lat, lon) => [equatorial(lon + 90, 0), equatorial(lon, lat + 90), equatorial(lon, lat)]
export function layout(w, h, zoom, t) {
  const small = (w < 740 || w / h < 0.94) && !(h <= 530 && w > h)
  const baseR = small ? Math.min(w * 0.418, h * 0.235) : Math.min(w * 0.281, h * 0.397)
  const cy = small ? h * 0.105 + baseR : h * 0.502
  const cx = small ? w * 0.5 : w * 0.657
  const f = Math.max(baseR * 2.95, h * 0.8)
  const d0 = Math.hypot(1, f / (baseR * zoom))
  const d = 1 + (d0 - 1) * Math.exp(-5.8 * smooth(t, 0.145, 0.955))
  const center = smooth(t, 0, 0.39)
  return {
    x: cx + (w * 0.5 - cx) * center,
    y: cy + (h * 0.5 - cy) * center,
    f,
    d,
    r: f / Math.sqrt(d * d - 1),
    small,
  }
}
export function pinPoint(view, place, g) {
  const [a, b, c] = frame(view.lat, view.lon),
    v = equatorial(place.lon, place.lat)
  const z = dot(v, c),
    k = g.f / (g.d - z)
  return { x: g.x + k * dot(v, a), y: g.y - k * dot(v, b), visible: z > 1 / g.d }
}
export function pick(view, g, x, y) {
  const u = (x - g.x) / g.f,
    v = (g.y - y) / g.f,
    q = u * u + v * v
  const disc = 1 - (g.d * g.d - 1) * q
  if (disc < 0) return null
  const s = (g.d - Math.sqrt(disc)) / (1 + q)
  const [a, b, c] = frame(view.lat, view.lon)
  const n = c.map((z, i) => a[i] * u * s + b[i] * v * s + z * (g.d - s))
  return { lat: Math.asin(clamp(n[2], -1, 1)) / rad, lon: Math.atan2(n[1], n[0]) / rad }
}
export function camera(w, h, az, alt, fov) {
  return {
    right: direction(az + 90, 0),
    up: direction(az, alt + 90),
    forward: direction(az, alt),
    f: (0.5 * h) / Math.tan(fov * rad * 0.5),
    w,
    h,
  }
}
export function project(c, v) {
  const z = dot(c.forward, v)
  if (z <= 0.015) return null
  return { x: c.w * 0.5 + (dot(c.right, v) * c.f) / z, y: c.h * 0.5 - (dot(c.up, v) * c.f) / z, z }
}
