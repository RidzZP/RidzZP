// Builds the SVG cards in profile/cards and the root README.md.
// Zero dependencies. Needs Node 18+. Set GITHUB_TOKEN for live stats;
// without it the last saved stats in profile/stats.json are reused.
import { writeFileSync, readFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { profile, experience, projects, moreProjects, stack, education, certifications } from './data.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cardsDir = join(here, 'cards');
const statsFile = join(here, 'stats.json');

/* ---------- design tokens ---------- */
const C = {
  bg: '#0A0E1A',
  surface: '#0F1424',
  surface2: '#151B2E',
  line: '#232B45',
  text: '#E6E9F2',
  muted: '#8A93AD',
  dim: '#5B6480',
  cyan: '#22D3EE',
  violet: '#A78BFA',
  pink: '#F472B6',
  green: '#34D399',
};
const SANS = "'Inter','Segoe UI',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif";
const MONO = "'JetBrains Mono','SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace";
const PAD = 8; // outer transparent gutter so tiles don't touch in the README

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textW = (s, size, mono = false) => String(s).length * size * (mono ? 0.61 : 0.56);
const fmt = (n) => Number(n).toLocaleString('en-US');

function wrap(text, size, maxW, maxLines = 3) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (textW(next, size) > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
  }
  return lines;
}

function defs(id) {
  return `
  <defs>
    <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="${C.violet}"/><stop offset="1" stop-color="${C.pink}"/>
    </linearGradient>
    <linearGradient id="${id}-card" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.surface2}"/><stop offset="1" stop-color="${C.surface}"/>
    </linearGradient>
    <linearGradient id="${id}-edge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.cyan}" stop-opacity=".55"/><stop offset=".35" stop-color="${C.line}"/><stop offset="1" stop-color="${C.line}"/>
    </linearGradient>
    <radialGradient id="${id}-glow" cx=".1" cy="0" r=".9">
      <stop offset="0" stop-color="${C.violet}" stop-opacity=".16"/><stop offset="1" stop-color="${C.violet}" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

function svg(w, h, id, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" role="img" aria-labelledby="${id}-t">
  <title id="${id}-t">${esc(title)}</title>${defs(id)}
  <style>
    .s{font-family:${SANS}} .m{font-family:${MONO}}
    @keyframes rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
    .rise{animation:rise .7s ease-out both}
  </style>
${body}
</svg>
`;
}

// Card frame: glass panel with gradient edge + soft glow.
function frame(id, w, h, r = 18) {
  const x = PAD, y = PAD, iw = w - PAD * 2, ih = h - PAD * 2;
  return `
  <rect x="${x}" y="${y}" width="${iw}" height="${ih}" rx="${r}" fill="url(#${id}-card)"/>
  <rect x="${x}" y="${y}" width="${iw}" height="${ih}" rx="${r}" fill="url(#${id}-glow)"/>
  <rect x="${x + 0.5}" y="${y + 0.5}" width="${iw - 1}" height="${ih - 1}" rx="${r - 0.5}" stroke="url(#${id}-edge)"/>`;
}

function label(x, y, text, id) {
  return `<text x="${x}" y="${y}" class="m" font-size="12" letter-spacing="1.5" fill="${C.muted}"><tspan fill="url(#${id}-g)">//</tspan> ${esc(text.toUpperCase())}</text>`;
}

function chip(x, y, text, { size = 12, color = C.muted, bg = '#1A2138', stroke = C.line, mono = true } = {}) {
  const w = Math.round(textW(text, size, mono) + 20);
  const h = size + 12;
  return {
    w,
    svg: `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${bg}" stroke="${stroke}"/><text x="${x + w / 2}" y="${y + h / 2 + size * 0.35}" text-anchor="middle" class="${mono ? 'm' : 's'}" font-size="${size}" fill="${color}">${esc(text)}</text></g>`,
  };
}

function chipRow(x, y, items, maxW, opts) {
  let cx = x, out = '';
  for (const t of items) {
    const c = chip(cx, y, t, opts);
    if (cx + c.w > x + maxW) break;
    out += c.svg;
    cx += c.w + 8;
  }
  return out;
}

