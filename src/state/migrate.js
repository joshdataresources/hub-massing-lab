import { app } from '../app.js';
import { SF } from './catalog.js';
import { DEF, KEY } from './defaults.js';

// Ring defaults before 2026-12-13, per ring.
const OLD_RULES = {
  mN: [2, 1.5, 1],
  mW: [2.5, 2, 1.25],
  minWallR: [45, 45, 45],
  comFl: [3, 1, 0],
};
// The wide multiples from 2026-12-13 until they matched the narrow ones (rulesV 1).
const RULES_V1 = { mW: [1.75, 1.25, 1] };

/** In each ring, a value still on the old default moves to the new default. A value someone typed stays. */
const toDefaults = (old) => {
  for (const [k, o] of Object.entries(old))
    if (Array.isArray(app.S[k])) app.S[k] = app.S[k].map((v, r) => (v === o[r] ? DEF[k][r] : v));
};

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
  // Floors above the cap go straight up by default (Ignore). Layered was the default before that, so
  // older saves move to Ignore once. A save made since keeps whatever was picked.
  // The ring defaults changed on 2026-12-13, and the wide multiples again since. In older saves a
  // value still on an old default moves to the new one. A value someone typed stays. The setback slopes
  // are no longer saved: they follow the multiples.
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && !(raw.ptsSetbackV >= DEF.ptsSetbackV)) app.S.ptsSetback = DEF.ptsSetback;
    if (raw && !('rulesV' in raw)) toDefaults(OLD_RULES);
    else if (raw && raw.rulesV < 2) toDefaults(RULES_V1);
    // the save is up to date now, so the next visit leaves these alone
    app.S.ptsSetbackV = DEF.ptsSetbackV;
    app.S.rulesV = DEF.rulesV;
  } catch (e) {}
  // Vacant is no longer a storefront type. Bays set to it by hand go back to a type from the mix.
  if (app.S.mix) delete app.S.mix.vac;
  for (const key in app.S.sf || {}) if (!SF.some((t) => t[0] === app.S.sf[key])) delete app.S.sf[key];
  // Walking speed is fixed at 3 mph. Older saves may have another speed.
  app.S.walk = 3;
  // Inspect always isolates and measures now. Older saves may have them off.
  app.S.isolate = true;
  app.S.measure = true;
  app.S.rearFromR = [0, 1, 2].map((r) => fullLotFloors((app.S.rearFromR || [])[r], (app.S.comFl || [])[r]));
}
