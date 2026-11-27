// Inline SVG icons (stroke-based, inherit currentColor).
const svg = (body, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icon = {
  close: (s) => svg('<path d="M6 6l12 12M18 6L6 18"/>', s),
  play: (s) => svg('<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>', s),
  pause: (s) => svg('<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>', s),
  prev: (s) => svg('<path d="M18 5v14L8 12z" fill="currentColor" stroke="none"/><path d="M6 5v14"/>', s),
  next: (s) => svg('<path d="M6 5v14l10-7z" fill="currentColor" stroke="none"/><path d="M18 5v14"/>', s),
  soundOn: (s) => svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>', s),
  soundOff: (s) => svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>', s),
  back: (s) => svg('<path d="M15 5l-7 7 7 7"/>', s),
  plus: (s) => svg('<path d="M12 5v14M5 12h14"/>', s),
  up: (s) => svg('<path d="M6 15l6-6 6 6"/>', s),
  down: (s) => svg('<path d="M6 9l6 6 6-6"/>', s),
  trash: (s) => svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', s),
  loop: (s) => svg('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 014-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 01-4 4H4"/>', s),
  home: (s) => svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', s),
  history: (s) => svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', s),
  settings: (s) => svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>', s),
  check: (s) => svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', s),
  flame: (s) => svg('<path d="M12 22c4 0 7-2.7 7-6.8 0-3.6-2.4-6-4.3-8.2-.4 2-1.3 3.2-2.7 3.9.3-3.3-1.3-6.3-4-8.4.3 3-1.4 5-2.9 6.9A9 9 0 005 15.2C5 19.3 8 22 12 22z"/>', s),
};
