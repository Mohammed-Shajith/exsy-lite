// The exsy fox - exsy's mascot, as the redesign drew it (redesign-web/js/mascot.js
// on branch prototype-green-vivid): a soft toy-like fox with the exsy X on its
// chest. fox(pose) returns an SVG string. Poses: wave, cloud, phone, check, boxes, cheer.

/** The exsy X, centred on 0,0 (about 690 by 410). */
export const X_PATH = 'M -306.0 -124.0 L -116.0 -124.0 L -32.5 -40.5 Q -24.0 -32.0 -15.5 -40.5 L 148.0 -204.0 L 338.0 -204.0 L 192.0 -58.0 L 44.5 -58.0 Q 32.5 -58.0 24.0 -49.5 L -39.0 13.5 Q -47.5 22.0 -59.5 22.0 L -160.0 22.0 Z M 306.0 124.0 L 116.0 124.0 L 32.5 40.5 Q 24.0 32.0 15.5 40.5 L -148.0 204.0 L -338.0 204.0 L -192.0 58.0 L -44.5 58.0 Q -32.5 58.0 -24.0 49.5 L 39.0 -13.5 Q 47.5 -22.0 59.5 -22.0 L 160.0 -22.0 Z';
const X = X_PATH;
  const INK = '#0F300E';
  const PAW = '#154513';
  let uid = 0;