/* ---------- data ---------- */
async function gql(query, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function loadStats() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) {
    if (existsSync(statsFile)) return JSON.parse(readFileSync(statsFile, 'utf8'));
    throw new Error('No GITHUB_TOKEN and no cached stats.json');
  }
  const login = profile.login;
  const base = await gql(`{
    user(login:"${login}") {
      createdAt
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100, orderBy: {field: PUSHED_AT, direction: DESC}) {
        totalCount
        nodes {
          name description url pushedAt stargazerCount forkCount
          primaryLanguage { name color }
          languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } }
        }
      }
    }
  }`, token);
  const u = base.user;
  const startYear = new Date(u.createdAt).getUTCFullYear();
  const thisYear = new Date().getUTCFullYear();
  const parts = [];
  for (let y = startYear; y <= thisYear; y++) {
    parts.push(`y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }`);
  }
  const years = (await gql(`{ user(login:"${login}") { ${parts.join('\n')} } }`, token)).user;

  const perYear = {};
  const days = [];
  for (let y = startYear; y <= thisYear; y++) {
    const cal = years[`y${y}`].contributionCalendar;
    perYear[y] = cal.totalContributions;
    for (const w of cal.weeks) for (const d of w.contributionDays) days.push(d);
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const today = new Date().toISOString().slice(0, 10);
  const past = days.filter((d) => d.date <= today);

  let longest = 0, run = 0;
  for (const d of past) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  for (let i = past.length - 1; i >= 0; i--) {
    if (past[i].contributionCount > 0) current++;
    else if (i === past.length - 1) continue; // today may still be empty
    else break;
  }

  const langs = {};
  for (const r of u.repositories.nodes) {
    for (const e of r.languages.edges) {
      const k = e.node.name;
      langs[k] = langs[k] || { name: k, color: e.node.color || C.muted, size: 0 };
      langs[k].size += e.size;
    }
  }
  const langList = Object.values(langs).sort((a, b) => b.size - a.size);

  const repos = u.repositories.nodes
    .filter((r) => r.name.toLowerCase() !== login.toLowerCase())
    .slice(0, 6)
    .map((r) => ({
      name: r.name,
      description: r.description,
      url: r.url,
      pushedAt: r.pushedAt,
      stars: r.stargazerCount,
      language: r.primaryLanguage,
    }));

  const stats = {
    generatedAt: new Date().toISOString(),
    total: Object.values(perYear).reduce((a, b) => a + b, 0),
    perYear,
    longest,
    current,
    repos: u.repositories.totalCount,
    stars: u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0),
    followers: u.followers.totalCount,
    languages: langList,
    recent: repos,
    lastDays: past.slice(-26 * 7),
  };
  writeFileSync(statsFile, JSON.stringify(stats, null, 2) + '\n');
  return stats;
}

/* ---------- cards ---------- */
const cards = {};

