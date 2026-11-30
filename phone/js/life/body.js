// life/body.js — the body as a hologram: each attribute lights up a part of it
// (brain = INT, arms and legs = STR, heart = VIT, face = CHA, spine = WIL, inner light = SEL).
// The left half is drawn and mirrored.

const MIR = 'transform="translate(300,0) scale(-1,1)"';
const HALF = 'M150 22 C136 22 127 32 127 47 C127 58 131 66 138 71 C141 73 144 75 144 79 L143 86 C134 89 120 90 108 92 C96 94 88 102 87 114 C85 126 82 140 80 152 C78 166 76 178 75 188 C73 204 70 222 68 240 C67 250 65 258 64 266 C63 274 64 282 67 286 C71 288 74 284 75 278 C76 270 76 262 77 254 C80 236 85 216 88 198 C90 188 92 178 93 168 C95 154 98 140 102 130 L104 128 C105 150 106 170 110 196 C112 210 110 220 108 232 C106 250 104 270 106 296 C107 310 108 320 110 330 C106 345 107 360 112 376 C113 384 112 390 110 396 C109 402 116 404 126 403 L136 402 C137 396 136 390 136 384 C137 366 141 350 138 332 C138 322 138 316 139 308 C142 286 146 262 147 244 L150 242';
const STR_L = [
  'M143 87 C134 90 122 91 113 93 C124 97 136 98 147 99 L147 88 Z',
  'M110 93 C98 95 89 102 88 114 C88 123 90 131 94 137 C98 125 104 112 114 103 C116 99 115 95 110 93 Z',
  'M116 102 C127 99 140 99 148 100 L148 137 C138 144 121 144 108 135 C106 123 109 110 116 102 Z',
  'M93 139 C87 151 84 165 85 178 C89 183 94 181 95 175 C97 163 99 151 100 139 C98 134 95 134 93 139 Z',
  'M78 195 C74 211 71 228 70 243 C72 247 75 249 77 249 C80 233 84 216 87 200 C85 195 81 192 78 195 Z',
  'M110 242 C108 263 108 288 114 313 C120 317 128 317 134 313 C140 292 144 268 146 249 C134 247 122 245 110 242 Z',
  'M110 339 C107 352 109 366 114 377 L130 377 C134 364 137 350 136 337 C128 333 118 333 110 339 Z',
].map((d) => `<path d="${d}"/>`).join('');
const WIL_L = `<path d="M108 141 C111 160 114 180 118 205 L131 205 L131 147 C123 144 115 142 108 141 Z"/>
<rect x="134" y="146" width="13" height="15" rx="3"/><rect x="134" y="164" width="13" height="16" rx="3"/><rect x="134" y="183" width="13" height="16" rx="3"/>
<path d="M134 203 L147 203 L147 236 C141 230 136 220 134 203 Z"/>`;
const DEF_L = ['M108 135 C121 144 138 144 148 137', 'M94 137 C98 125 104 112 114 103', 'M95 175 C97 163 99 151 100 139', 'M143 74 C145 80 147 86 149 93', 'M88 116 C92 112 98 106 106 100',
  'M66 284 L67 276 M70 286 L71 278 M73 284 L73 276', 'M128 252 C126 272 124 292 125 312', 'M118 322 C122 328 130 328 134 322', 'M122 341 C121 353 122 365 124 376', 'M147 93 C138 92 126 94 116 97', 'M82 226 C80 236 78 244 76 250'].map((d) => `<path d="${d}"/>`).join('');
const GYRI = ['M150 27 V55', 'M136 40 C140 36 144 40 142 46', 'M158 38 C162 34 166 40 162 46', 'M138 50 C142 47 146 51 148 49', 'M152 49 C156 46 160 51 164 48',
  'M141 33 C145 30 148 34 147 38', 'M153 34 C157 30 160 33 159 37'].map((d) => `<path d="${d}"/>`).join('');
const LUNG_L = 'M146 105 C134 105 123 113 121 128 C119 141 121 151 125 157 C133 155 141 149 146 141 Z';
const HEART = 'M156 121 C151 113 139 117 141 128 C142 136 150 143 157 149 C164 143 171 136 171 128 C172 118 161 115 156 121 Z';
const BRAIN = 'M131 46 C131 32 140 26 150 26 C160 26 169 32 169 46 C169 52 165 56 160 56 L140 56 C135 56 131 52 131 46 Z';

export const TAGPOS = { sel: { pt: [146, 112], box: [6, 121] }, int: { pt: [163, 38], box: [236, 14] }, vit: { pt: [163, 130], box: [236, 110] },
  str: { pt: [180, 282], box: [236, 292] }, cha: { pt: [139, 64], box: [6, 52] }, wil: { pt: [140, 174], box: [6, 190] } };

