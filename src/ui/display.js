import { $ } from '../util.js';

export function init() {
  {
    const d = $('ctrls').querySelector('details[data-sec="Display"]');
    if (d) $('dispMod').appendChild(d);
  }
}
