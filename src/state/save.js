import { app } from '../app.js';
import { KEY } from './defaults.js';

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(app.S));
  } catch (e) {}
}
