import raw from '../public/assets/stars.json'
import figures from '../public/assets/figures.json'
import { rad, clamp, dot, localVector, equatorial, direction, horizontal, compass } from './astronomy.js'
import { project, smooth } from './projection.js'

const palette = ['#abc9ff', '#cee1ff', '#f4f8ff', '#fff1d3', '#ffcc98', '#ffad7d']
const clean = (s) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
export const stars = raw.map(([hip, ra, dec, mag, ci, name, con]) => ({
  name: name || (hip > 0 ? 'HIP ' + hip : 'HYG ' + -hip),
  named: !!name,
  kind: 'Star',
  hip,
  mag,
  con,
  eq: equatorial(ra, dec),
  color: palette[ci < 0 ? 0 : ci < 0.3 ? 1 : ci < 0.65 ? 2 : ci < 0.95 ? 3 : ci < 1.45 ? 4 : 5],
}))
const byId = new Map(stars.map((s) => [s.hip, s]))
export const groups = Object.entries(figures).map(([id, [name, byname, lines]]) => {
  const members = [...new Set(lines.flat())].map((i) => byId.get(i))
  const center = members.reduce((a, s) => a.map((v, i) => v + s.eq[i]), [0, 0, 0])
  return {
    id,
    name,
    kind: 'Constellation',
    byname,
    members,
    lines: lines.map((line) => line.map((i) => byId.get(i))),
    eq: center.map((x) => x / Math.hypot(...center)),
  }
})
export const groupName = (id) => figures[id]?.[0] ?? ''
export function coordinates(item, rot) {
  return item.eq ? horizontal(localVector(rot, item.eq)) : item
}
export function findThings(q, rot, solar) {
  q = clean(q.trim())
  const choices = [
    ...solar.objects,
    ...groups,
    ...stars.filter((s) => s.named || q.startsWith('hip ') || q.startsWith('hyg ')),
  ]
  return choices
    .filter((s) => clean(s.name + ' ' + (s.byname || '')).includes(q))
    .map((s) => ({ item: s, ...coordinates(s, rot) }))
    .filter((r) => q || r.alt > 0)
    .sort((a, b) =>
      q
        ? Number(b.item.name.toLowerCase().startsWith(q)) - Number(a.item.name.toLowerCase().startsWith(q))
        : Number(!b.item.eq) - Number(!a.item.eq) || b.alt - a.alt,
    )
}
export function arrival(rot, lat) {
  const featured =
    lat < 0
      ? ['Cru', 'Sco', 'Ori', 'Car', 'Cen', 'Sgr', 'Cyg']
      : ['Ori', 'Cyg', 'Sco', 'Tau', 'UMa', 'Cas', 'Leo', 'Aql']
  for (const id of featured) {
    const t = coordinates(
      groups.find((g) => g.id === id),
      rot,
    )
    if (t.alt >= 11 && t.alt < 56) return t.az
  }
  return lat < 0 ? 0 : 180
}
function halo(ctx, x, y, r, color, intensity) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.24, color + '62')
  g.addColorStop(1, color + '00')
  ctx.globalAlpha = intensity
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}
function disk(ctx, x, y, r, color, alpha = 1) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}
export function lunarPath(ctx, r, fraction) {
  ctx.beginPath()
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2)
  for (let i = 0; i <= 40; i++)
    ctx.lineTo((1 - 2 * fraction) * r * Math.sin((Math.PI * i) / 40), r * Math.cos((Math.PI * i) / 40))
  ctx.closePath()
}
function moon(ctx, p, obj, c, sun) {
  const r = clamp(0.013 * c.f, 9, 38)
  const { x, y } = p
  halo(ctx, x, y, r * 9, '#bbcfff', 0.11 + 0.31 * obj.phase)
  halo(ctx, x, y, r * 2, '#edeaff', 0.38 * obj.phase)
  disk(ctx, x, y, r, '#505973', 0.94)
  ctx.save()
  ctx.translate(x, y)
  const kx = dot(sun.v, c.right) - (dot(sun.v, c.forward) * (x - c.w / 2)) / c.f
  const ky = -dot(sun.v, c.up) - (dot(sun.v, c.forward) * (y - c.h / 2)) / c.f
  ctx.rotate(Math.atan2(ky, kx))
  lunarPath(ctx, r, obj.phase)
  ctx.clip()
  disk(ctx, 0, 0, r, '#fff6df')
  for (let j = 0; j < 20; j++)
    disk(
      ctx,
      Math.sin(j * 3.4) * r * 0.69,
      Math.cos(j * 2.7) * r * 0.67,
      r * (0.07 + 0.11 * Math.sin(j) ** 2),
      '#867a76',
      0.13,
    )
  ctx.restore()
}
const visible = (p, c, pad = 0) => p && p.x >= -pad && p.y >= -pad && p.x <= c.w + pad && p.y <= c.h + pad
function label(ctx, text, p, color, size, alpha = 1, spaced = false) {
  ctx.font = (spaced ? '600 ' : '500 ') + size + 'px Manrope, sans-serif'
  ctx.letterSpacing = spaced ? '2px' : '.4px'
  ctx.textAlign = 'center'
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.shadowColor = '#03081c'
  ctx.shadowBlur = 5
  ctx.fillText(text, p.x, p.y)
  ctx.shadowBlur = 0
}
function segment(ctx, c, a, b) {
  // Clip in three dimensions before projecting. The endpoints use the same local vectors as the stars.
  let lo = 0,
    hi = 1
  for (const [x, y] of [
    [a[2], b[2]],
    [dot(a, c.forward) - 0.02, dot(b, c.forward) - 0.02],
  ]) {
    if (x <= 0 && y <= 0) return
    if (x <= 0) lo = Math.max(lo, x / (x - y))
    if (y <= 0) hi = Math.min(hi, x / (x - y))
  }
  if (lo >= hi) return
  const at = (t) =>
    project(
      c,
      a.map((v, i) => v + (b[i] - v) * t),
    )
  const p = at(lo),
    q = at(hi)
  if (p && q) {
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(q.x, q.y)
  }
}
function drawTrails(ctx, c, rot, light) {
  // A two-hour exposure ending at the displayed time. Rotate RA backwards in local sidereal time.
  const steps = 48
  const samples = Array.from({ length: steps + 1 }, (_, i) => {
    const a = rad * 30.08214 * (1 - i / steps)
    return [Math.sin(a), Math.cos(a)]
  })
  for (const s of stars) {
    if (s.mag > 5.3) break
    const [x, y, z] = s.eq
    ctx.strokeStyle = s.color
    ctx.lineWidth = s.mag < 2 ? 1.4 : 0.75
    ctx.globalAlpha = light * clamp((6.3 - s.mag) * 0.107, 0.12, 0.8)
    ctx.beginPath()
    let last = false
    for (const [sin, cos] of samples) {
      const v = localVector(rot, [x * cos - y * sin, x * sin + y * cos, z])
      const p = v[2] > 0 && project(c, v)
      if (!visible(p, c, 32)) {
        last = false
        continue
      }
      if (last) ctx.lineTo(p.x, p.y)
      else ctx.moveTo(p.x, p.y)
      last = true
    }
    ctx.stroke()
  }
}
export function drawSky(ctx, c, rot, solar, settings, selected, hover, seconds) {
  const hit = []
  const focus = selected || hover
  const id = focus?.con || focus?.id
  const sun = solar.sun
  const dark = 1 - smooth(sun.alt, -16, -2)
  const light = 1 - smooth(sun.alt, -9, 0)
  const objOpacity = light * 0.85 + 0.15
  const scale = clamp(c.f / 680, 0.85, 1.8)
  const names = []
  ctx.save()
  if (settings.trails && dark > 0.01) drawTrails(ctx, c, rot, dark)
  for (const s of stars) {
    const v = localVector(rot, s.eq)
    s.v = v
    s.point = v[2] > 0 ? project(c, v) : null
  }
  for (const group of groups) {
    const highlighted = group.id === id
    const value = (highlighted ? 1 : light) * settings.reveal
    if ((settings.lines && !settings.trails) || highlighted) {
      ctx.beginPath()
      for (const path of group.lines)
        for (let i = 1; i < path.length; i++) segment(ctx, c, path[i - 1].v, path[i].v)
      ctx.globalAlpha = value * (highlighted ? 0.94 : 0.42)
      ctx.strokeStyle = highlighted ? '#ffe1a3' : '#99baf1'
      ctx.lineWidth = highlighted ? 1.45 : 0.85
      ctx.stroke()
    }
    if ((settings.names && !settings.trails && light > 0.05) || highlighted) {
      const center = localVector(rot, group.eq)
      const p = project(c, center)
      if (center[2] > 0.01 && visible(p, c)) {
        const at = { x: p.x, y: p.y - 20 }
        names.push({ item: group, p: at, active: highlighted })
      }
    }
  }
  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i],
      p = s.point
    if (!visible(p, c, 5)) continue
    const chosen = focus === s
    const bright = clamp((6.95 - s.mag) / 5.8, 0, 1.5)
    let opacity = clamp(
      (0.58 + bright * 0.79) * (s.mag > 3.1 ? dark : light) * (0.65 + 0.35 * smooth(s.v[2], 0, 0.13)),
      0,
      1,
    )
    if (settings.trails && !chosen) opacity *= 0.68
    if (chosen) opacity = 1
    if (opacity < 0.02) continue
    const r = (0.61 + bright * 0.32 + Math.pow(bright, 2) * 1.13) * scale
    const intensity = opacity * (0.94 + 0.06 * Math.sin(seconds * (1 + (i % 4)) + i))
    if (s.mag < 4.2) halo(ctx, p.x, p.y, Math.max(4, r * 6), s.color, intensity * bright * 0.57)
    disk(ctx, p.x, p.y, r, s.color, intensity)
    if (s.mag < 2.1) {
      disk(ctx, p.x, p.y, r * 0.65, '#ffffff', intensity)
      if (s.mag < 1.1) {
        ctx.fillStyle = s.color
        ctx.globalAlpha = intensity * 0.49
        ctx.fillRect(p.x - 0.34, p.y - 4 * r, 0.68, r * 8)
        ctx.fillRect(p.x - 3 * r, p.y - 0.34, r * 6, 0.68)
      }
    }
    if (opacity > 0.18) hit.push({ item: s, p, size: s.mag < 3 ? 12 : 5 })
  }
  for (const s of solar.objects) {
    if (s.alt < 0 || (s.mag > 6.7 && focus?.name !== s.name)) continue
    const p = project(c, s.v)
    if (!visible(p, c, 18)) continue
    if (s.kind === 'Moon') moon(ctx, p, s, c, sun)
    else {
      const color = s.name === 'Mars' ? '#ffb485' : '#ffefd2'
      const r = clamp(2.2 - s.mag * 0.34, 0.65, 3.8) * scale
      halo(ctx, p.x, p.y, 8 * r, color, 0.6 * objOpacity)
      disk(ctx, p.x, p.y, r, color, objOpacity)
    }
    hit.push({ item: s, p, size: s.kind === 'Moon' ? 20 : 10 })
    if ((settings.names && light > 0.07) || focus?.name === s.name)
      label(ctx, s.name, { ...p, y: p.y + (s.kind === 'Moon' ? 30 : 19) }, '#ffebc5', 12, 0.94)
  }
  const placed = []
  for (const n of names.sort((a, b) => Number(b.active) - Number(a.active))) {
    if (placed.some((p) => Math.abs(p.y - n.p.y) < 27 && Math.abs(p.x - n.p.x) < 125)) continue
    if (!n.active && (n.p.x < 40 || n.p.x > c.w - 40)) continue
    label(
      ctx,
      n.item.name.toUpperCase(),
      n.p,
      n.active ? '#ffe1a3' : '#d5e0f6',
      c.w < 600 ? 10 : 11,
      (n.active ? 1 : 0.84 * light) * settings.reveal,
      true,
    )
    placed.push(n.p)
    hit.push({ ...n, size: 15 })
  }
  if (focus && focus.kind !== 'Constellation') {
    const p = hit.find((h) => h.item.name === focus.name)?.p
    if (p) {
      ctx.strokeStyle = '#ffdda2'
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.95
      ctx.beginPath()
      ctx.arc(p.x, p.y, focus.kind === 'Moon' ? 20 : 10, 0, 2 * Math.PI)
      ctx.stroke()
      if (focus.kind === 'Star') label(ctx, focus.name, { x: p.x, y: p.y - 17 }, '#fff0d6', 13)
    }
  }
  for (let i = 0; i < 360; i += 5) {
    const p = project(c, direction(i, 0))
    if (!visible(p, c, 1)) continue
    const major = i % 45 === 0
    ctx.fillStyle = '#ffe0b0'
    ctx.globalAlpha = major ? 0.84 : 0.35
    ctx.fillRect(p.x, p.y, 1, major ? 9 : 4)
    if (major) label(ctx, compass(i), { x: p.x, y: p.y + 25 }, '#ffe0b0', 12, 1, true)
  }
  ctx.restore()
  return hit
}
export function targetAt(hit, x, y, touch) {
  let score = Infinity,
    best = null
  for (const { item, p, size } of hit) {
    const dx = Math.abs(p.x - x),
      dy = Math.abs(p.y - y)
    const d = item.kind === 'Constellation' ? Math.hypot(dx * 0.33, dy + 4) : Math.hypot(dx, dy)
    const r = touch ? size + 8 : size
    if (d < r && d / r < score) {
      score = d / r
      best = item
    }
  }
  return best
}
