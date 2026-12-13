import { app } from '../app.js';

export function init() {
  if (!['inspect', 'zone', 'street', 'eye', 'custom'].includes(app.S.tool)) app.S.tool = 'inspect';
  if (app.S.open && app.S.open['Lots and streets'] === undefined) app.S.open['Lots and streets'] = true;
}
