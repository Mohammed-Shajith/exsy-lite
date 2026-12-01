// A sheet that slides up from the bottom, over a dimmed page. Opens only
// when the user taps something - never on its own.

const root = document.getElementById('sheet-root');
let scrollY = 0;
let onKeyboard;

export function openSheet(html, mount) {
  closeSheet(true);
  // Keep the page where it was underneath (iOS scrolls it otherwise).
  scrollY = window.scrollY;
  document.body.style.top = `-${scrollY}px`;
  document.body.classList.add('locked');

  root.innerHTML = `<div class="scrim" data-close></div>
    <section class="sheet" role="dialog" aria-modal="true">
      <div class="grip" aria-hidden="true"></div>
      <div class="sheet-body">${html}</div>
    </section>`;
  const sheet = root.querySelector('.sheet');
  const body = sheet.querySelector('.sheet-body');
  // With the keyboard up, the field being typed in stays in sight inside the sheet
  // (iOS otherwise scrolls the page under it, and the field can end up off screen).
  const keepInView = () =>
    requestAnimationFrame(() => {
      const field = document.activeElement;
      if (!field || !sheet.contains(field) || field === sheet) return;
      if (window.scrollY) window.scrollTo(0, 0);
      const box = body.getBoundingClientRect();
      const r = field.getBoundingClientRect();
      if (r.top < box.top + 8) body.scrollTop -= box.top + 8 - r.top;
      else if (r.bottom > box.bottom - 8) body.scrollTop += r.bottom - (box.bottom - 8);
    });
  sheet.addEventListener('focusin', () => setTimeout(keepInView, 250));
  root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', () => closeSheet()));
  mount?.(sheet);
  requestAnimationFrame(() => root.classList.add('open'));

  // With the keyboard up, keep the sheet above it.
  const vv = window.visualViewport;
  if (vv) {
    onKeyboard = () => {
      const hidden = window.innerHeight - vv.height - vv.offsetTop;
      sheet.style.setProperty('--kb', `${Math.max(0, hidden)}px`);
      keepInView();
    };
    vv.addEventListener('resize', onKeyboard);
    vv.addEventListener('scroll', onKeyboard);
  }
  return sheet;
}

export function closeSheet(instant = false) {
  if (!root.firstChild) return;
  const vv = window.visualViewport;
  if (vv && onKeyboard) {
    vv.removeEventListener('resize', onKeyboard);
    vv.removeEventListener('scroll', onKeyboard);
  }
  document.activeElement?.blur?.();
  document.body.classList.remove('locked');
  document.body.style.top = '';
  window.scrollTo(0, scrollY);
  if (instant) {
    root.innerHTML = '';
    root.classList.remove('open');
    return;
  }
  root.classList.remove('open');
  setTimeout(() => {
    if (!root.classList.contains('open')) root.innerHTML = '';
  }, 260);
}
