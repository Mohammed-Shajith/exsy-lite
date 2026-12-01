// The welcome page, as exsy's sign-in screen: cards to swipe through, the
// waving fox and "Continue with Google". While Google's answer is being
// turned into your records, the fox holds a cloud.

import { icon, wordmark, blobs } from './ui.js';
import { fox } from './fox.js';
import { state, render } from './main.js';
import * as sync from './sync.js';

const CARDS = [
  ['zap', 'Every payment, in one tap', 'The amount first, like a UPI app - added in seconds.', 'mesh-leaf'],
  ['cloudUpload', 'Backed up to your Drive', "The same backup as exsy. Switch phones - nothing's lost.", 'mesh-teal'],
  ['layers', 'Split into spaces', 'Personal and Shop, apart in one sign-in.', 'mesh-gold'],
];

export function renderWelcome() {
  const busy = sync.status.busy;
  return `<section class="welcome">
    <div class="welcome-top">${wordmark}</div>
    <div class="feature-track">${CARDS.map(([ico, title, text, mesh], i) => `
      <article class="feature ${mesh}" style="--tilt:${i % 2 ? 3 : -3}deg">${blobs()}
        <span class="feature-ico">${icon(ico)}</span>
        <div><b>${title}</b><span>${text}</span></div>
      </article>`).join('')}</div>
    <div class="bank-dots feature-dots">${CARDS.map((_, i) => `<span class="${i === 0 ? 'on' : ''}"></span>`).join('')}</div>
    <h1 class="welcome-title">Welcome to <span class="name">exsy</span></h1>
    <p class="welcome-text">${busy ? 'Checking your Drive for a backup…' : 'Sign in with Google to keep your payments safe. They stay in this browser, and a copy goes to your own Google Drive.'}</p>
    <div class="welcome-fox">${fox(busy ? 'cloud' : 'wave')}</div>
    <button class="btn-google" data-action="signin"${busy ? ' disabled' : ''}>
      <span class="g-ball">${googleG}</span>${busy ? 'Signing in…' : 'Continue with Google'}<span class="go">${icon('arrowUpRight')}</span>
    </button>
    <p class="fine">No exsy servers. Your payments live only in this browser and your own Drive.<br><a href="about.html">About exsy</a> · <a href="privacy.html">Privacy policy</a></p>
    ${busy ? '' : '<button class="text-btn" data-action="tryout">Look around with sample payments first</button>'}
  </section>`;
}

export function bindWelcome(view) {
  const track = view.querySelector('.feature-track');
  track?.addEventListener('scroll', () => {
    const i = Math.round(track.scrollLeft / (track.firstElementChild.offsetWidth + 12));
    view.querySelectorAll('.feature-dots span').forEach((d, n) => d.classList.toggle('on', n === i));
  }, { passive: true });
  view.onclick = async (e) => {
    const a = e.target.closest('[data-action]')?.dataset.action;
    if (a === 'signin') return sync.signIn();
    if (a === 'tryout') {
      state.settings.set('lite_tryout', '1');
      const { setSetting } = await import('./store.js');
      await setSetting('lite_tryout', '1');
      render();
    }
  };
}

export const googleG = `<svg class="g" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>`;
