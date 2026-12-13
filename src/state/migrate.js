import { app } from '../app.js';
import { KEY } from './defaults.js';

/**
 * Older saves set the floors that fill the whole lot as 'g' (ground floor) or 'c' (commercial floors).
 * It is now a number of floors from the ground: 'g' becomes 1, 'c' becomes the ring's commercial floors.
 */
export const fullLotFloors = (v, comFl) =>
  v === 'g' ? 1 : v === 'c' ? Math.max(1, comFl | 0) : Math.max(1, Math.round(+v) || 1);

export function init() {
  // Every visit starts on Inspect. Other tools keep their mode outside the save, so restoring them left no button pressed.
  app.S.tool = 'inspect';
  if (app.S.open && app.S.open['Lots and streets'] === undefined) app.S.open['Lots and streets'] = true;
  // Water was one switch for the west side, then None, West side or All sides. Now each side has its own.
  {
    const ws = ['none', 'west', 'all'].includes(app.S.waterSides)
      ? app.S.waterSides
      : app.S.water === false
        ? 'none'
        : null;
    if (ws) {
      app.S.waterW = ws === 'west' || ws === 'all';
      app.S.waterN = app.S.waterS = app.S.waterE = ws === 'all';
    }
    app.S.water = true;
    app.S.waterSides = 'sides';
  }
  // Layered became the default setback with points. Saves from before then carried Ignore, the old
  // default, so they move to Layered once. A save made since keeps whatever was picked.
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && !('ptsSetbackV' in raw)) app.S.ptsSetback = 'layered';
  } catch (e) {}
  // Walking speed is fixed at 3 mph. Older saves may have another speed.
  app.S.walk = 3;
  // Inspect always isolates and measures now. Older saves may have them off.
  app.S.isolate = true;
  app.S.measure = true;
  app.S.rearFromR = [0, 1, 2].map((r) => fullLotFloors((app.S.rearFromR || [])[r], (app.S.comFl || [])[r]));
}
