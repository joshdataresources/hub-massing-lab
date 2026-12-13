// Runs functions taken verbatim from reference/original.html, the untouched prototype,
// so unit tests compare the refactored modules against what the original computes.
import { readFileSync } from 'node:fs';
import { parse } from '@babel/parser';
import vm from 'node:vm';

const html = readFileSync(new URL('../../reference/original.html', import.meta.url), 'utf8');
const start = html.indexOf('<script>\n{') + '<script>\n'.length;
const js = html.slice(start, html.indexOf('</script>', start));
const block = parse(js, { sourceType: 'script', errorRecovery: true }).program.body[0];
const src = {};
for (const n of block.body) {
  if (n.type === 'FunctionDeclaration') src[n.id.name] = js.slice(n.start, n.end);
  if (n.type === 'VariableDeclaration')
    for (const d of n.declarations) src[d.id.name] = `var ${js.slice(d.start, d.end)};`;
}

const NAMES = [
  'clamp',
  'copy',
  'DEF',
  'SITES',
  'SF',
  'rnd',
  'pickSF',
  'sumH',
  'floorsFor',
  'massing',
  'lotsFor',
  'defSizes',
  'defType',
  'layout',
  'interXY',
  'centerXY',
  'stationXY',
  'ringOf',
  'autoZones',
  'areaSnap',
  'prof',
  'RI',
];

/** A fresh sandbox holding the original functions. S is the board settings, G the layout. */
export function original(overrides = {}) {
  const ctx = vm.createContext({ Math, JSON, Array, Object, Number, Set });
  vm.runInContext('var S, G = {};\n' + NAMES.map((n) => src[n].replace(/^(const|let) /, 'var ')).join('\n'), ctx);
  vm.runInContext('S = copy(DEF);', ctx);
  Object.assign(ctx.S, JSON.parse(JSON.stringify(overrides)));
  vm.runInContext('layout();', ctx);
  return ctx;
}
export const DEFAULTS = () => original().S;
