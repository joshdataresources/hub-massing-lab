import { app } from '../app.js';
import { shiftView } from '../scene/cameras.js';
import { $ } from '../util.js';

// A desktop with a mouse and room for the view between the two columns: 1360 px leaves 500 px for it.
// An iPad, or a narrower window, keeps the panel in the right column.
const DESK = '(min-width: 1360px) and (hover: hover) and (pointer: fine)';
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

let desk = null;

/**
 * On a desktop, Inspect's selection panel docks on the left by the tool rail, as in Climate Suite, and
 * Ring rules and Display stay in the right column. Its back arrow becomes a close button, since the
 * rules are already in view. The view's center moves into the space between the two columns.
 */
export function dock() {
  // only for Inspect, which zooms to what it selects. The Building tool keeps the board in view to place on
  const on = !$('mini').hidden && app.S.tool === 'inspect' && !!desk && desk.matches;
  if (on === app.docked) return;
  app.docked = on;
  document.body.classList.toggle('docked', on);
  const b = $('mclose'),
    t = on ? 'Close' : 'Back to rules';
  b.innerHTML = on ? CLOSE : BACK;
  b.setAttribute('aria-label', t);
  b.title = t;
  shiftView();
}

export function init() {
  app.docked = false;
  desk = matchMedia(DESK);
  desk.addEventListener('change', dock);
}