export function fox(pose = 'wave') {
    const id = `fx${++uid}`;
    const g = (k) => `${id}-${k}`;

    const arm = (d, hand) => `<path d="${d}" fill="none" stroke="url(#${g('arm')})" stroke-width="14" stroke-linecap="round"/>
      <circle cx="${hand[0]}" cy="${hand[1]}" r="8" fill="${PAW}"/><circle cx="${hand[0] - 2}" cy="${hand[1] - 3}" r="2.5" fill="#FFFFFF" opacity=".25"/>`;
    const sparkle = (x, y, s, delay) =>
      `<path class="m-spark" style="animation-delay:${delay}s" transform="translate(${x} ${y}) scale(${s})"
         d="M0 -10 C1.5 -2 2 -1.5 10 0 C2 1.5 1.5 2 0 10 C-1.5 2 -2 1.5 -10 0 C-2 -1.5 -1.5 -2 0 -10Z" fill="#C9DB5A"/>`;

    const ARMS = {
      front: arm('M71 152 Q70 172 88 175', [88, 175]) + arm('M129 152 Q130 172 112 175', [112, 175]),
      down:  arm('M71 152 Q60 168 64 182', [64, 182]),
      up:    arm('M70 148 Q48 128 46 104', [46, 104]) + arm('M130 148 Q152 128 154 104', [154, 104]),
      lift:  arm('M70 148 Q30 112 58 26', [58, 26]) + arm('M130 148 Q170 112 142 26', [142, 26]),
    };
    const PROPS = {
      wave: () => ARMS.down + `<g class="m-wave">${arm('M129 150 Q156 130 162 102', [162, 102])}</g>` +
        sparkle(180, 70, 0.9, 0) + sparkle(24, 96, 0.6, 0.7),
      cloud: () => ARMS.lift + `<g class="m-float">
          <g fill="#FFFFFF"><circle cx="80" cy="6" r="15"/><circle cx="101" cy="-3" r="19"/><circle cx="121" cy="8" r="13"/><rect x="66" y="6" width="68" height="16" rx="8"/></g>
          <path d="M100 17 V3 M94 8 L100 2 L106 8" stroke="#3B901A" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
      phone: () => `<rect x="84" y="152" width="32" height="44" rx="7" fill="${INK}"/>
          <rect x="88" y="157" width="24" height="31" rx="3" fill="#C9DB5A"/>
          <rect x="91" y="162" width="18" height="4" rx="2" fill="#FFFFFF"/><rect x="91" y="170" width="12" height="4" rx="2" fill="#FFFFFF"/>` +
        ARMS.front + `<g class="m-pop"><rect x="140" y="36" width="56" height="26" rx="13" fill="#FFFFFF"/>
          <path d="M148 60 L142 72 L158 61Z" fill="#FFFFFF"/>
          <text x="168" y="54" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="12.5" fill="#215817">₹ 348</text></g>`,
      check: () => `<rect x="74" y="146" width="52" height="52" rx="7" fill="#F9ECC7" stroke="#2A6E14" stroke-width="2.5"/>
          <rect x="88" y="141" width="24" height="9" rx="3" fill="#2A6E14"/>
          ${[159, 172, 185].map((y, i) => `<path class="m-tick" style="animation-delay:${i * 0.35}s" d="M81 ${y} l4 4 l8 -8" stroke="#3B901A" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="97" y="${y - 2}" width="${i === 2 ? 14 : 22}" height="5" rx="2.5" fill="#E4F2D2"/>`).join('')}` + ARMS.front,
      boxes: () => `<g class="m-bob2"><rect x="66" y="156" width="32" height="32" rx="7" fill="#3B901A"/><rect x="74" y="164" width="16" height="4" rx="2" fill="#EEF6EF"/></g>
          <g class="m-bob2" style="animation-delay:.3s"><rect x="102" y="150" width="32" height="32" rx="7" fill="#C9DB5A"/><rect x="110" y="158" width="16" height="4" rx="2" fill="#FFFFFF"/></g>` + ARMS.front,
      cheer: () => ARMS.up + sparkle(26, 60, 0.9, 0) + sparkle(176, 52, 1, 0.4) + sparkle(170, 150, 0.6, 0.8) + sparkle(28, 150, 0.55, 1.1),
    };
    const happy = pose === 'wave' || pose === 'cheer';

    return `
    <svg class="mascot pose-${pose}" viewBox="0 -18 200 228" role="img" aria-label="exsy fox">
      <defs>
        <radialGradient id="${g('fur')}" cx=".35" cy=".28" r=".85">
          <stop offset="0" stop-color="#C9DB5A"/><stop offset=".45" stop-color="#6DB75C"/><stop offset="1" stop-color="#215817"/>
        </radialGradient>
        <radialGradient id="${g('cream')}" cx=".5" cy=".3" r=".8">
          <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F1F7E4"/>
        </radialGradient>
        <linearGradient id="${g('ear')}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${PAW}"/><stop offset=".3" stop-color="${PAW}"/><stop offset=".42" stop-color="#7DBE4A"/><stop offset="1" stop-color="#5F9933"/>
        </linearGradient>
        <linearGradient id="${g('tail')}" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stop-color="#215817"/><stop offset=".6" stop-color="#7DBE4A"/><stop offset="1" stop-color="#C5EBA3"/>
        </linearGradient>
        <linearGradient id="${g('arm')}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#6DB75C"/><stop offset="1" stop-color="#5F9933"/>
        </linearGradient>
      </defs>
      <ellipse class="m-shadow" cx="100" cy="200" rx="46" ry="7"/>
      <g class="m-body">
        <g class="m-tail">
          <path d="M122 178 C162 188 186 150 172 116 C166 101 150 99 146 113 C158 132 150 160 120 166 Z" fill="url(#${g('tail')})"/>
          <path d="M172 116 C166 101 150 99 146 113 C152 119 162 121 172 116 Z" fill="url(#${g('cream')})"/>
        </g>
        <ellipse cx="84" cy="192" rx="13" ry="8" fill="${PAW}"/><ellipse cx="116" cy="192" rx="13" ry="8" fill="${PAW}"/>
        <ellipse cx="100" cy="164" rx="34" ry="31" fill="url(#${g('fur')})"/>
        <ellipse cx="100" cy="172" rx="21" ry="20" fill="url(#${g('cream')})"/>
        <circle cx="100" cy="170" r="9.5" fill="#F9ECC7" stroke="#5F9933" stroke-width="1.5"/>
        <g transform="translate(100 170) scale(0.021)"><path d="${X}" fill="#3B901A"/></g>
        <ellipse cx="100" cy="135" rx="34" ry="8" fill="#154513" opacity=".28"/>
        <path d="M60 80 L52 30 Q54 22 61 27 L94 58 Z" fill="url(#${g('ear')})"/>
        <path d="M140 80 L148 30 Q146 22 139 27 L106 58 Z" fill="url(#${g('ear')})"/>
        <path d="M64 70 L60 44 L82 60 Z" fill="#D5EBBA" opacity=".9"/><path d="M136 70 L140 44 L118 60 Z" fill="#D5EBBA" opacity=".9"/>
        <ellipse cx="100" cy="94" rx="53" ry="44" fill="url(#${g('fur')})"/>
        <path d="M54 104 Q60 134 100 136 Q140 134 146 104 Q128 117 113 110 Q105 105 100 105 Q95 105 87 110 Q72 117 54 104 Z" fill="url(#${g('cream')})"/>
        <ellipse cx="78" cy="66" rx="17" ry="8" fill="#FFFFFF" opacity=".28" transform="rotate(-22 78 66)"/>
        <g class="m-eyes">
          <ellipse cx="80" cy="93" rx="8.5" ry="10.5" fill="${INK}"/><ellipse cx="120" cy="93" rx="8.5" ry="10.5" fill="${INK}"/>
          <circle cx="83" cy="88" r="3.2" fill="#FFFFFF"/><circle cx="123" cy="88" r="3.2" fill="#FFFFFF"/>
          <circle cx="77.5" cy="97" r="1.4" fill="#FFFFFF" opacity=".7"/><circle cx="117.5" cy="97" r="1.4" fill="#FFFFFF" opacity=".7"/>
        </g>
        <ellipse cx="100" cy="111" rx="6.5" ry="4.8" fill="${INK}"/><ellipse cx="98" cy="109.5" rx="2" ry="1.2" fill="#FFFFFF" opacity=".5"/>
        ${happy
          ? `<path d="M93 118 Q100 130 107 118 Z" fill="#2A6E14"/>`
          : `<path d="M93 118 Q96.5 122 100 118 Q103.5 122 107 118" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`}
        <ellipse cx="66" cy="112" rx="7" ry="4.5" fill="#FF3D6E" opacity=".28"/><ellipse cx="134" cy="112" rx="7" ry="4.5" fill="#FF3D6E" opacity=".28"/>
        ${PROPS[pose]()}
      </g>
    </svg>`;
}
