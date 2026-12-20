import * as T from 'three'
import fragmentShader from './world.glsl'
import dayMap from '../public/assets/daymap.jpg'
import nightMap from '../public/assets/nightmap.jpg'
import clouds from '../public/assets/clouds.jpg'
import galaxy from '../public/assets/galaxy.jpg'
import { clamp, rad, localVector, mod } from './astronomy.js'

import { smooth, frame } from './projection.js'
const basis = (a, b, c) => new T.Matrix3().fromArray([...a, ...b, ...c])
// A periodic skyline in three depth layers. It always stays below the mathematical horizon.
function skyline() {
  const n = 8192,
    data = new Uint8Array(n * 4)
  let seed = 762
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let k = 0; k < 3; k++) {
    const a = new Float32Array(n)
    for (let stride = 1024, amp = 1; stride >= 1; stride /= 2, amp *= 0.61) {
      const samples = Array.from({ length: n / stride }, random)
      for (let i = 0; i < n; i++) {
        const j = Math.floor(i / stride),
          u = (i % stride) / stride
        a[i] += amp * (samples[j] * (1 - u) + samples[(j + 1) % samples.length] * u)
      }
    }
    const min = Math.min(...a),
      max = Math.max(...a)
    for (let i = 0; i < n; i++)
      data[4 * i + k] = clamp(((a[i] - min) / (max - min)) * 228 + (k === 2 ? random() * 27 : 0), 0, 255)
  }
  const tex = new T.DataTexture(data, n, 1)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearFilter
  tex.wrapS = T.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

export async function makeWorld(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const loader = new T.TextureLoader()
  const u = { terrain: { value: skyline() } }
  await Promise.all(
    Object.entries({ dayMap, nightMap, clouds, galaxy }).map(async ([name, url]) => {
      const texture = await loader.loadAsync(url)
      texture.wrapS = T.RepeatWrapping
      texture.anisotropy = 2
      u[name] = { value: texture }
    }),
  )
  for (const name of 'size center planetF skyF distanceToEarth tilt turn progress time daylight globeFrame skyFrame equator sunlight sun'.split(
    ' ',
  ))
    u[name] = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: u,
    fragmentShader,
    vertexShader: 'varying vec2 coord; void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}',
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  return {
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
    },
    draw(g, view, c, rot, sun, t, seconds, az, alt) {
      u.size.value = [c.w, c.h]
      u.center.value = [g.x, c.h - g.y]
      u.planetF.value = g.f
      u.skyF.value = c.f
      u.distanceToEarth.value = g.d
      u.progress.value = t
      u.time.value = seconds
      const angle = mod(az + 180) - 180
      u.turn.value = rad * angle * smooth(t, 0.28, 0.69)
      u.tilt.value = rad * (90 + alt) * smooth(t, 0.52, 0.94)
      u.globeFrame.value = basis(...frame(view.lat, view.lon))
      u.skyFrame.value = basis(c.right, c.up, c.forward)
      u.equator.value = basis(...rot)
      u.sun.value = sun.v
      u.daylight.value = sun.alt
      // Convert local direction at the observer to Earth-fixed Cartesian coordinates.
      const [east, north, zenith] = frame(view.place.lat, view.place.lon)
      u.sunlight.value = localVector(
        [east, north, zenith].map((_, i) => [north[i], -east[i], zenith[i]]),
        sun.v,
      )
      renderer.render(scene, flat)
    },
  }
}
