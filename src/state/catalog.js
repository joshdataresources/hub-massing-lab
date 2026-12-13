export const ZN = {
  r1: ['Ring 1', 'HN-05, 5 min'],
  r2: ['Ring 2', 'HN-10, 10 min'],
  r3: ['Ring 3', 'HN-20, 20 min'],
  ex: ['Existing', 'outside the rings'],
  park: ['Park', 'open space'],
  ind: ['Industrial', 'context only'],
  blank: ['Empty', 'cleared lots'],
};

export const AREA = {
  park: 'Park',
  ind: 'Industrial',
};

export const SHN = {
  0.25: 'a quarter',
  0.5: 'half',
  0.75: 'three quarters',
  1: 'all',
};

export const SHARES = [
  [0.25, 'Quarter'],
  [0.5, 'Half'],
  [0.75, 'Three quarters'],
  [1, 'Whole block'],
];

export const ZCOL = {
  r1: '--z1',
  r2: '--z2',
  r3: '--z3',
  ex: '--row',
  park: '--park',
  ind: '--ind',
  blank: '--block',
};

export const ZVOL = {
  r1: 'z1',
  r2: 'z2',
  r3: 'z3',
  ex: 'zx',
  ind: 'zi',
};

export const TYPES = {
  today: 'Existing, not rebuilt yet',
  empty: 'Empty lot',
  mixed: 'Mixed use',
  res: 'Residential',
  office: 'Office',
  mfg: 'Manufacturing base',
  hold: 'Holdout, kept existing',
  exist: 'Existing row house',
  ind: 'Industrial building',
};

export const FN = ['West avenue front', 'East avenue front', 'North street front', 'South street front'];

export const SF = [
  ['groc', 'Grocery', '#10b981'],
  ['food', 'Restaurant or café', '#f97316'],
  ['shop', 'Shop', '#f59e0b'],
  ['serv', 'Services', '#437efc'],
  ['health', 'Health', '#ef4444'],
  ['care', 'Childcare', '#8b5cf6'],
  ['civic', 'Community', '#06b6d4'],
  ['vac', 'Vacant', '#737373'],
];

export let SFN;

export function init() {
  SFN = Object.fromEntries(SF.map((t) => [t[0], t]));
}
