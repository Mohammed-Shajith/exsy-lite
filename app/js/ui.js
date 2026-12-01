// Small shared pieces: icons, the wordmark, the toast.

import { ICONS } from './icons.js';

/** A Lucide icon as inline SVG. */
export const icon = (name, cls = '') =>
  `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;

/** The "eXsy" wordmark, in the text colour. */
export const wordmark = `<svg class="wordmark" viewBox="170 258 1430 350" role="img" aria-label="exsy"><path fill="currentColor" d="M 316.0 386.0 L 522.0 386.0 L 536.0 400.0 L 474.0 462.0 L 316.0 462.0 Q 312.0 462.0 309.2 464.8 L 286.8 487.2 Q 284.0 490.0 288.0 490.0 L 472.0 490.0 L 444.0 518.0 L 208.0 518.0 L 196.0 506.0 Z M 333.1 437.9 Q 331.0 440.0 334.0 440.0 L 429.0 440.0 Q 432.0 440.0 434.1 437.9 L 453.9 418.1 Q 456.0 416.0 453.0 416.0 L 358.0 416.0 Q 355.0 416.0 352.9 418.1 Z M 521.1 331.3 L 676.9 331.3 L 745.4 399.8 Q 752.3 406.8 759.3 399.8 L 893.4 265.7 L 1049.2 265.7 L 929.4 385.4 L 808.5 385.4 Q 798.6 385.4 791.7 392.4 L 740.0 444.1 Q 733.0 451.0 723.2 451.0 L 640.8 451.0 Z M 1022.9 534.7 L 867.1 534.7 L 798.6 466.2 Q 791.7 459.2 784.7 466.2 L 650.6 600.3 L 494.8 600.3 L 614.6 480.6 L 735.5 480.6 Q 745.4 480.6 752.3 473.6 L 804.0 421.9 Q 811.0 415.0 820.8 415.0 L 903.2 415.0 Z M 1056.0 386.0 L 1262.0 386.0 L 1232.0 416.0 L 1090.0 416.0 Q 1082.0 416.0 1082.0 424.0 L 1082.0 432.0 Q 1082.0 440.0 1090.0 440.0 L 1262.0 440.0 L 1290.0 468.0 L 1290.0 490.0 L 1262.0 518.0 L 1044.0 518.0 L 1016.0 490.0 L 1200.0 490.0 Q 1208.0 490.0 1208.0 482.0 L 1208.0 470.0 Q 1208.0 462.0 1200.0 462.0 L 1024.0 462.0 L 1002.0 440.0 Z M 1282.0 386.0 L 1352.0 386.0 L 1448.0 482.0 L 1378.0 482.0 Z M 1514.0 386.0 L 1590.0 386.0 L 1392.0 584.0 L 1316.0 584.0 Z"/></svg>`;

let toastTimer;
/** A short note at the bottom, gone after a moment. */
export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/** A page's top: back, then its title (and a line under it). */
export const pageHead = (title, sub = '', actions = '') =>
  `<header class="pagehead">
    <button class="icon-btn" data-action="back" aria-label="Back">${icon('arrowLeft')}</button>
    <div class="pagehead-title"><h1>${title}</h1>${sub ? `<span class="eyebrow">${sub}</span>` : ''}</div>
    ${actions}
  </header>`;

/** The moving light inside a green card: three soft blobs drifting under ribbed
 *  glass (exsy's mesh). Only transforms move, so the phone never redraws them. */
export const blobs = () => '<span class="mb mb1"></span><span class="mb mb2"></span><span class="mb mb3"></span><span class="mribs"></span>';