cards.hero = () => {
  const id = 'hero', W = 1200, H = 380;
  const lines = profile.taglines;
  const n = lines.length, per = 3; // seconds per tagline
  const total = n * per;
  const rot = lines
    .map((t, i) => {
      const a = ((i * per) / total) * 100, b = (((i + 1) * per) / total) * 100;
      const kf = `@keyframes tl${i}{0%,${Math.max(a - 0.01, 0).toFixed(2)}%{opacity:0;transform:translateY(8px)}${(a + 3).toFixed(2)}%,${(b - 4).toFixed(2)}%{opacity:1;transform:none}${b.toFixed(2)}%,100%{opacity:0;transform:translateY(-8px)}}`;
      return { kf, el: `<text x="72" y="236" class="m" font-size="19" fill="${C.text}" style="animation:tl${i} ${total}s linear infinite;opacity:0"><tspan fill="${C.cyan}">❯</tspan> ${esc(t)}</text>` };
    });
  const domains = profile.domains;
  let dx = 72, dchips = '';
  for (const d of domains) {
    const c = chip(dx, 300, d, { size: 12, color: C.text, bg: '#141A2E' });
    dchips += c.svg;
    dx += c.w + 8;
  }
  const body = `
  <style>
    ${rot.map((r) => r.kf).join('\n    ')}
    @keyframes drift1{0%,100%{transform:translate(0,0)}50%{transform:translate(-60px,30px)}}
    @keyframes drift2{0%,100%{transform:translate(0,0)}50%{transform:translate(50px,-25px)}}
    @keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
    @keyframes pulse{0%,100%{opacity:.35;r:9}50%{opacity:0;r:15}}
    .b1{animation:drift1 14s ease-in-out infinite}.b2{animation:drift2 18s ease-in-out infinite}
    .cur{animation:blink 1.1s step-end infinite}
    .pulse{animation:pulse 2.2s ease-out infinite}
  </style>
  <clipPath id="hero-clip"><rect x="${PAD}" y="${PAD}" width="${W - PAD * 2}" height="${H - PAD * 2}" rx="24"/></clipPath>
  <g clip-path="url(#hero-clip)">
    <rect width="${W}" height="${H}" fill="${C.bg}"/>
    <g class="b1"><circle cx="980" cy="60" r="260" fill="${C.violet}" opacity=".22" filter="url(#hero-blur)"/></g>
    <g class="b2"><circle cx="760" cy="380" r="220" fill="${C.cyan}" opacity=".16" filter="url(#hero-blur)"/></g>
    <circle cx="1180" cy="330" r="160" fill="${C.pink}" opacity=".12" filter="url(#hero-blur)"/>
    <g opacity=".07" stroke="${C.text}">
      ${Array.from({ length: 30 }, (_, i) => `<line x1="${i * 42}" y1="0" x2="${i * 42}" y2="${H}"/>`).join('')}
      ${Array.from({ length: 10 }, (_, i) => `<line x1="0" y1="${i * 42}" x2="${W}" y2="${i * 42}"/>`).join('')}
    </g>
  </g>
  <filter id="hero-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>
  <rect x="${PAD + 0.5}" y="${PAD + 0.5}" width="${W - PAD * 2 - 1}" height="${H - PAD * 2 - 1}" rx="23.5" stroke="url(#hero-edge)"/>

  <g class="rise">
    <circle cx="80" cy="72" r="5" fill="${C.green}"/><circle class="pulse" cx="80" cy="72" r="9" fill="${C.green}"/>
    <text x="96" y="77" class="m" font-size="13" fill="${C.muted}">now @ <tspan fill="${C.text}">${esc(profile.now.company)}</tspan>  ·  ${esc(profile.location)}</text>
    <text x="70" y="150" class="s" font-size="64" font-weight="800" letter-spacing="-2" fill="${C.text}">${esc(profile.name)}</text>
    <text x="72" y="192" class="s" font-size="26" font-weight="600" fill="url(#hero-g)">${esc(profile.role)} · ${esc(profile.years)} years</text>
    ${rot.map((r) => r.el).join('\n    ')}
    <text x="72" y="284" class="m" font-size="11" letter-spacing="1.5" fill="${C.dim}">SHIPPED ACROSS</text>
    ${dchips}
  </g>

  <g transform="translate(840 60)"><g class="rise" style="animation-delay:.2s">
    <rect width="300" height="260" rx="16" fill="#0B1020" fill-opacity=".85" stroke="${C.line}"/>
    <circle cx="22" cy="22" r="5" fill="#FF5F57"/><circle cx="40" cy="22" r="5" fill="#FEBC2E"/><circle cx="58" cy="22" r="5" fill="#28C840"/>
    <text x="280" y="26" text-anchor="end" class="m" font-size="11" fill="${C.dim}">ridz.ts</text>
    <line x1="0" y1="42" x2="300" y2="42" stroke="${C.line}"/>
    <g class="m" font-size="13">
      <text x="20" y="72" fill="${C.violet}">const <tspan fill="${C.text}">ridz</tspan> <tspan fill="${C.muted}">=</tspan> <tspan fill="${C.muted}">{</tspan></text>
      <text x="36" y="98" fill="${C.cyan}">stack<tspan fill="${C.muted}">:</tspan> <tspan fill="${C.green}">"fullstack"</tspan><tspan fill="${C.muted}">,</tspan></text>
      <text x="36" y="122" fill="${C.cyan}">frontend<tspan fill="${C.muted}">:</tspan> <tspan fill="${C.green}">"React/Next"</tspan><tspan fill="${C.muted}">,</tspan></text>
      <text x="36" y="146" fill="${C.cyan}">backend<tspan fill="${C.muted}">:</tspan> <tspan fill="${C.green}">"Node/Go/.NET"</tspan><tspan fill="${C.muted}">,</tspan></text>
      <text x="36" y="170" fill="${C.cyan}">infra<tspan fill="${C.muted}">:</tspan> <tspan fill="${C.green}">"Azure/GCP/K8s"</tspan><tspan fill="${C.muted}">,</tspan></text>
      <text x="36" y="194" fill="${C.cyan}">openToTalk<tspan fill="${C.muted}">:</tspan> <tspan fill="${C.pink}">true</tspan></text>
      <text x="20" y="220" fill="${C.muted}">};<tspan class="cur" fill="${C.cyan}"> ▍</tspan></text>
    </g>
  </g></g>`;
  return svg(W, H, id, body, `${profile.name}, ${profile.role}`);
};

