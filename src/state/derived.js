import { app } from '../app.js';
import { lotsFor, RI } from '../rules/lots.js';

/** Lots needed per building in each ring zone, read from the current settings: RLOTS.r1, RLOTS.r2, RLOTS.r3. */
export const RLOTS = new Proxy(
  {},
  {
    get: (o, z) => (RI[z] != null ? lotsFor(app.S, RI[z]) : undefined),
  },
);
