import { app } from '../app.js';
import { hash, seedIK } from '../rules/random.js';

/** Seeded random number for the current board. a and b are the block's column and row. */
export const rnd = (a, b, c, d, e) => hash(app.S.seed, ...seedIK(app.S, a, b), c, d, e);
