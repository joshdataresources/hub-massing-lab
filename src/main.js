import './three-global.js';
import * as m_util from './util.js';
import * as m_state_defaults from './state/defaults.js';
import * as m_state_load from './state/load.js';
import * as m_state_migrate from './state/migrate.js';
import * as m_state_save from './state/save.js';
import * as m_state_random from './state/random.js';
import * as m_state_catalog from './state/catalog.js';
import * as m_legacy from './legacy.js';
import * as m_state_selection from './state/selection.js';

// Start-up runs in the same order as the prototype script.
m_state_load.init();
m_state_migrate.init();
m_state_catalog.init();
m_legacy.init1();
m_state_selection.init();
m_legacy.init2();
