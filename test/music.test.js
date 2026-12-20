import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bars, measure, descent } from '../src/score.js'

test('both arrangements loop after 48 bars without changing tempo', () => {
  let duration = 0
  for (let b = 0; b < bars; b++) {
    const earth = measure(b, false)
    const sky = measure(b, true)
    assert.equal(earth.duration, sky.duration)
    assert.deepEqual(measure(b + bars, true), sky)
    assert.deepEqual(sky.notes.slice(0, earth.notes.length), earth.notes)
    for (const note of sky.notes) {
      assert.ok(note.key >= 31 && note.key < 88)
      assert.ok(note.offset >= 0 && note.offset < sky.duration)
      assert.ok(note.strength > 0 && note.strength < 1)
    }
    duration += sky.duration
  }
  assert.equal(bars, 48)
  assert.equal(duration.toFixed(3), '107.568')
})

test('the sky adds strings and glass tones to the piano part', () => {
  const parts = (i, sky) => measure(i, sky).notes.map((n) => n.voice)
  assert.ok(parts(0, true).includes('glass'))
  assert.ok(!parts(0, false).includes('glass'))
  assert.ok(parts(1, true).includes('bow'))
  assert.ok(!parts(1, false).includes('bow'))
})

test('the flight phrase fits the descent and follows the current chord', () => {
  for (let b = 0; b < bars; b++) {
    const notes = descent(b)
    assert.equal(notes.length, 6)
    assert.ok(notes.every((n) => n.voice === 'glass' && n.offset >= 0 && n.offset < 5.1))
    assert.ok(notes.every((n, i) => !i || n.offset > notes[i - 1].offset))
  }
  assert.notDeepEqual(descent(0), descent(4))
})