cards.metrics = (s) => {
  const id = 'metrics', W = 1200, H = 170;
  const tiles = [
    [`${profile.years}`, 'years building', 'production software'],
    [fmt(s.total), 'contributions', 'all time on GitHub'],
    [`${s.longest}d`, 'longest streak', `current: ${s.current} day${s.current === 1 ? '' : 's'}`],
    [fmt(s.repos), 'public repos', `${fmt(s.followers)} followers`],
  ];
  const tw = (W - PAD * 2) / tiles.length;
  const body = tiles
    .map(([v, l, sub], i) => {
      const x = PAD + i * tw;
      return `
  <g class="rise" style="animation-delay:${i * 0.08}s">
    <rect x="${x + 6}" y="${PAD}" width="${tw - 12}" height="${H - PAD * 2}" rx="18" fill="url(#${id}-card)"/>
    <rect x="${x + 6.5}" y="${PAD + 0.5}" width="${tw - 13}" height="${H - PAD * 2 - 1}" rx="17.5" stroke="url(#${id}-edge)"/>
    <rect x="${x + 30}" y="${PAD + 24}" width="28" height="3" rx="1.5" fill="url(#${id}-g)"/>
    <text x="${x + 30}" y="${PAD + 86}" class="s" font-size="46" font-weight="800" letter-spacing="-1.5" fill="${C.text}">${esc(v)}</text>
    <text x="${x + 30}" y="${PAD + 114}" class="m" font-size="12" letter-spacing="1.4" fill="${C.cyan}">${esc(l.toUpperCase())}</text>
    <text x="${x + 30}" y="${PAD + 136}" class="s" font-size="13" fill="${C.muted}">${esc(sub)}</text>
  </g>`;
    })
    .join('');
  return svg(W, H, id, body, `${s.total} contributions, ${s.longest}-day longest streak, ${s.repos} public repos`);
};

cards.activity = (s) => {
  const id = 'activity', W = 600, H = 280;
  const days = s.lastDays;
  const max = Math.max(1, ...days.map((d) => d.contributionCount));
  const cell = 14, gap = 4;
  const first = days.length ? new Date(days[0].date + "T00:00:00Z").getUTCDay() : 0;
  const cols = Math.ceil((days.length + first) / 7);
  const ox = Math.round((W - cols * (cell + gap) + gap) / 2), oy = 92;

  const level = (c) => (c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4)));
  const fills = ['#161C30', '#1E3A5F', '#2563A8', '#7C6CF2', '#F472B6'];
  const cells = days
    .map((d, i) => {
      const idx = i + first;
      const col = Math.floor(idx / 7), row = idx % 7;
      const lv = level(d.contributionCount);
      return `<rect x="${ox + col * (cell + gap)}" y="${oy + row * (cell + gap)}" width="${cell}" height="${cell}" rx="3.5" fill="${fills[lv]}"><title>${d.date}: ${d.contributionCount}</title></rect>`;
    })
    .join('');
  const sum = days.reduce((a, d) => a + d.contributionCount, 0);
  const lx0 = W - 40 - 34 - fills.length * 16;
  const legend = fills.map((f, i) => `<rect x="${lx0 + i * 16}" y="${H - 44}" width="11" height="11" rx="3" fill="${f}"/>`).join('');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'last 6 months', id)}
  <text x="${W - 40}" y="52" text-anchor="end" class="s" font-size="13" fill="${C.muted}"><tspan fill="${C.text}" font-weight="700">${fmt(sum)}</tspan> contributions</text>
  ${cells}
  <text x="40" y="${H - 34}" class="m" font-size="11" fill="${C.dim}">current streak <tspan fill="${C.green}">${s.current}d</tspan>  ·  longest <tspan fill="${C.violet}">${s.longest}d</tspan></text>
  <text x="${lx0 - 8}" y="${H - 34}" text-anchor="end" class="m" font-size="10" fill="${C.dim}">less</text>
  ${legend}
  <text x="${W - 40}" y="${H - 34}" class="m" font-size="10" fill="${C.dim}" text-anchor="end">more</text>`;
  return svg(W, H, id, body, `${sum} contributions in the last 6 months`);
};

cards.languages = (s) => {
  const id = 'languages', W = 600, H = 280;
  const top = s.languages.slice(0, 8);
  const total = top.reduce((a, l) => a + l.size, 0) || 1;
  const bx = 40, by = 76, bw = W - 80, bh = 12;
  let x = bx;
  const segs = top
    .map((l) => {
      const w = (l.size / total) * bw;
      const r = `<rect x="${x.toFixed(1)}" y="${by}" width="${Math.max(w - 2, 1).toFixed(1)}" height="${bh}" fill="${l.color}"/>`;
      x += w;
      return r;
    })
    .join('');
  const legend = top
    .map((l, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const lx = 40 + col * 260, ly = 128 + row * 32;
      const pct = ((l.size / total) * 100).toFixed(1);
      return `<circle cx="${lx + 6}" cy="${ly - 4}" r="5" fill="${l.color}"/><text x="${lx + 20}" y="${ly}" class="s" font-size="14" fill="${C.text}">${esc(l.name)}</text><text x="${lx + 230}" y="${ly}" text-anchor="end" class="m" font-size="12" fill="${C.muted}">${pct}%</text>`;
    })
    .join('');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'languages · public repos', id)}
  <clipPath id="lang-clip"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6"/></clipPath>
  <g clip-path="url(#lang-clip)">${segs}</g>
  ${legend}`;
  return svg(W, H, id, body, `Top language: ${top[0]?.name || 'n/a'}`);
};

