// "Parallax" — original music for Sidereal. Each bar contains six eighth notes.
// Bass, four close piano voicings, treble response. Common tones carry through each change.
const harmony = [
  [38, 57, 62, 64, 66, 73], // D add9
  [37, 57, 61, 64, 69, 71],
  [35, 54, 59, 62, 66, 69],
  [31, 55, 59, 62, 66, 69],
  [40, 55, 59, 62, 66, 71],
  [42, 57, 62, 64, 69, 73],
  [31, 55, 59, 62, 69, 71],
  [33, 57, 59, 64, 69, 74],
  [35, 54, 59, 61, 66, 74],
  [33, 52, 57, 61, 64, 71],
  [31, 50, 55, 59, 62, 69],
  [42, 54, 57, 61, 64, 69],
  [40, 52, 55, 59, 62, 66],
  [38, 54, 57, 62, 66, 69],
  [36, 55, 60, 64, 67, 74],
  [33, 52, 57, 62, 64, 71],
]
const form = [
  0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7, 0, 1, 3, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 13, 14, 14, 4, 6, 7, 7, 0,
  5, 2, 6, 4, 5, 6, 7, 8, 9, 10, 11, 12, 3, 7, 7,
]
const cells = [
  [1, 3, 4, 2, 3, 0],
  [1, 3, 4, 2, 3, 4],
  [1, 3, 2, 4, 1, 3],
  [2, 4, 3, 1, 3, 4],
  [1, 2, 4, 3, 2, 4],
  [1, 3, 4, 2, 5, 3],
  [1, 2, 3, 4, 2, 3],
  [1, 3, 2, 4, 3, 0],
]
const melody = [
  [],
  [0, 0, 76],
  [73, 71],
  [69],
  [66, 0, 69],
  [71, 0, 69],
  [66, 64],
  [],
  [71, 0, 74],
  [73],
  [71, 69, 66],
  [64],
  [69, 0, 76],
  [73, 71],
  [69, 0, 71],
  [76],
  [78, 76],
  [74, 0, 73],
  [71, 73, 76],
  [0, 73],
  [71, 69],
  [67, 0, 69],
  [69, 0, 64],
  [61],
  [64, 66, 67],
  [69, 0, 66],
  [67, 72],
  [76, 0, 74],
  [71, 69, 66],
  [67],
  [64, 0, 62],
  [],
  [78, 0, 76],
  [73, 74],
  [71, 73, 74],
  [78],
  [79, 78, 76],
  [74, 0, 73],
  [71, 69],
  [76],
  [74, 73],
  [71, 69],
  [67, 69],
  [64],
  [67, 0, 66],
  [62],
  [64],
  [],
]
export const bars = form.length

export function measure(index, sky) {
  const b = index % bars
  const chord = harmony[form[b]]
  const section = Math.floor(b / 8)
  const pulse = [0.382, 0.368, 0.36, 0.369, 0.354, 0.39][section] + (b % 8 === 7 ? 0.024 : 0)
  const intensity = [0.75, 0.88, 0.93, 0.8, 1, 0.74][section]
  const line = cells[[0, 2, 4, 6, 2, 6][section] + (b % 2)]
  const notes = []
  function note(voice, key, beat, strength, length) {
    if (key) notes.push({ voice, key, offset: beat * pulse, strength: strength * intensity, length })
  }
  note('piano', chord[0], 0, 0.84, 3.9)
  if (b % 2 === 0 || section === 4) note('bow', chord[0] + 12, 0.02, 0.43, pulse * 8)
  const quiet = b === bars - 1 || b === 31
  for (let i = 0; i < 6; i++) {
    if (line[i] && !(quiet && i > 1)) {
      note(
        'piano',
        chord[line[i]],
        i + [0.02, 0.015, -0.01, 0.017, 0.01, 0.023][i],
        [0.73, 0.48, 0.55, 0.64, 0.43, 0.51][i],
        2.6,
      )
    }
  }
  // Three longer beats move against the two groups of three in the left hand.
  melody[b].forEach((key, i) => note('piano', key, i * 2 + 0.07, 0.86 - i * 0.066, 3.8))
  if (sky && !quiet) {
    if (b % 4 === 0) note('glass', chord[4] + 12, 0.11, 0.43, 5.2)
    if (b % 4 === 2) note('glass', chord[3] + 12, 3.48, 0.31, 4.5)
    if (b % 2 === 1) note('bow', chord[2], 0, 0.31, pulse * 8.6)
  }
  return { notes, duration: 6 * pulse }
}
export function descent(index) {
  const chord = harmony[form[index % bars]]
  return [chord[1], chord[3], chord[4], chord[2] + 12, chord[3] + 12, chord[4] + 12].map((key, i) => ({
    voice: 'glass',
    key,
    offset: [0.15, 1.15, 2.1, 2.87, 3.54, 4.35][i],
    strength: [0.29, 0.33, 0.38, 0.44, 0.47, 0.38][i],
    length: 5.8,
  }))
}