export function bodySvg() {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  let lines = ''; for (let y = 24; y < 408; y += 5) lines += `<line x1="60" x2="240" y1="${y}" y2="${y}"/>`;
  let spine = ''; for (let y = 88; y <= 232; y += 7) spine += `<rect x="147.5" y="${y}" width="5" height="4.5" rx="1.5"/>`;
  let sparks = '';
  [[140, 36], [158, 32], [146, 46], [162, 44], [152, 30], [138, 48], [164, 38]].forEach(([x, y]) => {
    sparks += `<circle cx="${x}" cy="${y}" r="1.3" fill="#FFFFFF" class="lr-spk" style="--d:${(1.2 + rnd() * 1.6).toFixed(2)}s;animation-delay:-${(rnd() * 2).toFixed(2)}s"/>`;
  });
  let parts = '';
  for (let i = 0; i < 14; i++) { const x = (96 + rnd() * 108).toFixed(0); parts += `<circle cx="${x}" cy="408" r="${(0.8 + rnd() * 1.2).toFixed(1)}" fill="${i % 3 ? '#4FB3BF' : '#B04C7C'}" class="lr-rise" style="--d:${(3 + rnd() * 4).toFixed(1)}s;animation-delay:-${(rnd() * 6).toFixed(1)}s"/>`; }
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6;
    return `<line x1="${(150 + Math.cos(a) * 9).toFixed(1)}" y1="${(112 + Math.sin(a) * 9).toFixed(1)}" x2="${(150 + Math.cos(a) * (i % 2 ? 15 : 20)).toFixed(1)}" y2="${(112 + Math.sin(a) * (i % 2 ? 15 : 20)).toFixed(1)}"/>`;
  }).join('');
  return `<svg class="lr-body" viewBox="0 0 300 430" role="img" aria-label="Hologramm deines Körpers mit sechs Attributen">
<defs>
  <linearGradient id="lrBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FB3BF" stop-opacity="0"/><stop offset="1" stop-color="#4FB3BF" stop-opacity=".16"/></linearGradient>
  <linearGradient id="lrScan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FB3BF" stop-opacity="0"/><stop offset=".85" stop-color="#4FB3BF" stop-opacity=".3"/><stop offset="1" stop-color="#C5CDD3" stop-opacity=".7"/></linearGradient>
  <clipPath id="lrBodyClip"><path d="${HALF} L150 22 Z"/><path d="${HALF} L150 22 Z" ${MIR}/></clipPath>
</defs>
<path d="M88 410 L124 64 L176 64 L212 410 Z" fill="url(#lrBeam)"/>
<ellipse cx="150" cy="410" rx="82" ry="12" fill="none" stroke="#4FB3BF" stroke-opacity=".55" stroke-dasharray="7 6" class="lr-ringrot"/>
<ellipse cx="150" cy="410" rx="58" ry="8" fill="#4FB3BF" fill-opacity=".08" stroke="#4FB3BF" stroke-opacity=".9"/>
<ellipse cx="150" cy="410" rx="30" ry="4" fill="#4FB3BF" fill-opacity=".25"/>
<g class="lr-holo">
  <g fill="#0D1216"><path id="lrHF" d="${HALF} L150 22 Z"/><use href="#lrHF" ${MIR}/></g>
  <g clip-path="url(#lrBodyClip)"><g stroke="#4FB3BF" stroke-opacity=".08" stroke-width=".6">${lines}</g></g>
  <g id="r-cha" class="reg" data-attr="cha"><ellipse cx="150" cy="48" rx="20" ry="23"/></g>
  <g id="r-wil" class="reg" data-attr="wil"><g id="lrWilL">${WIL_L}</g><use href="#lrWilL" ${MIR}/>${spine}</g>
  <g id="r-str" class="reg" data-attr="str"><g id="lrStrL">${STR_L}</g><use href="#lrStrL" ${MIR}/></g>
  <g id="r-vit" class="reg" data-attr="vit"><g class="lr-breath" opacity=".6"><path id="lrLungL" d="${LUNG_L}"/><use href="#lrLungL" ${MIR}/></g><g class="lr-beat" id="lr-heart"><path d="${HEART}"/></g></g>
  <g id="r-int" class="reg" data-attr="int"><path d="${BRAIN}"/></g>
  <g id="lr-soulrays" class="lr-spinr" stroke-width=".7" pointer-events="none">${rays}</g>
  <g id="r-sel" class="reg" data-attr="sel"><circle id="lr-soulcore" cx="150" cy="112" r="6"/></g>
  <g fill="none" stroke="#07090B" stroke-width=".9" stroke-opacity=".75" stroke-linecap="round" pointer-events="none"><g id="lrDefL">${DEF_L}</g><use href="#lrDefL" ${MIR}/>${GYRI}
    <path d="M151 117 C150 108 157 105 162 109 M156 115 V106"/></g>
  <path id="lr-nerve" d="M150 56 V238" class="lr-signal" stroke="#4FB3BF" stroke-width="1.3" fill="none" pointer-events="none"/>
  <g pointer-events="none">${sparks}</g>
  <g id="lr-eyes" pointer-events="none"><rect x="138" y="59" width="8" height="2.4" rx="1"/><rect x="154" y="59" width="8" height="2.4" rx="1"/></g>
  <g fill="none" stroke="#4FB3BF" stroke-opacity=".7" stroke-width="1.1" pointer-events="none"><path id="lrHS" d="${HALF}"/><use href="#lrHS" ${MIR}/></g>
  <g id="lr-aura" class="lr-aura" fill="none" stroke-width="3.4" pointer-events="none"><use href="#lrHS"/><use href="#lrHS" ${MIR}/></g>
  <g clip-path="url(#lrBodyClip)" pointer-events="none"><rect class="lr-scanband" x="0" y="0" width="300" height="36" fill="url(#lrScan)"/></g>
</g>
<g pointer-events="none">${parts}</g>
<g id="lr-htags"></g>
</svg>`;
}
