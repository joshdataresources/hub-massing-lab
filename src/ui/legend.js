import { app } from '../app.js';
import { PTS_GLASS } from '../scene/materials.js';
import { SF } from '../state/catalog.js';
import { $ } from '../util.js';

export function legend() {
  const ring = app.S.colorBy === 'ring',
    sw = (c, l, b) =>
      `<span><i style="background:var(--${c})${b ? ';border-color:var(--' + c + ')' : ''}"></i>${l}</span>`;
  let h = (
    ring
      ? [
          ['g0', 'Ring 1'],
          ['g1', 'Ring 2'],
          ['g2', 'Ring 3'],
        ]
      : [
          ['com', 'Commercial base'],
          ['resMix', 'Mixed use, homes above'],
          ['res', 'Residential'],
          ['off', 'Office'],
          ['mfg', 'Manufacturing'],
        ]
  )
    .concat([
      ['pts', 'Points height'],
      ['row', 'Existing and holdouts'],
    ])
    .map(([c, l]) =>
      c === 'pts' ? `<span><i style="background:var(--pts);opacity:${PTS_GLASS}"></i>${l}</span>` : sw(c, l),
    )
    .join('');
  if (app.S.zv)
    h += [
      ['z1', 'Ring 1 zone'],
      ['z2', 'Ring 2 zone'],
      ['z3', 'Ring 3 zone'],
      ['zi', 'Industrial'],
    ]
      .map(([c, l]) => sw(c, l, 1))
      .join('');
  if (app.S.sfo) {
    const has = (type) => app.B.some((b) => b.type === type);
    h +=
      SF.map((t) => `<span><i style="background:${t[2]}"></i>${t[1]}</span>`).join('') +
      (has('office') ? sw('f3', 'Office floors') : '') +
      (has('mfg') ? sw('fm', 'Manufacturing floors') : '');
  }
  $('legend').innerHTML = h;
}

/* ---------- camera ---------- */