cards.header = (key, text, sub) => () => {
  const id = `h-${key}`, W = 1200, H = 110;
  const tw = textW(text, 28) + 6;
  const body = `${frame(id, W, H, 18)}
  <text x="40" y="50" class="m" font-size="12" letter-spacing="2" fill="url(#${id}-g)">${esc(sub.toUpperCase())}</text>
  <text x="40" y="84" class="s" font-size="28" font-weight="800" letter-spacing="-.8" fill="${C.text}">${esc(text)}</text>
  <rect x="${40 + tw + 24}" y="74" width="${W - 80 - tw - 24 - 10}" height="1.5" fill="url(#${id}-g)" opacity=".55"/>
  <circle cx="${W - 44}" cy="74.75" r="4" fill="${C.pink}"/>`;
  return svg(W, H, id, body, text);
};

cards.experience = () => {
  const id = 'experience', W = 1200;
  const rowH = 128, top = 84;
  const H = top + experience.length * rowH + 20;
  const lx = 250;
  const rows = experience
    .map((e, i) => {
      const y = top + i * rowH;
      const dot = e.current
        ? `<circle cx="${lx}" cy="${y + 10}" r="8" fill="${C.green}" opacity=".25"/><circle cx="${lx}" cy="${y + 10}" r="5" fill="${C.green}"/>`
        : `<circle cx="${lx}" cy="${y + 10}" r="5" fill="${C.bg}" stroke="${C.violet}" stroke-width="2"/>`;
      return `
  <g class="rise" style="animation-delay:${i * 0.1}s">
    <text x="${lx - 30}" y="${y + 15}" text-anchor="end" class="m" font-size="13" fill="${e.current ? C.green : C.muted}">${esc(e.period)}</text>
    <text x="${lx - 30}" y="${y + 36}" text-anchor="end" class="s" font-size="12" fill="${C.dim}">${esc(e.place)}</text>
    ${dot}
    <text x="${lx + 30}" y="${y + 16}" class="s" font-size="20" font-weight="700" fill="${C.text}">${esc(e.role)} <tspan fill="${C.dim}" font-weight="400">at</tspan> <tspan fill="url(#${id}-g)">${esc(e.company)}</tspan></text>
    ${e.points.map((p, k) => `<text x="${lx + 30}" y="${y + 44 + k * 22}" class="s" font-size="14" fill="${C.muted}"><tspan fill="${C.cyan}">▸</tspan> ${esc(p)}</text>`).join('')}
    ${chipRow(lx + 30, y + 84, e.stack, 860, { size: 11 })}
  </g>`;
    })
    .join('');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'experience', id)}
  <text x="${W - 40}" y="52" text-anchor="end" class="s" font-size="13" fill="${C.muted}">full history on LinkedIn ↗</text>
  <line x1="${lx}" y1="${top + 10}" x2="${lx}" y2="${top + (experience.length - 1) * rowH + 10}" stroke="url(#${id}-g)" stroke-opacity=".45" stroke-width="2"/>
  ${rows}`;
  return svg(W, H, id, body, `Experience: ${experience[0].role} at ${experience[0].company}`);
};

cards.project = (p, i) => () => {
  const id = `p${i}`, W = 400, H = 260;
  const desc = wrap(p.desc, 13.5, W - 80, 2);
  const body = `${frame(id, W, H)}
  <text x="36" y="48" class="m" font-size="11" letter-spacing="1.3" fill="${C.cyan}">${esc(p.tag.toUpperCase())}</text>
  <text x="${W - 36}" y="48" text-anchor="end" class="m" font-size="11" fill="${C.dim}">0${i + 1}</text>
  <text x="36" y="84" class="s" font-size="21" font-weight="700" letter-spacing="-.4" fill="${C.text}">${esc(p.title)}</text>
  <text x="36" y="106" class="s" font-size="12.5" fill="${C.dim}">${esc(p.org)}</text>
  <text x="36" y="148" class="s" font-size="28" font-weight="800" fill="url(#${id}-g)">${esc(p.metric)}</text>
  <text x="${36 + textW(p.metric, 28) + 16}" y="147" class="m" font-size="11.5" fill="${C.muted}">${esc(p.metricLabel)}</text>
  ${desc.map((l, k) => `<text x="36" y="${178 + k * 19}" class="s" font-size="13.5" fill="${C.muted}">${esc(l)}</text>`).join('')}
  ${chipRow(36, 210, p.stack, W - 72, { size: 10.5 })}`;
  return svg(W, H, id, body, `${p.title}: ${p.desc}`);
};

cards.more = () => {
  const id = 'more', W = 1200, H = 196;
  const cw = (W - 80) / 3;
  const items = moreProjects
    .map(([t, d], i) => {
      const x = 40 + (i % 3) * cw, y = 92 + Math.floor(i / 3) * 52;
      return `<text x="${x}" y="${y}" class="s" font-size="15" font-weight="600" fill="${C.text}"><tspan fill="${C.violet}">◆</tspan>  ${esc(t)}</text><text x="${x + 22}" y="${y + 20}" class="s" font-size="12.5" fill="${C.muted}">${esc(d)}</text>`;
    })
    .join('');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'also built', id)}
  ${items}`;
  return svg(W, H, id, body, 'Other projects');
};

