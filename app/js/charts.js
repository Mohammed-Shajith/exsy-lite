// Charts, as exsy draws them: a smooth line (Home's At a glance and
// Insights' month by month) you tap or drag along, the spending-pace arc,
// and the "where it went" ring. Plain SVG and HTML; dragging only moves
// the marker, and the page redraws once you let go.

import { styleOf } from './categories.js';
import { icon } from './ui.js';
import { state } from './main.js';
import * as f from './format.js';
import { niceMax } from './stats.js';

const W = 300;
const H = 150;
const charts = new Map();
let nextId = 0;
const lastDrawn = new Map(); // chart name -> the data it last drew in

/** Smooth curve through points (Catmull-Rom as cubic Béziers): one "C" per stretch. */
function stretches(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    out.push(`C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`);
  }
  return out;
}

/**
 * The line chart. [bubble](i) is the text over point i; [onPick](i) runs when
 * a point is chosen (after a drag ends). [dottedLast]: the last stretch is
 * still under way (this month).
 */
export function lineChart({ name = 'chart', labels, values, pick, bubble, onPick, dottedLast = false }) {
  const id = `c${++nextId}`;
  const n = values.length;
  const top = niceMax(Math.max(...values, 1) * 1.08, 10000);
  const pts = values.map((v, i) => ({ x: ((i + 0.5) / n) * W, y: H - 10 - (v / top) * (H - 46) }));
  const all = [{ x: 0, y: pts[0].y }, ...pts, { x: W, y: pts[n - 1].y }];
  const segs = stretches(all);
  const cut = dottedLast ? n - 1 : segs.length; // stretches drawn solid
  const solid = `M0 ${all[0].y.toFixed(1)} ${segs.slice(0, cut).join(' ')}`;
  const dotted = dottedLast ? `M${all[cut].x.toFixed(1)} ${all[cut].y.toFixed(1)} ${segs.slice(cut).join(' ')}` : '';
  const area = `M0 ${all[0].y.toFixed(1)} ${segs.join(' ')} L${W} ${H} L0 ${H} Z`;
  charts.set(id, { pts, n, pick, bubble, onPick, name, key: JSON.stringify([labels, values]) });
  const p = pts[pick];
  return `<div class="lchart" data-chart="${id}">
    <div class="lc-plot">
      <svg class="lc-back" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="${id}-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#C9DB4A" stop-opacity=".42"/><stop offset="1" stop-color="#C9DB4A" stop-opacity="0"/></linearGradient></defs>
        ${[0.32, 0.6, 0.88].map((g) => `<line class="lc-grid" x1="0" x2="${W}" y1="${(H * g).toFixed(1)}" y2="${(H * g).toFixed(1)}"/>`).join('')}
        <path class="lc-fill" d="${area}" fill="url(#${id}-fill)"/>
      </svg>
      <svg class="lc-front" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="${id}-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0">
          <stop class="lc-s1" offset="0"/><stop class="lc-s2" offset=".5"/><stop class="lc-s3" offset="1"/></linearGradient></defs>
        <path class="lc-glow" d="${solid}" transform="translate(0 3)"/>
        <path class="lc-line" d="${solid}" stroke="url(#${id}-line)"/>
        ${dotted ? `<path class="lc-line dotted" d="${dotted}" stroke="url(#${id}-line)"/>` : ''}
      </svg>
      <span class="lc-drop" style="left:${(p.x / W) * 100}%;top:${(p.y / H) * 100}%"></span>
      <span class="lc-dot" style="left:${(p.x / W) * 100}%;top:${(p.y / H) * 100}%"></span>
      <span class="lc-bubble">${bubble(pick)}</span>
    </div>
    <div class="lc-labels" style="grid-template-columns:repeat(${n},1fr)">${labels
      .map((l, i) => `<span class="${i === pick ? 'on' : ''}">${l}</span>`)
      .join('')}</div>
  </div>`;
}

/** Makes the charts just drawn into [view] follow taps and drags. */
export function mountCharts(view, fresh = false) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const watching = [];
  for (const el of view.querySelectorAll('[data-chart]')) {
    const c = charts.get(el.dataset.chart);
    charts.delete(el.dataset.chart);
    if (!c) continue;
    // Draws itself in on a new screen or when its figures change (D / W / M).
    if (!still && (fresh || lastDrawn.get(c.name) !== c.key)) {
      el.classList.add('wait');
      watching.push(el);
    }
    lastDrawn.set(c.name, c.key);
    const plot = el.querySelector('.lc-plot');
    const dot = el.querySelector('.lc-dot');
    const drop = el.querySelector('.lc-drop');
    const bub = el.querySelector('.lc-bubble');
    const labels = [...el.querySelectorAll('.lc-labels span')];
    let current = c.pick;

    const place = (i) => {
      const p = c.pts[i];
      const left = `${(p.x / W) * 100}%`;
      const topPct = `${(p.y / H) * 100}%`;
      dot.style.left = drop.style.left = left;
      dot.style.top = drop.style.top = topPct;
      bub.textContent = c.bubble(i);
      // The bubble sits over the marker, kept inside the card.
      const w = plot.clientWidth;
      const bw = bub.offsetWidth;
      const x = (p.x / W) * w;
      bub.style.left = `${Math.min(Math.max(x - bw / 2, 12), w - bw - 12)}px`;
      labels.forEach((l, n) => l.classList.toggle('on', n === i));
    };
    place(current);
    requestAnimationFrame(() => el.classList.add('glides')); // after the first placing

    // A sideways drag scrubs; a tap picks; an up-and-down swipe is the page scrolling.
    let start = null;
    let scrubbing = false;
    const indexAt = (clientX) => {
      const r = el.getBoundingClientRect();
      return Math.min(c.n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * c.n)));
    };
    el.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY };
      scrubbing = false;
    });
    el.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = Math.abs(e.clientX - start.x);
      const dy = Math.abs(e.clientY - start.y);
      if (!scrubbing && dx > 6 && dx > dy) {
        scrubbing = true;
        el.setPointerCapture?.(e.pointerId);
      }
      if (scrubbing) {
        const i = indexAt(e.clientX);
        if (i !== current) place((current = i));
      }
    });
    el.addEventListener('pointerup', (e) => {
      if (!start) return;
      const tap = !scrubbing && Math.abs(e.clientX - start.x) < 8 && Math.abs(e.clientY - start.y) < 8;
      if (tap) place((current = indexAt(e.clientX)));
      start = null;
      scrubbing = false;
      if (current !== c.pick) {
        c.pick = current;
        const chosen = current;
        // A tap's glide finishes before anything redraws.
        if (tap) setTimeout(() => c.onPick?.(chosen), 420);
        else c.onPick?.(chosen);
      }
    });
    el.addEventListener('pointercancel', () => {
      start = null;
      scrubbing = false;
      if (current !== c.pick) place((current = c.pick));
    });
  }

  // The pace arc, the ring and Insights' bars grow in the same way.
  if (fresh && !still) {
    for (const el of view.querySelectorAll('.pace-card, .ring-wrap, .cats')) {
      el.classList.add('wait');
      watching.push(el);
    }
  }
  onSight(watching);
}

