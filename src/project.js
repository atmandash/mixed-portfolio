import { mountGraphics } from './graphics.js';
// The back button returns to this project's place on the strip.
sessionStorage.setItem('project', document.querySelector('[data-art]').dataset.art);
mountGraphics(matchMedia('(prefers-reduced-motion: reduce)').matches);
