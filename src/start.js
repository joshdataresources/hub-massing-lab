import { app } from './app.js';
import { layout } from './layout/grid.js';
import { build } from './scene/build.js';
import { fitView } from './scene/cameras.js';
import { readColors } from './scene/materials.js';
import { renderDims, renderTags } from './scene/overlays.js';
import { plainOnly, startBoard, untouched } from './state/start-board.js';
import { syncUI } from './ui/sync.js';

/**
 * Someone who has only looked at the app has the old starting board saved, with nothing in it of their own.
 * They move to the one it opens with now. A board with anything changed on it stays.
 */
function moveOn() {
  if (plainOnly()) return;
  const mine = app.S;
  app.S = startBoard(true);
  layout();
  app.S = untouched(mine, app.S) ? startBoard() : mine;
}

export function init() {
  moveOn();
  readColors();
  syncUI();
  build();
  renderTags();
  renderDims();
  fitView();
}