cards.repo = (r, i) => () => {
  const id = `r${i}`, W = 400, H = 170;
  const desc = wrap(r.description || 'No description yet.', 13, W - 80, 2);
  const when = new Date(r.pushedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const lang = r.language
    ? `<circle cx="42" cy="${H - 46}" r="5" fill="${r.language.color || C.muted}"/><text x="54" y="${H - 42}" class="s" font-size="12.5" fill="${C.muted}">${esc(r.language.name)}</text>`
    : '';
  const body = `${frame(id, W, H, 16)}
  <text x="36" y="54" class="m" font-size="15" font-weight="600" fill="${C.text}"><tspan fill="${C.dim}">${esc(profile.login)}/</tspan>${esc(r.name.length > 24 ? r.name.slice(0, 23) + '…' : r.name)}</text>
  ${desc.map((l, k) => `<text x="36" y="${82 + k * 19}" class="s" font-size="13" fill="${C.muted}">${esc(l)}</text>`).join('')}
  ${lang}
  <text x="${W - 36}" y="${H - 42}" text-anchor="end" class="m" font-size="11" fill="${C.dim}">★ ${r.stars}  ·  ${esc(when)}</text>`;
  return svg(W, H, id, body, r.name);
};

cards.stack = () => {
  const id = 'stack', W = 1200;
  const rowH = 54, top = 84;
  const H = top + stack.length * rowH + 16;
  const rows = stack
    .map(([cat, items], i) => {
      const y = top + i * rowH;
      return `<text x="40" y="${y + 20}" class="m" font-size="12" letter-spacing="1.2" fill="${C.cyan}">${esc(cat.toUpperCase())}</text>
  ${chipRow(220, y + 2, items, W - 260, { size: 12.5, color: C.text, mono: false })}`;
    })
    .join('\n  ');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'tech stack', id)}
  ${Array.from({ length: stack.length - 1 }, (_, i) => `<line x1="40" y1="${top + (i + 1) * rowH - 12}" x2="${W - 40}" y2="${top + (i + 1) * rowH - 12}" stroke="${C.line}" stroke-dasharray="2 6"/>`).join('')}
  ${rows}`;
  return svg(W, H, id, body, 'Tech stack: ' + stack.flatMap(([, x]) => x).join(', '));
};

cards.education = () => {
  const id = 'education', W = 600, H = 300;
  const rows = education
    .map((e, i) => {
      const y = 96 + i * 92;
      return `<rect x="40" y="${y - 8}" width="3" height="66" rx="1.5" fill="url(#${id}-g)"/>
  <text x="60" y="${y + 10}" class="s" font-size="18" font-weight="700" fill="${C.text}">${esc(e.school)}</text>
  <text x="60" y="${y + 34}" class="s" font-size="14" fill="${C.muted}">${esc(e.degree)} · <tspan fill="${C.cyan}">${esc(e.detail)}</tspan></text>
  <text x="60" y="${y + 56}" class="m" font-size="12" fill="${C.dim}">${esc(e.period)}</text>`;
    })
    .join('\n  ');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'education', id)}
  ${rows}`;
  return svg(W, H, id, body, 'Education');
};

