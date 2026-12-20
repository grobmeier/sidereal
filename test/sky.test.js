import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  nightFor,
  tonight,
  local,
  nextNight,
  skyRotation,
  equatorial,
  localVector,
  horizontal,
  body,
  day,
  direction,
  mod,
} from '../src/astronomy.js'
import { camera, project, pinPoint, layout, pick } from '../src/projection.js'
import stars from '../public/assets/stars.json' with { type: 'json' }
import figures from '../public/assets/figures.json' with { type: 'json' }

const munich = { lat: 48.13743, lon: 11.57549, zone: 'Europe/Berlin' }
const sydney = { lat: -33.86785, lon: 151.20732, zone: 'Australia/Sydney' }
const tromso = { lat: 69.65, lon: 18.96, zone: 'Europe/Oslo' }
const instant = Date.parse('2026-12-20T21:00:00Z')
function position(name, date, site) {
  const row = stars.find((row) => row[5] === name)
  if (!row) return body(name, date, site)
  return horizontal(localVector(skyRotation(date, site), equatorial(row[1], row[2])))
}
function near(actual, expected, tol = 0.02) {
  assert.ok(Math.abs(actual - expected) < tol, actual + ' differs from ' + expected + ' by at least ' + tol)
}
// Independent checks with PyEphem 4.2.1, pressure zero, elevation zero, UTC.
for (const [site, values] of [
  [
    munich,
    [
      [40.56033, 134.48619],
      [13.46014, 135.33531],
      [48.74889, 359.85592],
      [-59.55105, 137.89323],
      [59.60416, 210.32273],
      [7.67266, 78.50721],
    ],
  ],
  [
    sydney,
    [
      [-17.8029, 266.99923],
      [5.97761, 253.81311],
      [-34.3947, 359.60768],
      [60.13169, 187.80425],
      [-65.08248, 245.87711],
      [25.47395, 308.91815],
    ],
  ],
]) {
  for (const [i, name] of ['Betelgeuse', 'Sirius', 'Polaris', 'Acrux', 'Moon', 'Jupiter'].entries()) {
    test(site.zone + ' ' + name + ' agrees with PyEphem', () => {
      const v = position(name, instant, site)
      near(v.alt, values[i][0])
      near(v.az, values[i][1])
    })
  }
}
test('Sirius crosses the geometric horizon in the expected direction', () => {
  for (const [place, t, sign] of [
    [munich, '2026-12-21T19:17:05Z', 1],
    [munich, '2026-12-21T04:42:27Z', -1],
    [sydney, '2026-12-21T07:55:17Z', 1],
    [sydney, '2026-12-20T21:30:15Z', -1],
  ]) {
    const ms = Date.parse(t)
    assert.ok(position('Sirius', ms - 90000, place).alt * sign < 0, t)
    assert.ok(position('Sirius', ms + 90000, place).alt * sign > 0, t)
  }
})
test('Munich sunset and sunrise agree within a minute', () => {
  const n = nightFor('2026-12-20', munich)
  near(n.start, Date.parse('2026-12-20T15:21:50Z'), 60000)
  near(n.end, Date.parse('2026-12-21T07:01:12Z'), 60000)
})
test('midnight stays in the same night and daytime selects the following evening', () => {
  assert.equal(tonight(Date.parse('2026-12-21T02:00:00Z'), munich).date, '2026-12-20')
  assert.equal(tonight(Date.parse('2026-12-21T12:00:00Z'), munich).date, '2026-12-21')
})
test('both daylight saving changes preserve continuous sky motion', () => {
  for (const [date, jump] of [
    ['2026-03-29', 60],
    ['2026-10-25', -60],
  ]) {
    const t = Date.parse(date + 'T01:00:00Z')
    const n = tonight(t, munich)
    assert.ok(n.start < t && t < n.end)
    assert.equal(local(t, munich).offset - local(t - 1000, munich).offset, jump)
    near(position('Sirius', t, munich).alt, position('Sirius', t - 1000, munich).alt, 0.005)
  }
})
test('polar day skips to a real sunset and polar winter permits 24 hours', () => {
  const summer = nightFor('2026-06-21', tromso)
  assert.equal(summer.polar, 'light')
  const after = nextNight(summer, tromso)
  near(after.start, summer.next, 1000)
  assert.ok(after.end > after.start)
  const winter = nightFor('2026-12-21', tromso)
  assert.equal(winter.polar, 'dark')
  assert.equal(winter.end - winter.start, day)
})
test('all constellation paths point to catalogue stars', () => {
  const ids = new Set(stars.map((s) => s[0]))
  assert.equal(Object.keys(figures).length, 88)
  for (const [, , lines] of Object.values(figures)) {
    for (const id of lines.flat()) assert.ok(ids.has(id), String(id))
  }
})
test('globe pin and pick are inverse operations at different zoom levels', () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    for (const z of [0.58, 1, 2.5, 5]) {
      const g = layout(w, h, z, 0)
      for (const place of [munich, sydney, { lat: 71, lon: 179 }]) {
        const view = { lat: place.lat - 6, lon: place.lon + 8 }
        const p = pinPoint(view, place, g)
        assert.ok(p.visible)
        const found = pick(view, g, p.x, p.y)
        near(found.lat, place.lat, 0.00001)
        near(found.lon, place.lon, 0.00001)
        assert.equal(pick(view, g, g.x + g.r + 2, g.y), null)
      }
    }
  }
})
test('sky projection centres the target, points east to the right of north and clips the rear', () => {
  for (const angle of [0, 90, 158, 240]) {
    const c = camera(1440, 900, angle, 23, 75)
    const p = project(c, direction(angle, 23))
    near(p.x, 720)
    near(p.y, 450)
    assert.ok(project(c, direction(mod(angle + 10), 23)).x > 720)
    assert.equal(project(c, direction(mod(angle + 180), -23)), null)
  }
})
