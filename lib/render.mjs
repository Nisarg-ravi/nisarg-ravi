import { pixelText, pixelWidth } from './font.mjs';

const W = 880;
const C = {
  green: '#3fb950', text: '#f0f6fc', body: '#c9d1d9', muted: '#8b949e',
  card: '#161b22', border: '#30363d', ink: '#0a0d16', cream: '#f3ead8',
  wood: '#6b4428', woodDark: '#4a2e1c', sun: '#f7d154',
};
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";
const NO_MOTION = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;
const svg = (w, h, body, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">\n${body}\n</svg>\n`;
const card = (h) => `<rect x="1" y="1" width="${W - 2}" height="${h - 2}" rx="16" fill="${C.card}" stroke="${C.border}"/>`;

// Small deterministic PRNG so the same repo always gets the same identicon.
function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const fmt = (n) => (n >= 10000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

function wrap(text, maxChars, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [''];
  for (const w of words) {
    const cur = lines[lines.length - 1];
    if (!cur) lines[lines.length - 1] = w;
    else if ((cur + ' ' + w).length <= maxChars) lines[lines.length - 1] = cur + ' ' + w;
    else lines.push(w);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, maxChars - 1) + '…';
  }
  return lines;
}

/* ───────────────────────────── the room ───────────────────────────── */

export function renderRoom(p) {
  const H = 450;
  const out = [];
  const css = `
    .scroll{animation:scroll ${Math.max(12, p.commits.length * 2.5 + 3)}s linear infinite}
    @keyframes scroll{to{transform:translateY(-${(p.commits.length + 1) * 14}px)}}
    .cloud{animation:drift 60s linear infinite}
    @keyframes drift{from{transform:translateX(-120px)}to{transform:translateX(220px)}}
    .min{animation:spin 60s steps(60) infinite}.hr{animation:spin 720s linear infinite}
    @keyframes spin{to{transform:rotate(360deg)}}
    .z1,.z2{animation:z 3s ease-out infinite;opacity:0}.z2{animation-delay:1.5s}
    @keyframes z{0%{opacity:0;transform:translate(0,0)}30%{opacity:1}100%{opacity:0;transform:translate(10px,-22px)}}
    .breathe{transform-box:fill-box;transform-origin:bottom;animation:breathe 3s ease-in-out infinite}
    @keyframes breathe{50%{transform:scaleY(1.07)}}
    .leaves{transform-origin:168px 311px;animation:sway 5s ease-in-out infinite}
    @keyframes sway{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}
    .glow{animation:flicker 7s steps(1) infinite}
    @keyframes flicker{0%,100%{opacity:.09}93%{opacity:.05}95%{opacity:.09}97%{opacity:.06}}
    .steam{animation:steam 2.6s ease-out infinite;opacity:0}.steam.b{animation-delay:1.3s}
    @keyframes steam{0%{opacity:0;transform:translateY(0)}40%{opacity:.6}100%{opacity:0;transform:translateY(-14px)}}
    .cursor{animation:blink 1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
    ${NO_MOTION}`;
  out.push(`<defs><style>${css}</style>
    <clipPath id="frame"><rect width="${W}" height="${H}" rx="14"/></clipPath>
    <clipPath id="sky"><rect x="41" y="56" width="191" height="148"/></clipPath>
    <clipPath id="screen"><rect x="338" y="121" width="220" height="125"/></clipPath>
  </defs><g clip-path="url(#frame)">`);

  // Wall with vertical wallpaper stripes.
  out.push(rect(0, 0, W, 352, '#1d2235'));
  for (let x = 18; x < W; x += 36) out.push(rect(x, 0, 18, 352, '#21273c'));

  // Window: sky, drifting cloud, sun, then the frame drawn over the top.
  out.push(rect(33, 48, 207, 164, C.ink));
  out.push(`<g clip-path="url(#sky)">${rect(41, 56, 191, 148, '#7cc4f5')}
    ${rect(166, 74, 20, 26, C.sun)}${rect(162, 78, 28, 18, C.sun)}${rect(170, 72, 12, 30, C.sun)}
    <g class="cloud">${rect(120, 70, 40, 12, '#fff')}${rect(128, 64, 22, 8, '#fff')}${rect(112, 76, 56, 8, '#fff')}</g></g>`);
  out.push(rect(133, 56, 8, 148, C.ink) + rect(41, 126, 191, 8, C.ink));
  out.push(rect(25, 212, 223, 11, C.wood) + rect(29, 223, 215, 3, C.woodDark));

  // Name sign, sized to the name.
  const name = p.name.toUpperCase();
  let s = 5;
  while (s > 2 && pixelWidth(name, s) > 300) s -= 0.5;
  const tw = pixelWidth(name, s), sw = tw + 40, sh = 7 * s + 24, sx = (W - sw) / 2, sy = 41;
  out.push(rect(sx + 5, sy + 5, sw, sh, '#141827'));
  out.push(`<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="${C.cream}" stroke="${C.ink}" stroke-width="4"/>`);
  out.push(pixelText(name, sx + 20, sy + 12, s, '#1d2235'));

  // Clock.
  out.push(`<circle cx="768" cy="64" r="27" fill="${C.cream}" stroke="${C.ink}" stroke-width="4"/>
    <g transform="translate(768 64)"><g transform="rotate(-60)"><g class="hr">${rect(-2, -13, 4, 13, C.ink)}</g></g>
    <g transform="rotate(60)"><g class="min">${rect(-1.5, -20, 3, 20, C.ink)}</g></g>${rect(-3, -3, 6, 6, C.ink)}</g>`);

  // Shelves with one book per language.
  out.push(rect(680, 176, 176, 10, C.wood) + rect(684, 186, 168, 3, C.woodDark));
  out.push(rect(680, 249, 176, 10, C.wood) + rect(684, 259, 168, 3, C.woodDark));
  const langs = p.languages.length ? p.languages : [{ name: 'Code', color: C.muted }];
  let bx = 690, shelf = 176;
  for (const l of langs.slice(0, 18)) {
    const r = rng(l.name);
    const bw = 12 + Math.floor(r() * 6), bh = 30 + Math.floor(r() * 18);
    if (bx + bw > 846) { if (shelf === 249) break; shelf = 249; bx = 690; }
    out.push(`<g><title>${esc(l.name)}</title>${rect(bx, shelf - bh, bw, bh, l.color)}${rect(bx, shelf - bh + 6, bw, 3, '#000', ' opacity=".25"')}${rect(bx, shelf - 12, bw, 3, '#000', ' opacity=".25"')}</g>`);
    bx += bw + 3;
  }
  if (shelf === 176) { // little cactus on the empty lower shelf
    out.push(rect(818, 233, 22, 16, '#a8653f') + rect(825, 213, 8, 20, '#2f9e44') + rect(819, 219, 6, 4, '#2f9e44') + rect(833, 216, 6, 4, '#2f9e44'));
  }

  // Lamp and its light cone.
  out.push(`<polygon class="glow" points="282,156 326,156 372,263 236,263" fill="${C.sun}" opacity=".09"/>`);
  out.push(rect(296, 156, 8, 107, '#5b6170') + rect(286, 258, 28, 5, '#5b6170'));
  out.push(rect(280, 136, 48, 20, C.sun) + rect(280, 136, 48, 4, '#ffe58a'));

  // Monitor with scrolling `git log`.
  out.push(rect(328, 111, 240, 145, '#3b4253') + rect(334, 117, 228, 133, '#0b1220'));
  out.push(rect(436, 256, 24, 7, '#2b3140'));
  const lines = [{ t: '$ git log --oneline', c: '#e6edf3' }, ...p.commits.map((c) => ({ t: `${c.repo}: ${c.message}`, c: '#5fd068' }))];
  if (lines.length === 1) lines.push({ t: 'nothing to commit, working tree clean', c: '#5fd068' });
  const block = (dy) => lines.map((l, i) => `<text x="344" y="${136 + dy + i * 14}" fill="${l.c}">${esc(l.t.slice(0, 48))}</text>`).join('');
  const bh = lines.length * 14;
  out.push(`<g clip-path="url(#screen)" font-family="${MONO}" font-size="10" font-weight="600"><g class="scroll">${block(0)}${block(bh)}${block(2 * bh)}</g></g>`);
  for (let y = 119; y < 250; y += 3) out.push(rect(334, y, 228, 1, '#000', ' opacity=".18"'));

  // Desk, mug, chair.
  out.push(rect(263, 263, 368, 14, '#7a4a2b') + rect(263, 263, 368, 3, '#8f5a36') + rect(271, 277, 352, 6, '#5c3720'));
  out.push(rect(279, 283, 12, 68, '#5c3720') + rect(603, 283, 12, 68, '#5c3720'));
  out.push(rect(553, 238, 24, 25, '#e6e0d2') + rect(553, 238, 24, 3, '#fffaf0') + rect(577, 244, 7, 3, '#e6e0d2') + rect(581, 244, 3, 12, '#e6e0d2') + rect(577, 253, 7, 3, '#e6e0d2'));
  out.push(`<g class="steam">${rect(559, 226, 3, 6, '#c9d1d9')}${rect(562, 222, 3, 5, '#c9d1d9')}</g><g class="steam b">${rect(568, 226, 3, 6, '#c9d1d9')}${rect(565, 222, 3, 5, '#c9d1d9')}</g>`);
  out.push(rect(494, 268, 14, 30, '#2b3140') + rect(494, 268, 14, 3, '#3a4255'));
  out.push(rect(438, 296, 74, 10, '#2b3140') + rect(438, 296, 74, 3, '#3a4255') + rect(467, 306, 12, 46, '#2b3140') + rect(447, 349, 52, 5, '#2b3140'));

  // Floor boards.
  out.push(rect(0, 351, W, 99, '#3a2a1f') + rect(0, 351, W, 7, C.wood));
  for (const y of [380, 404, 428]) out.push(rect(0, y, W, 3, '#2a1d15'));
  [[358, 380, 40], [383, 404, 150], [407, 428, 95], [431, 450, 10]].forEach(([y0, y1, off]) => {
    for (let x = off; x < W; x += 210) out.push(rect(x, y0, 3, y1 - y0, '#2a1d15'));
  });

  // Plant.
  out.push(`<g class="leaves">${rect(165, 246, 6, 66, '#2f9e44')}
    ${rect(145, 262, 20, 8, '#33a852')}${rect(145, 262, 20, 3, '#4cc767')}${rect(150, 290, 15, 7, '#33a852')}
    ${rect(171, 252, 22, 8, '#33a852')}${rect(171, 252, 22, 3, '#4cc767')}${rect(171, 276, 24, 8, '#33a852')}${rect(171, 276, 24, 3, '#4cc767')}</g>`);
  out.push(rect(144, 318, 48, 41, '#a8653f') + rect(140, 311, 56, 10, '#8a4f30'));

  // Sleeping cat.
  out.push(`<g>${rect(678, 346, 28, 5, '#e39a4c')}${rect(674, 340, 6, 9, '#e39a4c')}
    <g class="breathe">${rect(703, 332, 56, 24, '#e39a4c')}${rect(716, 332, 4, 10, '#c97b33')}${rect(728, 332, 4, 10, '#c97b33')}${rect(740, 332, 4, 10, '#c97b33')}</g>
    ${rect(749, 324, 28, 32, '#e39a4c')}${rect(751, 318, 6, 6, '#e39a4c')}${rect(769, 318, 6, 6, '#e39a4c')}
    ${rect(755, 334, 7, 2, '#5a3a1f')}${rect(766, 334, 7, 2, '#5a3a1f')}${rect(762, 340, 4, 3, '#d4756b')}</g>`);
  out.push(`<g class="z1">${pixelText('Z', 790, 294, 3, '#8b93a7')}</g><g class="z2">${pixelText('Z', 800, 284, 2, '#8b93a7')}</g>`);

  out.push(`<text x="${W - 14}" y="${H - 12}" text-anchor="end" font-family="${MONO}" font-size="10" fill="#fff" opacity=".45">@${esc(p.login)}</text>`);
  out.push('</g>');
  return svg(W, H, out.join('\n'), `${p.name}'s pixel room`);
}

/* ───────────────────────────── cards ───────────────────────────── */

function identicon(seed, x, y, size) {
  const r = rng(seed);
  const n = 10, cell = (size - 20) / n;
  let d1 = '', d2 = '';
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n / 2; col++) {
      const v = r();
      if (v > 0.5) continue;
      for (const c of [col, n - 1 - col]) {
        const seg = `M${x + 10 + c * cell} ${y + 10 + row * cell}h${cell}v${cell}h-${cell}z`;
        if (v < 0.36) d1 += seg; else d2 += seg;
      }
    }
  }
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="#1b2a40"/>
    <path d="${d1}" fill="#3b7bc0" shape-rendering="crispEdges"/><path d="${d2}" fill="#2c5b8f" shape-rendering="crispEdges"/>`;
}

export function renderAbout(p) {
  const H = 228;
  const top = p.languages[0]?.name;
  const recent = p.commits[0]?.repo || p.projects[0]?.name;
  const bio = p.bio || [top && `${top} developer.`, recent && `Working on ${recent} right now.`].filter(Boolean).join(' ') || 'Writing code.';
  const bioLines = wrap(bio, 64, 2);
  const avatar = p.avatar
    ? `<image href="${p.avatar}" x="726" y="58" width="118" height="118" preserveAspectRatio="xMidYMid slice" style="image-rendering:pixelated" image-rendering="pixelated"/>`
    : identicon(p.login, 726, 58, 118);
  return svg(W, H, `${card(H)}
    ${pixelText('> ABOUT', 36, 36, 2, C.green)}
    <text x="36" y="102" font-family="${SANS}" font-size="28" font-weight="800" fill="${C.text}">${esc(p.name)}</text>
    ${bioLines.map((l, i) => `<text x="36" y="${140 + i * 22}" font-family="${SANS}" font-size="16" fill="${C.body}">${esc(l)}</text>`).join('')}
    <text x="36" y="196" font-family="${MONO}" font-size="12" fill="${C.muted}">${p.followers} followers · ${p.repoCount} repositories · ★ ${p.stars} stars</text>
    <rect x="722" y="54" width="126" height="126" fill="#fff"/>${avatar}`, `About ${p.name}`);
}

export function renderStats(p) {
  const H = 84;
  const stats = [[fmt(p.commitCount), 'COMMITS'], [fmt(p.pullRequests), 'PULL REQS'], [fmt(p.stars), 'STARS'], [`${p.best}D`, 'BEST STREAK']];
  return svg(W, H, `${card(H)}${stats.map(([v, l], i) => {
    const x = 28 + i * 212;
    return pixelText(v, x, 16, 4, C.text) + pixelText(l, x, 52, 2, C.muted);
  }).join('')}`, stats.map(([v, l]) => `${v} ${l}`).join(', '));
}

export function renderProjects(p) {
  const list = p.projects.slice(0, 4);
  const rows = Math.max(1, Math.ceil(list.length / 2));
  const H = 60 + rows * 180;
  const head = pixelText('> PROJECTS', 0, 6, 4, C.green);
  const lx = pixelWidth('> PROJECTS', 4) + 18;
  const cards = list.map((r, i) => {
    const x = (i % 2) * 447 + 1, y = 60 + Math.floor(i / 2) * 180;
    const desc = wrap(r.description || 'A project in progress.', 34, 2);
    const lang = r.language?.name || '';
    const lw = lang.length * 6.6;
    return `<g transform="translate(${x} ${y})">
      <rect width="430" height="168" rx="12" fill="${C.card}" stroke="${C.border}"/>
      ${identicon(r.name, 14, 34, 100)}
      <text x="132" y="48" font-family="${MONO}" font-size="14" font-weight="700" fill="${C.text}">${esc(r.name.length > 30 ? r.name.slice(0, 29) + '…' : r.name)}</text>
      ${desc.map((l, j) => `<text x="132" y="${76 + j * 19}" font-family="${SANS}" font-size="13" fill="${C.muted}">${esc(l)}</text>`).join('')}
      ${pixelText(`* ${fmt(r.stars)}`, 132, 138, 2, C.green)}
      ${lang ? `<circle cx="${412 - lw - 10}" cy="146" r="6" fill="${r.language.color || C.muted}"/>
      <text x="412" y="150" text-anchor="end" font-family="${MONO}" font-size="11" fill="${C.muted}">${esc(lang)}</text>` : ''}
    </g>`;
  });
  return svg(W, H, `${head}<line x1="${lx}" y1="20" x2="${W}" y2="20" stroke="${C.border}" stroke-width="2" stroke-dasharray="6 5"/>${cards.join('')}`, `Projects: ${list.map((r) => r.name).join(', ')}`);
}

export function renderActivity(p) {
  const H = 260, weeks = 26, cell = 13, gap = 3;
  // Pad to whole weeks (Sunday first) and keep the last 26.
  const days = [...p.days];
  if (days.length) {
    const lastDow = new Date(days[days.length - 1].date + 'T00:00:00Z').getUTCDay();
    for (let i = lastDow + 1; i < 7; i++) days.push(null);
  }
  const shown = days.slice(-weeks * 7);
  const max = Math.max(1, ...shown.map((d) => d?.count || 0));
  const shade = (c) => (c <= 0 ? '#21262d' : ['#0e4429', '#006d32', '#26a641', '#39d353'][Math.min(3, Math.floor((c / max) * 4 - 1e-9))]);
  const cells = shown.map((d, i) => {
    if (!d) return '';
    const x = 36 + Math.floor(i / 7) * (cell + gap), y = 82 + (i % 7) * (cell + gap);
    return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${shade(d.count)}"><title>${d.date}: ${d.count}</title></rect>`;
  });
  const stat = (label, value, y) =>
    `<text x="520" y="${y}" font-family="${MONO}" font-size="10" letter-spacing="1.5" fill="${C.muted}">${label}</text>
     <text x="520" y="${y + 26}" font-family="${SANS}" font-size="22" font-weight="800" fill="${C.text}">${value}</text>`;
  return svg(W, H, `${card(H)}${pixelText('> ACTIVITY', 36, 36, 2, C.green)}${cells.join('')}
    ${stat('CURRENT STREAK', `${p.current} day${p.current === 1 ? '' : 's'}`, 86)}
    ${stat('BEST STREAK', `${p.best} day${p.best === 1 ? '' : 's'}`, 146)}
    ${stat('THIS YEAR', p.contributions, 206)}`, `Activity: ${p.contributions} contributions this year`);
}