cards.certs = () => {
  const id = 'certs', W = 600, H = 300;
  const rows = certifications
    .map(([t, by, when], i) => {
      const y = 92 + i * 42;
      const title = t.length > 44 ? t.slice(0, 43) + '…' : t;
      return `<text x="40" y="${y}" class="s" font-size="14.5" font-weight="600" fill="${C.text}"><tspan fill="${i === 4 ? C.pink : C.violet}">${i === 4 ? '★' : '✦'}</tspan>  ${esc(title)}</text>
  <text x="62" y="${y + 18}" class="m" font-size="11" fill="${C.dim}">${esc(by)} · ${esc(when)}</text>`;
    })
    .join('\n  ');
  const body = `${frame(id, W, H)}
  ${label(40, 52, 'certifications & awards', id)}
  ${rows}`;
  return svg(W, H, id, body, 'Certifications and awards');
};

const socials = [
  ['website', 'Website', profile.websiteLabel, 'www'],
  ['linkedin', 'LinkedIn', 'ridwan-zulfahmi', 'in'],
  ['github', 'GitHub', '@' + profile.login, 'gh'],
  ['instagram', 'Instagram', '@ridzfhmi', 'ig'],
  ['email', 'Email', 'say hello', '@'],
];
cards.social = ([key, name, handle, glyph]) => () => {
  const id = `s-${key}`, W = 240, H = 150;
  const body = `${frame(id, W, H, 16)}
  <circle cx="44" cy="52" r="18" fill="url(#${id}-g)" opacity=".18"/>
  <circle cx="44" cy="52" r="17.5" stroke="url(#${id}-g)"/>
  <text x="44" y="57" text-anchor="middle" class="m" font-size="${glyph.length > 2 ? 11 : 14}" font-weight="700" fill="${C.text}">${esc(glyph)}</text>
  <text x="${W - 30}" y="58" text-anchor="end" class="s" font-size="18" fill="${C.dim}">↗</text>
  <text x="26" y="104" class="s" font-size="17" font-weight="700" fill="${C.text}">${esc(name)}</text>
  <text x="26" y="124" class="m" font-size="11" fill="${C.muted}">${esc(handle.length > 24 ? handle.slice(0, 23) + '…' : handle)}</text>`;
  return svg(W, H, id, body, name);
};

cards.footer = () => {
  const id = 'footer', W = 1200, H = 220;
  const body = `
  <clipPath id="f-clip"><rect x="${PAD}" y="${PAD}" width="${W - PAD * 2}" height="${H - PAD * 2}" rx="24"/></clipPath>
  <g clip-path="url(#f-clip)">
    <rect width="${W}" height="${H}" fill="${C.bg}"/>
    <rect width="${W}" height="${H}" fill="url(#${id}-g)" opacity=".14"/>
    <path d="M0 ${H - 60} C 200 ${H - 110}, 400 ${H - 10}, 600 ${H - 60} S 1000 ${H - 110}, 1200 ${H - 60} V ${H} H 0 Z" fill="url(#${id}-g)" opacity=".18">
      <animate attributeName="d" dur="9s" repeatCount="indefinite" values="M0 ${H - 60} C 200 ${H - 110}, 400 ${H - 10}, 600 ${H - 60} S 1000 ${H - 110}, 1200 ${H - 60} V ${H} H 0 Z;M0 ${H - 70} C 200 ${H - 20}, 400 ${H - 120}, 600 ${H - 70} S 1000 ${H - 20}, 1200 ${H - 70} V ${H} H 0 Z;M0 ${H - 60} C 200 ${H - 110}, 400 ${H - 10}, 600 ${H - 60} S 1000 ${H - 110}, 1200 ${H - 60} V ${H} H 0 Z"/>
    </path>
  </g>
  <rect x="${PAD + 0.5}" y="${PAD + 0.5}" width="${W - PAD * 2 - 1}" height="${H - PAD * 2 - 1}" rx="23.5" stroke="url(#${id}-edge)"/>
  <text x="${W / 2}" y="78" text-anchor="middle" class="m" font-size="13" letter-spacing="2" fill="${C.muted}">HAVE A SYSTEM THAT NEEDS BUILDING?</text>
  <text x="${W / 2}" y="124" text-anchor="middle" class="s" font-size="38" font-weight="800" letter-spacing="-1" fill="${C.text}">Let's build something <tspan fill="url(#${id}-g)">great</tspan> together.</text>
  <text x="${W / 2}" y="160" text-anchor="middle" class="m" font-size="13" fill="${C.cyan}">${esc(profile.email)}  ·  ${esc(profile.websiteLabel)}</text>`;
  return svg(W, H, id, body, "Let's build something great together");
};

/* ---------- README ---------- */
const versions = {};
const img = (file, width, alt, href) => {
  const v = versions[file] ? `?v=${versions[file]}` : '';
  const tag = `<img src="profile/cards/${file}${v}" width="${width}" alt="${esc(alt)}">`;
  return href ? `<a href="${esc(href)}">${tag}</a>` : tag;
};

