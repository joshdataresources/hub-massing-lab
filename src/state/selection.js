import { app } from '../app.js';

export function inSel(b) {
  if (!app.sel) return false;
  if (app.sel.kind === 'row') return b.fk === app.sel.fk;
  if (app.sel.kind === 'blk') return b.i === app.sel.i && b.k === app.sel.k;
  if (app.sel.kind === 'ind') return b.type === 'ind' && b.i === app.sel.i && b.k === app.sel.k && b.q === app.sel.q;
  return (
    b.fk != null && b.fk === app.sel.fk && b.start === app.sel.start && (app.sel.lot == null || b.lot === app.sel.lot)
  );
}

// Inspect always isolates what you select: a building, row, block or industrial shed. Pins and empty lots do not.
export const ghosting = () =>
  app.S.tool === 'inspect' && !!app.sel && ['b', 'row', 'blk', 'ind'].includes(app.sel.kind);

export const selList = () => app.B.filter(inSel);

export function init() {
  /* ---------- selection ---------- */
  app.sel = null;
}
