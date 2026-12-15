// The Export menu on the Display panel: the board as the camera shows it, as an SVG or a large PNG.
import { download, sizeText, svgBlob } from '../export/download.js';
import { isoSvg } from '../export/iso-svg.js';
import { pngSize, viewPng } from '../export/view-png.js';
import { app } from '../app.js';
import { ocam } from '../scene/renderer.js';
import { $ } from '../util.js';

export const exportOpen = () => !$('expPop').hidden;

export function setExport(open) {
  $('expPop').hidden = !open;
  $('expBtn').setAttribute('aria-expanded', open);
  if (!open) return;
  // over the Display panel, in line with its right edge
  const p = $('expPop'),
    d = $('dispMod').getBoundingClientRect(),
    o = p.offsetParent.getBoundingClientRect();
  p.style.right = `${o.right - d.right}px`;
  p.style.bottom = `${o.bottom - d.top + 8}px`;
  const { w, h } = pngSize();
  $('expPngN').textContent = `${w} × ${h} px, for slides`;
  $('expNote').textContent = '';
}

// iso or persp, so one view doesn't overwrite the other
const view = () => (app.cam === ocam ? 'iso' : 'persp');

/** Says what is happening, waits for that to show, then makes the file and says what was saved. */
async function save(make) {
  const note = $('expNote'),
    btns = $('expPop').querySelectorAll('button');
  note.textContent = 'Drawing the view…';
  btns.forEach((b) => (b.disabled = true));
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  try {
    const { blob, name } = await make();
    download(blob, name);
    note.textContent = `Saved ${name}, ${sizeText(blob.size)}`;
  } catch (e) {
    console.error(e);
    note.textContent = "The export didn't work. Try a smaller window or board.";
  }
  btns.forEach((b) => (b.disabled = false));
}

export function init() {
  const labels = () => $('expLab').checked;
  $('expBtn').onclick = () => setExport(!exportOpen());
  $('expSvg').onclick = () =>
    save(async () => ({ blob: svgBlob(isoSvg({ labels: labels() })), name: `hub-massing-${view()}.svg` }));
  $('expPng').onclick = () =>
    save(async () => ({
      blob: (await viewPng({ labels: labels(), back: $('expBack').checked })).blob,
      name: `hub-massing-${view()}.png`,
    }));
  // its place and the PNG's size follow the window
  addEventListener('resize', () => exportOpen() && setExport(false));
  // a tap anywhere else closes the menu
  document.addEventListener('pointerdown', (e) => {
    if (exportOpen() && !e.target.closest('#expPop, #expBtn')) setExport(false);
  });
}
