import { app } from '../app.js';
import { hash } from '../rules/random.js';

/** Seeded random number for the current board. */
export const rnd = (a, b, c, d, e) => hash(app.S.seed, a, b, c, d, e);
