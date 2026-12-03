// Until the UI is ported to Preact, index.html's inline script still reads the engine, map data and geometry
// from globals, as it did when they were plain <script> files. This module provides them from the TS sources
// and then starts the page.

import EGEO from './data/geometry.ts';
import EDATA from './data/index.ts';
import EENGINE from './engine/index.ts';

declare global {
  interface Window {
    EENGINE: typeof EENGINE;
    EDATA: typeof EDATA;
    EGEO: typeof EGEO;
    startGame: () => void;
  }
}

Object.assign(window, { EENGINE, EDATA, EGEO });
window.startGame();