function readme(s) {
  const P = profile;
  const parts = [];
  parts.push(img('hero.svg', '100%', `${P.name}, ${P.role}`, P.linkedin));
  parts.push(img('metrics.svg', '100%', `${fmt(s.total)} contributions all time`, P.github));
  parts.push(img('activity.svg', '50%', 'Recent contribution activity', P.github));
  parts.push(img('languages.svg', '50%', `Top language: ${s.languages[0]?.name}`, `${P.github}?tab=repositories`));
  parts.push(img('h-work.svg', '100%', 'Where I have worked'));
  parts.push(img('experience.svg', '100%', 'Experience', `${P.linkedin}details/experience/`));
  parts.push(img('h-projects.svg', '100%', 'Featured work'));
  projects.forEach((p, i) => parts.push(img(`project-${p.slug}.svg`, '33.33%', `${p.title}: ${p.desc}`, P.linkedin)));
  parts.push(img('more.svg', '100%', 'Also built: ' + moreProjects.map((m) => m[0]).join(', ')));
  if (s.recent.length) {
    parts.push(img('h-shipped.svg', '100%', 'Recently pushed', `${P.github}?tab=repositories&sort=updated`));
    s.recent.forEach((r) => parts.push(img(`repo-${r.name}.svg`, '33.33%', r.name, r.url)));
  }
  parts.push(img('h-toolbox.svg', '100%', 'Toolbox'));
  parts.push(img('stack.svg', '100%', 'Tech stack'));
  parts.push(img('education.svg', '50%', 'Education'));
  parts.push(img('certs.svg', '50%', 'Certifications', `${P.linkedin}details/certifications/`));
  parts.push(img('h-connect.svg', '100%', 'Connect'));
  const links = { website: P.website, linkedin: P.linkedin, github: P.github, instagram: P.instagram, email: `mailto:${P.email}` };
  socials.forEach(([k, n]) => parts.push(img(`social-${k}.svg`, '20%', n, links[k])));
  parts.push(img('footer.svg', '100%', "Let's build something great together", `mailto:${P.email}`));

  return `<!-- Generated by profile/build.mjs: edit profile/data.mjs, not this file. -->

<div align="center">${parts.join('')}</div>

<details>
<summary><b>🐍 Contribution snake</b></summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/${P.login}/${P.login}/output/github-snake-dark.svg">
  <img src="https://raw.githubusercontent.com/${P.login}/${P.login}/output/github-snake.svg" alt="Snake eating the contribution grid" width="100%">
</picture>
</details>

<p align="center"><img src="https://komarev.com/ghpvc/?username=${P.login}&label=PROFILE%20VIEWS&color=A78BFA&labelColor=0A0E1A&style=flat-square" alt="Profile views"></p>
`;
}

/* ---------- run ---------- */
const stats = await loadStats();
const out = {
  'hero.svg': cards.hero,
  'metrics.svg': () => cards.metrics(stats),
  'activity.svg': () => cards.activity(stats),
  'languages.svg': () => cards.languages(stats),
  'h-work.svg': cards.header('work', 'Where I’ve worked', '01 — experience'),
  'experience.svg': cards.experience,
  'h-projects.svg': cards.header('projects', 'Featured work', '02 — projects'),
  'more.svg': cards.more,
  'h-shipped.svg': cards.header('shipped', 'Recently pushed', '03 — open source'),
  'h-toolbox.svg': cards.header('toolbox', 'Toolbox & learning', '04 — stack'),
  'stack.svg': cards.stack,
  'education.svg': cards.education,
  'certs.svg': cards.certs,
  'h-connect.svg': cards.header('connect', 'Let’s connect', '05 — contact'),
  'footer.svg': cards.footer,
};
projects.forEach((p, i) => (out[`project-${p.slug}.svg`] = cards.project(p, i)));
stats.recent.forEach((r, i) => (out[`repo-${r.name}.svg`] = cards.repo(r, i)));
socials.forEach((s) => (out[`social-${s[0]}.svg`] = cards.social(s)));

rmSync(cardsDir, { recursive: true, force: true });
mkdirSync(cardsDir, { recursive: true });
for (const [file, fn] of Object.entries(out)) {
  const content = fn();
  versions[file] = createHash('sha1').update(content).digest('hex').slice(0, 8);
  writeFileSync(join(cardsDir, file), content);
}
writeFileSync(join(root, 'README.md'), readme(stats));
console.log(`Built ${Object.keys(out).length} cards · ${stats.total} contributions · ${stats.repos} repos`);
