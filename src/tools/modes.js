import { app } from '../app.js';

export function init() {
  app.featMode = false;
  app.popFold = true; // the Inspect menu starts folded
  app.streetMode = null;
  app.parkMode = false;
  app.ringWarn = null;
  app.pendVar = null;
  app.bypassWarn = false;
  app.blockMode = false;
  app.oneMode = false;
  app.pendPlace = null;
}
