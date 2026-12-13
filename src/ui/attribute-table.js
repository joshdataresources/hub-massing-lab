// The ring-zone attribute table: one row per ring, shown in the Ring rules dialog (draft values)
// and docked on the map (board values, with counts from the board).
import { app } from '../app.js';
import { prof } from '../rules/envelope.js';
import { lotsFor } from '../rules/lots.js';
import { fmt } from '../util.js';

const ZONES = ['r1', 'r2', 'r3'];

export const fullLotText = (n) => (n <= 1 ? 'Floor 1' : `Floors 1 to ${n}`);

/** Header row. counts adds the Blocks and New buildings columns. */
export function attrHead(counts) {
  return `<tr><th>Zone</th>${counts ? '<th>Blocks</th><th>New<br>buildings</th>' : ''}<th>Smallest lot,<br>sq ft</th><th>Lots<br>needed</th><th>Max wall,<br>narrow / wide</th><th>Min<br>wall</th><th>Cap,<br>narrow / wide</th><th>Slope,<br>narrow / wide</th><th>Smallest<br>setback</th><th>Rear<br>yard</th><th>Fills the<br>whole lot</th><th>Commercial<br>floors</th><th>Points</th></tr>`;
}

/** Narrow and wide street sections for each ring, from a settings object. */
export const profiles = (cfg) => [0, 1, 2].map((r) => ({ n: prof(cfg, r, false), w: prof(cfg, r, true) }));

/**
 * One row per ring zone. cfg is the settings (the board, or the board with the Ring rules draft on top),
 * P its profiles. counts: { r1: { blocks, buildings }, ... } or null. on: the highlighted zone.
 */
export function zoneRows(cfg, P, counts, on) {
  const n0 = (x) => Math.round(x),
    pc = cfg.comMode === 'pct';
  return P.map((q, r) => {
    const z = ZONES[r],
      c = counts && counts[z];
    return `<tr data-zone="${z}"${on === z ? ' class="on" aria-selected="true"' : ''}><td><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1}</td>${c ? `<td>${fmt(c.blocks)}</td><td>${fmt(c.buildings)}</td>` : ''}<td>${fmt(cfg.minLotSF[r])}</td><td>${lotsFor(cfg, r, cfg.minLotSF[r])}</td><td>${n0(q.n.swMax)} / ${n0(q.w.swMax)}</td><td>${n0(cfg.minWallR[r])}</td><td>${n0(q.n.cap)} / ${n0(q.w.cap)}</td><td>${q.n.sl}:1 / ${q.w.sl}:1</td><td>${n0(cfg.stepMinR[r])}</td><td>${n0(q.n.rear)}</td><td>${fullLotText(Math.max(1, Math.round(+cfg.rearFromR[r]) || 1))}</td><td>${pc ? cfg.comPct[r] + '%' : cfg.comFl[r]}</td><td>+${n0(cfg.pts * 10)}</td></tr>`;
  }).join('');
}

/** Blocks and new buildings per ring zone on the current board. */
export function zoneCounts() {
  const out = {};
  for (const z of ZONES) out[z] = { blocks: 0, buildings: 0 };
  for (const z of app.S.zones || []) if (out[z]) out[z].blocks++;
  for (const b of app.B || []) if (out[b.zone] && b.fk && b.swA != null) out[b.zone].buildings++;
  return out;
}

export const attrNote = (cfg, draft) =>
  `Heights, walls and yards in ft. Lots needed uses ${cfg.lotW} by ${cfg.lotD} ft lots, rounded up. Narrow street ${cfg.street} ft, wide street ${Math.max(cfg.avenue, 75)} ft.${draft ? ' Draft values until you press Submit.' : ''}`;
