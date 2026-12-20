import { measure, descent } from './score.js'

function room(context) {
  const length = Math.floor(context.sampleRate * 3.7)
  const impulse = context.createBuffer(2, length, context.sampleRate)
  let seed = 41
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      const t = i / length
      data[i] = (seed / 2147483648) * (1 - Math.exp(-180 * t)) * Math.exp(-6 * t)
    }
  }
  return impulse
}

export function ensemble(ctx, destination) {
  const dry = ctx.createGain()
  const convolver = ctx.createConvolver()
  const wet = ctx.createGain()
  const highCut = ctx.createBiquadFilter()
  highCut.frequency.value = 3400
  convolver.buffer = room(ctx)
  wet.gain.value = 0.43
  dry.connect(destination)
  dry.connect(highCut).connect(convolver).connect(wet).connect(destination)
  const wave = (partials) =>
    ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials))
  const felt = wave([0, 1, 0.36, 0.19, 0.074, 0.042, 0.022, 0.013, 0.008])
  const string = wave([0, 1, 0.48, 0.21, 0.16, 0.09, 0.047, 0.02])
  const bell = wave([0, 1, 0.06, 0.12, 0, 0.03])
  function perform(notes, start) {
    for (const { voice, key, offset, strength, length } of notes) {
      const t = start + offset
      const hz = 440 * 2 ** ((key - 69) / 12)
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.max(-0.47, Math.min(0.47, (key - 60) / 56))
      pan.connect(dry)
      function partial(shape, ratio, level, attack, decay, release) {
        const osc = ctx.createOscillator(),
          envelope = ctx.createGain()
        if (shape) osc.setPeriodicWave(shape)
        osc.frequency.value = hz * ratio
        const gain = envelope.gain
        const peak = level * strength
        gain.setValueAtTime(0, t)
        gain.linearRampToValueAtTime(peak, t + attack)
        gain.exponentialRampToValueAtTime(peak * 0.36, t + decay)
        gain.exponentialRampToValueAtTime(0.000008, t + release)
        gain.linearRampToValueAtTime(0, t + release + 0.02)
        osc.connect(envelope).connect(pan)
        osc.start(t)
        osc.stop(t + release + 0.03)
      }
      switch (voice) {
        case 'piano':
          // A felt attack, a pair of unison strings and a short, slightly sharp partial.
          partial(felt, 1, 0.059, 0.009, 0.32, length)
          partial(null, 1.0015, 0.028, 0.018, 0.5, length)
          partial(null, 3.006, 0.01, 0.004, 0.065, 0.37)
          partial(null, 5.022, 0.003, 0.003, 0.034, 0.18)
          break
        case 'bow':
          partial(string, 0.999, 0.046, 0.74, length * 0.7, length)
          partial(string, 1.002, 0.027, 0.93, length * 0.73, length)
          break
        case 'glass':
          partial(bell, 1, 0.044, 0.052, 1.04, length)
          partial(null, 2.703, 0.004, 0.011, 0.26, 1.8)
          break
      }
    }
  }
  return perform
}

let context, master, perform, timer, sleepTimer
let nextBar = 0,
  cursor = 0,
  sky = false
function schedule() {
  const now = context.currentTime
  // Resume from the next measure if a background tab delayed the scheduler.
  if (cursor < now) cursor = now + 0.04
  while (cursor < now + 0.45) {
    const bar = measure(nextBar++, sky)
    perform(bar.notes, cursor)
    cursor += bar.duration
  }
}
export function soundScene(inSky) {
  sky = inSky
}
export function flightMusic() {
  if (!timer) return
  perform(descent(Math.max(0, nextBar - 1)), context.currentTime + 0.03)
}
export async function toggleSound(on) {
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    perform = ensemble(context, master)
  }
  clearTimeout(sleepTimer)
  clearInterval(timer)
  timer = null
  if (on) await context.resume()
  const now = context.currentTime
  master.gain.cancelScheduledValues(now)
  master.gain.setTargetAtTime(on ? 0.68 : 0, now, on ? 0.15 : 0.045)
  if (on) {
    schedule()
    timer = setInterval(schedule, 140)
  } else {
    sleepTimer = setTimeout(() => context.suspend().catch(() => {}), 450)
  }
}
