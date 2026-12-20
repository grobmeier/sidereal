const paths = {
  earth:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.3" ry="9"/><path d="M3 12h18M5 6.5q7 3 14 0M5 17.5q7-3 14 0"/>',
  sky: '<path d="M10 3c1 6 2 7 8 8-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-8ZM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5"/>',
  sound: '<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/>',
  mute: '<path d="M3 10v4m4-6v8m5-5v2m5-3v4m4-4v4"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M11 11h1v5h1m-1-9v.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  pin: '<path d="M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  date: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  locate:
    '<circle cx="12" cy="12" r="7"/><path d="M2 12h4m12 0h4M12 2v4m0 12v4"/><circle cx="12" cy="12" r="1.5"/>',
  move: '<path d="M3 12h18m-3-3 3 3-3 3M6 9l-3 3 3 3M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3"/>',
  mouse: '<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><path d="M12 6v4"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  play: '<path fill="currentColor" d="m7 4 13 8-13 8Z"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  lines:
    '<path d="m5 7 5 10 5-11 5 8"/><circle cx="5" cy="6" r="2"/><circle cx="10" cy="18" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="20" cy="15" r="2"/>',
  names: '<path d="M4 8V5h12v3m-6-3v14m-4 0h7m1-7c8-4 5 4 6 7m-.5-2c-7 8-8-3 0-2"/>',
  trails:
    '<path d="M3 16a14 14 0 0 1 16-13M5 21a12 12 0 0 1 16-12M10 21a8 8 0 0 1 11-7m-6 7a4 4 0 0 1 6-2"/>',
  sunset: '<path d="M2 17h20M6 21h12m-12-4a6 6 0 0 1 12 0M2 12l1 1m18-1-1 1M9 5l3 3 3-3m-3 3V1"/>',
  sunrise: '<path d="M2 17h20M6 21h12m-12-4a6 6 0 0 1 12 0M2 12l1 1m18-1-1 1M9 5l3-3 3 3m-3-3v6"/>',
  next: '<path d="m5 5 11 7-11 7V5Zm14 0v14"/>',
  rewind: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
  eye: '<path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>',
}
export const icon = (name) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[name] +
  '</svg>'
export function addIcons() {
  for (const el of document.querySelectorAll('[data-icon]'))
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  for (const el of document.querySelectorAll('button[title]')) el.setAttribute('aria-label', el.title)
}
