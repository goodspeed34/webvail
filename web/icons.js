const $ = (id) => document.getElementById(id)
const paths = {
  desktop: 'M2 4h20v13H2z M12 17v4m-4 0h8 M7 10v1m3-4v7m4-6v5m3-3v1',
  mic: 'M9 5a3 3 0 016 0v7a3 3 0 01-6 0z M5 10v2a7 7 0 0014 0v-2 M12 19v3 M9 22h6',
  file: 'M14 2H5v20h14V7z M14 2v5h5 M8 14v2m3-5v8m3-6v4m3-3v2',
  wave: 'M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4',
  help: 'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M9 9a3 3 0 116 0c0 3-3 2-3 5 M12 17v.3',
  pause: 'M7 5h3v14H7z M15 5h3v14h-3z',
  play: 'M6 4l13 8-13 8z',
  stop: 'M5 5h14v14H5z',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 10l5 5m0-5-5 5',
  listen: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  spectrum: 'M2 18h3l3-12 4 14 4-17 3 15h3',
  scan: 'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4 M7 10v4m5-7v10m5-7v4',
  target: 'M20 12a8 8 0 11-16 0 8 8 0 0116 0 M12 1v5m0 12v5M1 12h5m12 0h5 M12 12h.2',
  sun: 'M17 12a5 5 0 11-10 0 5 5 0 0110 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  pointer: 'M4 3l16 8-7 2-2 7z M14 14l6 6',
  text: 'M3 5h18M3 10h12M3 15h18M3 20h9',
  clear: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  copy: 'M8 8h13v13H8z M16 5V3H3v13h2',
  save: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
  shield: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
}
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>'
document
  .querySelectorAll('[data-icon]')
  .forEach((node) => (node.outerHTML = icon(node.dataset.icon)))
