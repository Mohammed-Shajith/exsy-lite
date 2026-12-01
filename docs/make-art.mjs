// Draws the README's art (docs/img) from the app's own fox and wordmark:
//   node docs/make-art.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { fox } from '../app/js/fox.js';

const MOTION = `<style>
.m-shadow{fill:rgba(0,0,0,.22)}
.m-body{animation:mbob 2.6s ease-in-out infinite;transform-origin:100px 198px}
.m-eyes{animation:blink 4.5s infinite;transform-origin:100px 93px}
.m-wave{animation:wave 1.2s ease-in-out infinite;transform-origin:129px 150px}
.m-float{animation:mfloat 2.2s ease-in-out infinite}
.m-pop{animation:pop 2.4s ease infinite;transform-origin:150px 66px}
.m-tick{stroke-dasharray:20;animation:tick 2.4s ease infinite}
.m-bob2{animation:mfloat 1.8s ease-in-out infinite}
.m-spark{animation:twinkle 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.m-tail{animation:tail 2.4s ease-in-out infinite;transform-origin:124px 172px}
.pose-cheer .m-body{animation:hop .9s ease-in-out infinite}
@keyframes mbob{50%{transform:translateY(-4px)}}
@keyframes blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes wave{50%{transform:rotate(-16deg)}}
@keyframes mfloat{50%{transform:translateY(-5px)}}
@keyframes pop{0%{transform:scale(0);opacity:0}15%,80%{transform:scale(1);opacity:1}100%{transform:scale(.9);opacity:0}}
@keyframes tick{0%{stroke-dashoffset:20}30%,100%{stroke-dashoffset:0}}
@keyframes twinkle{50%{opacity:.35}}
@keyframes tail{50%{transform:rotate(-7deg)}}
@keyframes hop{50%{transform:translateY(-10px)}}
</style>`;

/** The fox as a stand-alone SVG file, moving as it does in the app. */
const standalone = (pose, attrs) =>
  fox(pose).trim().replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" ${attrs} `).replace('<defs>', `${MOTION}<defs>`);

for (const pose of ['wave', 'cloud', 'phone', 'check', 'boxes', 'cheer']) {
  writeFileSync(new URL(`img/fox-${pose}.svg`, import.meta.url), standalone(pose, 'width="200" height="228"'));
}

const mark = /<path fill="currentColor" d="([^"]+)"/.exec(readFileSync(new URL('../app/js/ui.js', import.meta.url), 'utf8'))[1];
const stripes = Array.from({ length: 134 }, (_, i) => `<rect x="${i * 9}" width="2" height="360" fill="#000" opacity=".10"/>`).join('');
writeFileSync(new URL('img/banner.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 360" width="1200" height="360" role="img" aria-label="exsylite">
<defs>
  <radialGradient id="a"><stop offset="0" stop-color="#C9DB4A"/><stop offset="1" stop-color="#C9DB4A" stop-opacity="0"/></radialGradient>
  <radialGradient id="b"><stop offset="0" stop-color="#4FA82A"/><stop offset="1" stop-color="#4FA82A" stop-opacity="0"/></radialGradient>
  <clipPath id="card"><rect width="1200" height="360" rx="36"/></clipPath>
</defs>
<g clip-path="url(#card)">
  <rect width="1200" height="360" fill="#0F2E10"/>
  <circle cx="900" cy="40" r="330" fill="url(#a)" opacity=".75"/>
  <circle cx="180" cy="360" r="360" fill="url(#b)" opacity=".8"/>
  ${stripes}
  <svg x="70" y="82" width="332" height="81" viewBox="170 258 1430 350"><path fill="#FFFFFF" d="${mark}"/></svg>
  <g font-family="'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif" fill="#FFFFFF">
    <rect x="420" y="108" width="76" height="34" rx="17" fill="#C9DB4A"/>
    <text x="458" y="131" font-size="19" font-weight="700" text-anchor="middle" fill="#12200A">lite</text>
    <text x="70" y="228" font-size="34" font-weight="600">Your spending, in your own Drive.</text>
    <text x="70" y="272" font-size="22" opacity=".8">A private expense tracker for the browser. No servers.</text>
  </g>
  <svg x="905" y="50" width="250" height="285" viewBox="0 -18 200 228">${fox('wave').trim().replace(/^<svg[^>]*>/, MOTION).replace(/<\/svg>$/, '')}</svg>
</g>
</svg>
`);
console.log('art written');
