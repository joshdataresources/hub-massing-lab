import { app } from '../app.js';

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
  // Inspect always isolates and measures now. Older saves may have them off.
  // Water was one switch for the west side. A save with it off has no water.
  if (app.S.water === false && app.S.waterSides === 'west') app.S.waterSides = 'none';
  app.S.water = app.S.waterSides !== 'none';
  app.S.isolate = true;
  app.S.measure = true;
  app.S.rearFromR = [0, 1, 2].map((r) => fullLotFloors((app.S.rearFromR || [])[r], (app.S.comFl || [])[r]));
}