/** The graphs that grow in when they scroll into view (exsy's "on sight"). */
function onSight(elements) {
  if (!elements.length) return;
  const play = (el) => {
    el.classList.add('draw');
    el.classList.remove('wait');
  };
  if (!('IntersectionObserver' in window)) return elements.forEach(play);
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      play(entry.target);
      io.unobserve(entry.target);
    }
  }, { threshold: 0.3 });
  elements.forEach((el) => io.observe(el));
}

/** The spending-pace arc: this month's day rate, with last month's as a tick. */
export function gauge(p) {
  const frac = Math.min(1, p.daily / p.max);
  const tick = p.lastDaily == null ? null : Math.min(1, p.lastDaily / p.max);
  // Points along the quadratic curve M12 76 Q160 8 308 80.
  const at = (u) => ({ x: (1 - u) ** 2 * 12 + 2 * (1 - u) * u * 160 + u * u * 308, y: (1 - u) ** 2 * 76 + 2 * (1 - u) * u * 8 + u * u * 80 });
  const knob = at(frac);
  const t = tick == null ? null : at(tick);
  return `<svg class="arc" viewBox="0 0 320 96" aria-hidden="true">
    <defs><linearGradient id="g-pace" gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="308" y2="0">
      <stop offset="0" stop-color="#8CAE24" stop-opacity=".35"/><stop offset=".55" stop-color="#C9DB4A"/><stop offset="1" stop-color="#F0F7B8"/></linearGradient>
      <filter id="g-glow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <path class="arc-track" d="M12 76 Q 160 8 308 80" fill="none" stroke-width="10" stroke-linecap="round"/>
    <path class="arc-fill" d="M12 76 Q 160 8 308 80" fill="none" stroke="url(#g-pace)" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="${(frac * 100).toFixed(1)} 100"/>
    ${t ? `<line class="arc-tick" x1="${t.x.toFixed(1)}" y1="${(t.y - 12).toFixed(1)}" x2="${t.x.toFixed(1)}" y2="${(t.y + 12).toFixed(1)}" stroke-width="2" stroke-linecap="round"/>
      <text class="arc-tick-label" x="${t.x.toFixed(1)}" y="${(t.y - 18).toFixed(1)}" text-anchor="middle">${f.monthShort(p.lastMonth).toUpperCase()}</text>` : ''}
    <circle class="arc-knob" r="8.5" cx="${knob.x.toFixed(1)}" cy="${knob.y.toFixed(1)}" filter="url(#g-glow)"/>
  </svg>`;
}

/** Where it went: a ring, the top category's share in the middle, and a legend. */
export function ringChart(slices) {
  if (!slices.length) return `<p class="muted-line">Nothing spent yet this month.</p>`;
  const tones = slices.map((s) => (s.others ? 3 : styleOf(state.categories.get(s.categoryId)).tone));
  let from = 0;
  const stops = slices
    .map((s, i) => {
      const to = from + s.fraction * 100;
      const gap = 1.2; // a hairline between slices
      const stop = `var(--t${tones[i]}b) ${from.toFixed(2)}% ${(to - gap).toFixed(2)}%, transparent ${(to - gap).toFixed(2)}% ${to.toFixed(2)}%`;
      from = to;
      return stop;
    })
    .join(', ');
  const top = slices[0];
  const topLabel = top.others ? 'Others' : styleOf(state.categories.get(top.categoryId)).label;
  return `<div class="ring-wrap">
      <div class="ring" style="background:conic-gradient(from -90deg, ${stops})"></div>
      <div class="ring-center"><b>${Math.round(top.fraction * 100)}%</b><span>${topLabel}</span></div>
    </div>
    <div class="legend">${slices
      .map((s, i) => `<span class="legend-row"><span class="dot tone-${tones[i]}"></span>${s.others ? 'Others' : styleOf(state.categories.get(s.categoryId)).label}</span>`)
      .join('')}</div>`;
}

/** "↘ 18% vs last week" */
export function deltaChip(change, label) {
  if (change == null || Math.round(change * 100) === 0) return '';
  return `<span class="chip">${icon(change < 0 ? 'trendingDown' : 'trendingUp')}${Math.abs(Math.round(change * 100))}% ${label}</span>`;
}
