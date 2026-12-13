import { build } from './scene/build.js';
import { fitView } from './scene/cameras.js';
import { readColors } from './scene/materials.js';
import { renderDims, renderTags } from './scene/overlays.js';
import { syncUI } from './ui/sync.js';

export function init() {
  readColors();
  syncUI();
  build();
  renderTags();
  renderDims();
  fitView();
}
