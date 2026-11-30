// life/scene.js — the city at night at the top of "Heute": smog lit from below,
// towers with a few lit windows, two search lights, a flying car, a flickering
// pink sign, rain and a wet street. Drawn once as SVG; the colours come from
// the chosen scheme (CSS variables --sky-a … --sign in theme.css).

export function sceneSvg() {
  let seed = 23;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const W = 400; const H = 170; const f = (n) => n.toFixed(0);
  const fill = (v) => `style="fill:var(${v})"`;
  const stop = (o, v) => `<stop offset="${o}" style="stop-color:var(${v})"/>`;
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="lrHaze" x1="0" y1="0" x2="0" y2="1">${stop('0', '--sky-a')}${stop('.32', '--sky-b')}${stop('.58', '--haze-a')}${stop('.8', '--haze-b')}${stop('1', '--haze-c')}</linearGradient>
  <radialGradient id="lrGlow" cx=".5" cy="1" r=".7">${stop('0', '--haze-c')}<stop offset="1" stop-opacity="0" style="stop-color:var(--haze-c)"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#lrHaze)"/>
  <ellipse cx="200" cy="${H}" rx="230" ry="70" fill="url(#lrGlow)" opacity=".55"/>
  <g class="lr-sbeam" style="transform-origin:120px ${H}px"><polygon points="112,${H} 92,0 132,0" ${fill('--win-a')} opacity=".06"/></g>
  <g class="lr-sbeam b" style="transform-origin:300px ${H}px"><polygon points="294,${H} 280,0 312,0" ${fill('--win-b')} opacity=".05"/></g>`;
  // far towers: tall, thin, against the lit smog
  let x = -6;
  while (x < W) {
    const w = 10 + rnd() * 18; const hh = 50 + rnd() * 70;
    s += `<rect x="${f(x)}" y="${f(H - hh - 18)}" width="${f(w)}" height="${f(hh + 18)}" ${fill('--tower-far')}/>`;
    if (rnd() > 0.7) s += `<rect x="${f(x + w / 2 - 0.5)}" y="${f(H - hh - 30)}" width="1" height="12" ${fill('--tower-far')}/><circle cx="${f(x + w / 2)}" cy="${f(H - hh - 31)}" r="1.1" ${fill('--sign')} class="lr-win" style="--d:${(2 + rnd() * 3).toFixed(1)}s"/>`;
    x += w + 3;
  }
  // a big block in the middle distance, with rows of light
  s += `<rect x="150" y="54" width="70" height="${H - 54}" ${fill('--tower-far')}/>`;
  for (let wy = 64; wy < H - 20; wy += 9) s += `<rect x="156" y="${wy}" width="58" height="1" ${fill('--win-a')} opacity="${(0.08 + rnd() * 0.22).toFixed(2)}"/>`;
  // near towers with a few lit windows
  x = -10;
  let signDone = false;
  while (x < W) {
    const w = 26 + rnd() * 34; const hh = 40 + rnd() * 56; const y = H - hh;
    s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(hh)}" ${fill('--tower-near')}/>`;
    for (let wy = y + 7; wy < H - 10; wy += 7) {
      for (let wx = x + 4; wx < x + w - 4; wx += 6) {
        if (rnd() > 0.88) {
          const v = rnd() > 0.72 ? '--win-b' : '--win-a';
          s += `<rect x="${f(wx)}" y="${f(wy)}" width="2.5" height="2" ${fill(v)} opacity="${(0.25 + rnd() * 0.45).toFixed(2)}"${rnd() > 0.9 ? ` class="lr-win" style="--d:${(6 + rnd() * 9).toFixed(1)}s"` : ''}/>`;
        }
      }
    }
    if (!signDone && x > 230 && w > 30) {
      signDone = true;
      s += `<g class="lr-broken"><rect x="${f(x + w - 16)}" y="${f(y + 8)}" width="12" height="40" ${fill('--sign')} opacity=".22"/>`
        + `<rect x="${f(x + w - 16)}" y="${f(y + 8)}" width="12" height="40" fill="none" style="stroke:var(--sign)" stroke-opacity=".7" stroke-width=".7"/>`
        + `<rect x="${f(x + w - 13)}" y="${f(y + 13)}" width="6" height="2" ${fill('--sign')} opacity=".8"/><rect x="${f(x + w - 13)}" y="${f(y + 19)}" width="6" height="2" ${fill('--sign')} opacity=".8"/>`
        + `<rect x="${f(x + w - 13)}" y="${f(y + 25)}" width="6" height="2" ${fill('--sign')} opacity=".8"/></g>`;
    }
    x += w + 1;
  }
  // the wet street: a dark band with the reflections of the lights
  s += `<rect x="0" y="${H - 12}" width="${W}" height="12" ${fill('--sky-a')} opacity=".85"/>
  <rect x="96" y="${H - 11}" width="44" height="11" ${fill('--win-a')} opacity=".07"/><rect x="250" y="${H - 11}" width="36" height="11" ${fill('--sign')} opacity=".06"/>
  <g class="lr-spinner" style="--d:31s"><rect x="0" y="46" width="11" height="2" fill="#E9E2D6" opacity=".75"/><rect x="11" y="46.4" width="2.5" height="1.2" ${fill('--sign')}/></g>
  <g class="lr-spinner b" style="--d:47s"><rect x="0" y="70" width="7" height="1.5" fill="#E9E2D6" opacity=".45"/></g>`;
  s += '<g stroke="#B9C4CC" stroke-opacity=".22" stroke-width=".55">';
  for (let i = 0; i < 70; i++) {
    const rx = rnd() * (W + 40); const ry = -rnd() * H;
    s += `<line class="lr-drop" x1="${f(rx)}" y1="${f(ry)}" x2="${f(rx - 2)}" y2="${f(ry + 10)}" style="--d:${(0.6 + rnd() * 0.4).toFixed(2)}s;animation-delay:-${rnd().toFixed(2)}s"/>`;
  }
  s += '</g></svg>';
  return s;
}
