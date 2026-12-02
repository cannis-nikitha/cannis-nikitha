#!/usr/bin/env node
/**
 * Generates GitHub-README-compatible animated SVGs for Cannis Nikitha's GitHub Arcade profile.
 *
 * Usage:
 *   node scripts/generate-arcade.mjs          # Uses sample/fallback data locally (or fetches if GITHUB_TOKEN is set)
 *   node scripts/generate-arcade.mjs --fetch  # Fetches live stats & contributions from GitHub API
 */

import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'cannis-nikitha';
const TOKEN = process.env.GITHUB_TOKEN || '';
const SHOULD_FETCH = process.argv.includes('--fetch') || Boolean(TOKEN);

const OUT_DIR = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PROFILE = {
  name: 'Cannis Nikitha',
  initials: 'CN',
  handle: '@cannis-nikitha',
  bio: 'Full-Stack Developer turning ideas into impactful projects: from cinema review sites to explainable-AI and computer vision.',
  chips: [
    'M.Sc Software Systems · PSG College of Technology (2024–2029)',
    'Coimbatore',
    'Full-Stack Developer',
  ],
  stats: {
    repositories: 9,
    followers: 4,
    following: 2,
    achievements: 1,
  },
  projects: [
    {
      name: 'CineScope',
      slug: 'CineScope',
      desc: 'A cinema reviewing website.',
      lang: 'JavaScript',
      color: '#f1e05a',
    },
    {
      name: 'Portfolio',
      slug: 'Portfolio',
      desc: 'Self-created portfolio showcasing personal and academic activities and achievements, built with React and Tailwind CSS.',
      lang: 'JavaScript',
      color: '#f1e05a',
    },
    {
      name: 'Image-recognition-and-object-detection',
      slug: 'Image-recognition-and-object-detection',
      desc: 'Image recognition and object detection in Python.',
      lang: 'Python',
      color: '#3572a5',
    },
    {
      name: 'Oncovision — XAI',
      slug: 'Oncovision---XAI',
      desc: 'Explainable-AI project in Python.',
      lang: 'Python',
      color: '#3572a5',
    },
    {
      name: 'GeoPulse',
      slug: 'GeoPulse',
      desc: 'Python project.',
      lang: 'Python',
      color: '#3572a5',
    },
    {
      name: 'Ledgr',
      slug: 'Ledgr',
      desc: 'Forked from JanaGokulG/Ledgr.',
      lang: 'Java',
      color: '#b07219',
    },
  ],
  stack: ['JavaScript', 'React', 'Tailwind CSS', 'Python', 'Java'],
};

const COLORS = {
  bg: '#000000',
  surface: '#0a0c10',
  ink: '#eef2f7',
  mute: '#8b95a7',
  line: '#1b2230',
  accent: '#a855f7',
  accent2: '#00d68f',
  yellow: '#00ff9d',
  l0: '#101620',
  l1: '#06402c',
  l2: '#07805a',
  l3: '#00c97f',
  l4: '#00ff9d',
  pac: '#f4fff9',
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      line = w;
    } else if (line.length + 1 + w.length <= maxChars) {
      line += ' ' + w;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function sampleGrid() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ROWS = 7;
  const COLS = 53;
  const grid = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, (_, c) =>
      rnd() < 0.28 + (0.45 * c) / COLS
        ? Math.min(4, 1 + Math.floor(rnd() * rnd() * 5))
        : 0
    )
  );
  const months = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  return { grid, months };
}

async function fetchGitHubData() {
  if (!SHOULD_FETCH) return null;

  const headers = {
    'User-Agent': 'github-arcade-generator',
    Accept: 'application/vnd.github+json',
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

  let stats = { ...PROFILE.stats };
  try {
    const userRes = await fetch(`https://api.github.com/users/${USERNAME}`, { headers });
    if (userRes.ok) {
      const u = await userRes.json();
      if (typeof u.public_repos === 'number') stats.repositories = u.public_repos;
      if (typeof u.followers === 'number') stats.followers = u.followers;
      if (typeof u.following === 'number') stats.following = u.following;
    }
  } catch (err) {
    console.warn('Could not fetch REST user profile, using defaults:', err.message);
  }

  if (!TOKEN) {
    return { stats, calendar: null };
  }

  try {
    const query = `
      query($login: String!) {
        user(login: $login) {
          contributionsCollection {
            contributionCalendar {
              weeks {
                contributionDays {
                  contributionCount
                  contributionLevel
                  date
                }
              }
            }
          }
        }
      }
    `;
    const gqlRes = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { login: USERNAME } }),
    });
    if (!gqlRes.ok) throw new Error(`GraphQL HTTP ${gqlRes.status}`);
    const data = await gqlRes.json();
    const weeks = data?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
    if (!Array.isArray(weeks) || weeks.length === 0) {
      return { stats, calendar: null };
    }

    const levelMap = {
      NONE: 0,
      FIRST_QUARTILE: 1,
      SECOND_QUARTILE: 2,
      THIRD_QUARTILE: 3,
      FOURTH_QUARTILE: 4,
    };

    const COLS = 53;
    const ROWS = 7;
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    const paddedWeeks = weeks.slice(-COLS);
    const offset = COLS - paddedWeeks.length;

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const months = [];
    let lastMonth = -1;

    paddedWeeks.forEach((w, idx) => {
      const col = idx + offset;
      (w.contributionDays || []).forEach((d, row) => {
        if (row < ROWS) {
          grid[row][col] = levelMap[d.contributionLevel] ?? (d.contributionCount > 0 ? 1 : 0);
        }
        if (row === 0 && d.date) {
          const m = Number(d.date.slice(5, 7)) - 1;
          if (m !== lastMonth) {
            months.push({ col, label: monthNames[m] });
            lastMonth = m;
          }
        }
      });
    });

    return { stats, calendar: { grid, monthMarkers: months } };
  } catch (err) {
    console.warn('Could not fetch GraphQL contributions, using sample grid:', err.message);
    return { stats, calendar: null };
  }
}

function generateHeroSvg() {
  const W = 960;
  const H = 265;
  const bioLines = wrapText(PROFILE.bio, 64);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(PROFILE.name)} GitHub Arcade Hero">
  <defs>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(0,255,157,0.06)" stroke-width="1"/>
    </pattern>
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${COLORS.yellow}"/>
      <stop offset="50%" stop-color="${COLORS.accent}"/>
      <stop offset="100%" stop-color="${COLORS.accent2}"/>
    </linearGradient>
    <linearGradient id="nameGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${COLORS.yellow}"/>
      <stop offset="100%" stop-color="${COLORS.accent}"/>
    </linearGradient>
    <radialGradient id="glow1" cx="15%" cy="10%" r="55%">
      <stop offset="0%" stop-color="${COLORS.accent}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${COLORS.bg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="92%" cy="35%" r="45%">
      <stop offset="0%" stop-color="${COLORS.yellow}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${COLORS.bg}" stop-opacity="0"/>
    </radialGradient>
    <filter id="neon" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="6" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <rect width="${W}" height="${H}" rx="18" fill="${COLORS.bg}"/>
  <rect width="${W}" height="${H}" rx="18" fill="url(#grid)"/>
  <rect width="${W}" height="${H}" rx="18" fill="url(#glow1)"/>
  <rect width="${W}" height="${H}" rx="18" fill="url(#glow2)"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="17" fill="none" stroke="${COLORS.yellow}" stroke-opacity="0.24" stroke-width="1.5"/>

  <!-- Avatar Ring -->
  <g transform="translate(106, 132)">
    <circle r="72" fill="url(#ringGrad)" filter="url(#neon)" opacity="0.45"/>
    <circle r="70" fill="url(#ringGrad)"/>
    <circle r="64" fill="${COLORS.surface}"/>
    <text x="0" y="12" text-anchor="middle" fill="${COLORS.yellow}" font-family="'Courier New', Consolas, monospace" font-weight="700" font-size="36" letter-spacing="2" filter="url(#neon)">${esc(PROFILE.initials)}</text>
  </g>

  <!-- Title & Bio -->
  <g transform="translate(212, 62)">
    <text x="0" y="0" fill="url(#nameGrad)" font-family="'Courier New', Consolas, monospace" font-weight="700" font-size="34" letter-spacing="1.5">${esc(PROFILE.name.toUpperCase())}</text>
    <text x="0" y="28" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="15">${esc(PROFILE.handle)}</text>
    ${bioLines
      .map(
        (ln, i) =>
          `<text x="0" y="${58 + i * 22}" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="15">${esc(ln)}</text>`
      )
      .join('\n    ')}
  </g>

  <!-- Chips -->
  <g transform="translate(212, 182)">
    <rect x="0" y="0" width="430" height="30" rx="15" fill="${COLORS.surface}" stroke="${COLORS.line}"/>
    <text x="16" y="20" fill="${COLORS.ink}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="12.5">🎓 ${esc(PROFILE.chips[0])}</text>

    <rect x="440" y="0" width="118" height="30" rx="15" fill="${COLORS.surface}" stroke="${COLORS.line}"/>
    <text x="456" y="20" fill="${COLORS.ink}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="12.5">📍 ${esc(PROFILE.chips[1])}</text>

    <rect x="568" y="0" width="156" height="30" rx="15" fill="${COLORS.surface}" stroke="${COLORS.line}"/>
    <text x="584" y="20" fill="${COLORS.ink}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="12.5">💻 ${esc(PROFILE.chips[2])}</text>
  </g>

  <!-- Corner Arcade Tag -->
  <text x="${W - 26}" y="30" text-anchor="end" fill="${COLORS.yellow}" fill-opacity="0.7" font-family="'Courier New', Consolas, monospace" font-weight="700" font-size="11">PLAYER 1 · READY</text>
</svg>`;
}

function generateStatsSvg(stats) {
  const W = 960;
  const H = 112;
  const items = [
    { val: stats.repositories, label: 'Repositories' },
    { val: stats.followers, label: 'Followers' },
    { val: stats.following, label: 'Following' },
    { val: stats.achievements, label: 'Achievement' },
  ];
  const gap = 16;
  const cardW = (W - gap * 3) / 4;

  const cards = items
    .map((item, idx) => {
      const x = idx * (cardW + gap);
      return `  <g transform="translate(${x}, 4)">
    <rect width="${cardW}" height="100" rx="14" fill="${COLORS.surface}" stroke="${COLORS.yellow}" stroke-opacity="0.28" stroke-width="1.2"/>
    <text x="${cardW / 2}" y="48" text-anchor="middle" fill="${COLORS.yellow}" font-family="'Courier New', Consolas, monospace" font-weight="700" font-size="28" filter="url(#glow)">${esc(item.val)}</text>
    <text x="${cardW / 2}" y="76" text-anchor="middle" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="13.5">${esc(item.label)}</text>
  </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="GitHub Arcade Stats">
  <defs>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="${COLORS.bg}" rx="14"/>
${cards}
</svg>`;
}

function simulateGame(inputGrid) {
  const ROWS = 7;
  const COLS = 53;
  const PEL = [
    [0, 2],
    [6, 2],
    [0, 50],
    [6, 50],
  ];
  const D4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const ok = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const g = inputGrid.map((r) => r.slice());
  PEL.forEach(([r, c]) => {
    g[r][c] = 5;
  });

  const initialGrid = g.map((r) => r.slice());
  let remain = g.flat().filter((v) => v > 0).length;
  let score = 0;
  let lives = 3;
  let power = 0;
  let pac = { c: 26, r: 3, pc: 26, pr: 3, dc: 1, dr: 0 };
  let gh = [
    [3, 0, '#ff2e97'],
    [50, 6, '#ff8a3d'],
    [26, 0, '#a855f7'],
  ].map(([c, r, col]) => ({ c, r, pc: c, pr: r, hc: c, hr: r, col, sc: false }));

  const spawn = () => {
    pac = { c: 26, r: 3, pc: 26, pr: 3, dc: 1, dr: 0 };
    gh = [
      [3, 0, '#ff2e97'],
      [50, 6, '#ff8a3d'],
      [26, 0, '#a855f7'],
    ].map(([c, r, col]) => ({ c, r, pc: c, pr: r, hc: c, hr: r, col, sc: false }));
    power = 0;
  };

  const bfs = (blocked) => {
    const q = [[pac.c, pac.r, null]];
    const seen = new Set([`${pac.c},${pac.r}`]);
    for (let i = 0; i < q.length; i++) {
      const [c, r, f] = q[i];
      if ((c !== pac.c || r !== pac.r) && g[r][c] > 0) return f;
      for (const d of D4) {
        const n = c + d[0];
        const m = r + d[1];
        const k = `${n},${m}`;
        if (!ok(n, m) || seen.has(k) || blocked.has(k)) continue;
        seen.add(k);
        q.push([n, m, f || d]);
      }
    }
    return null;
  };

  const auto = () => {
    const blocked = new Set();
    gh.forEach((x) => {
      if (!x.sc) {
        for (let a = -1; a <= 1; a++) {
          for (let b = -1; b <= 1; b++) {
            if (Math.abs(a) + Math.abs(b) <= 1) blocked.add(`${x.c + a},${x.r + b}`);
          }
        }
      }
    });
    blocked.delete(`${pac.c},${pac.r}`);
    let d = bfs(blocked);
    if (!d) {
      let best = -1;
      for (const v of D4) {
        const n = pac.c + v[0];
        const m = pac.r + v[1];
        if (!ok(n, m)) continue;
        const dist = Math.min(
          ...gh.filter((x) => !x.sc).map((x) => Math.abs(x.c - n) + Math.abs(x.r - m)),
          99
        );
        if (dist > best) {
          best = dist;
          d = v;
        }
      }
    }
    return d || [0, 0];
  };

  const hit = (x) =>
    (x.c === pac.c && x.r === pac.r) ||
    (x.c === pac.pc && x.r === pac.pr && x.pc === pac.c && x.pr === pac.r);

  const collide = () => {
    for (const x of gh) {
      if (!hit(x)) continue;
      if (x.sc) {
        x.c = x.pc = x.hc;
        x.r = x.pr = x.hr;
        x.sc = false;
        score += 200;
      } else {
        lives--;
        if (lives > 0) spawn();
        return;
      }
    }
  };

  const eatenAtTick = new Map();
  const frames = [];
  const MAX_TICKS = 220;

  frames.push({
    pac: { c: pac.c, r: pac.r, dc: pac.dc, dr: pac.dr },
    gh: gh.map((x) => ({ c: x.c, r: x.r, sc: x.sc })),
    score,
    remain,
  });

  for (let tick = 1; tick <= MAX_TICKS; tick++) {
    pac.pc = pac.c;
    pac.pr = pac.r;
    const d = auto();
    if (d[0] || d[1]) {
      pac.dc = d[0];
      pac.dr = d[1];
      pac.c += d[0];
      pac.r += d[1];
    }

    const v = g[pac.r][pac.c];
    if (v > 0) {
      g[pac.r][pac.c] = 0;
      remain--;
      eatenAtTick.set(`${pac.r},${pac.c}`, tick);
      if (v === 5) {
        score += 50;
        power = 55;
        gh.forEach((x) => {
          x.sc = true;
        });
      } else {
        score += 10 * v;
      }
    }

    collide();
    if (lives <= 0) {
      // Reset lives gently in simulation so loop remains exciting if caught
      lives = 3;
      spawn();
    }

    gh.forEach((x, i) => {
      const prevC = x.c;
      const prevR = x.r;
      if (x.sc && tick % 2) {
        x.pc = prevC;
        x.pr = prevR;
        return;
      }
      let opts = D4.map((v2) => [x.c + v2[0], x.r + v2[1]]).filter(([c, r]) => ok(c, r));
      const back = opts.filter(([c, r]) => !(c === x.pc && r === x.pr && opts.length > 1));
      if (back.length) opts = back;
      let pick;
      if (rnd() < (i === 2 ? 0.5 : 0.7)) {
        const k = ([c, r]) => Math.abs(c - pac.c) + Math.abs(r - pac.r);
        opts.sort((a, b) => (x.sc ? k(b) - k(a) : k(a) - k(b)));
        pick = opts[0];
      } else {
        pick = opts[Math.floor(rnd() * opts.length)];
      }
      x.pc = prevC;
      x.pr = prevR;
      x.c = pick[0];
      x.r = pick[1];
    });

    collide();
    if (lives <= 0) {
      lives = 3;
      spawn();
    }
    if (power > 0 && --power === 0) {
      gh.forEach((x) => {
        x.sc = false;
      });
    }

    frames.push({
      pac: { c: pac.c, r: pac.r, dc: pac.dc, dr: pac.dr },
      gh: gh.map((x) => ({ c: x.c, r: x.r, sc: x.sc })),
      score,
      remain,
    });

    if (remain <= 0) break;
  }

  return { initialGrid, eatenAtTick, frames, finalScore: score, finalRemain: remain };
}

function generatePacmanMazeSvg(calendar) {
  const ROWS = 7;
  const COLS = 53;
  const S = 17;
  const PAD = 24;
  const BOARD_TOP = 112;
  const W = COLS * S + PAD * 2; // 949
  const H = BOARD_TOP + ROWS * S + 56; // 287

  const { grid, months, monthMarkers } = calendar;
  const sim = simulateGame(grid);
  const totalFrames = sim.frames.length - 1;
  const DURATION = Math.max(18, Math.round(totalFrames * 0.14)); // ~25-30s smooth loop

  const px = (c) => PAD + (c + 0.5) * S;
  const py = (r) => BOARD_TOP + (r + 0.5) * S;
  const pct = (t) => ((t / totalFrames) * 96).toFixed(2); // leave 4% pause at end before loop reset

  // Build CSS keyframes for eaten cells, Pac-Man, and 3 ghosts
  const css = [];

  // Cell eat animations (grouped by tick so CSS stays compact!)
  const cellsByTick = new Map();
  for (const [key, t] of sim.eatenAtTick.entries()) {
    if (!cellsByTick.has(t)) cellsByTick.set(t, []);
    cellsByTick.get(t).push(key.replace(',', '_'));
  }

  for (const [t, ids] of cellsByTick.entries()) {
    const p = Number(pct(t));
    const pBefore = Math.max(0, p - 0.01).toFixed(2);
    const animName = `eat_${t}`;
    css.push(
      `@keyframes ${animName}{0%,${pBefore}%{opacity:1} ${p}%,98%{opacity:0} 100%{opacity:1}}`
    );
    css.push(
      `${ids.map((id) => `#c_${id}`).join(',')}{animation:${animName} ${DURATION}s linear infinite}`
    );
  }

  // Pac-Man path keyframes
  const dirAngle = (dc, dr) => {
    if (dc === 1) return 0;
    if (dc === -1) return 180;
    if (dr === 1) return 90;
    if (dr === -1) return -90;
    return 0;
  };

  const pacPosKeyframes = sim.frames.map((f, i) => {
    const p = i === 0 ? '0%' : `${pct(i)}%`;
    return `${p}{transform:translate(${px(f.pac.c).toFixed(1)}px,${py(f.pac.r).toFixed(1)}px)}`;
  });
  const lastPac = sim.frames[sim.frames.length - 1].pac;
  pacPosKeyframes.push(
    `98%,100%{transform:translate(${px(lastPac.c).toFixed(1)}px,${py(lastPac.r).toFixed(1)}px)}`
  );
  css.push(`@keyframes pacMove{${pacPosKeyframes.join(' ')}}`);
  css.push(`#pac{animation:pacMove ${DURATION}s linear infinite}`);

  const pacDirKeyframes = [];
  let prevAng = null;
  sim.frames.forEach((f, i) => {
    const ang = dirAngle(f.pac.dc, f.pac.dr);
    if (ang !== prevAng) {
      const p = i === 0 ? '0%' : `${pct(i)}%`;
      pacDirKeyframes.push(`${p}{transform:rotate(${ang}deg)}`);
      prevAng = ang;
    }
  });
  pacDirKeyframes.push(`100%{transform:rotate(${dirAngle(lastPac.dc, lastPac.dr)}deg)}`);
  css.push(`@keyframes pacDir{${pacDirKeyframes.join(' ')}}`);
  css.push(`#pac-dir{animation:pacDir ${DURATION}s steps(1,end) infinite}`);

  // Mouth chomp animation
  css.push(`@keyframes chompTop{0%,100%{transform:rotate(0deg)}50%{transform:rotate(-34deg)}}`);
  css.push(`@keyframes chompBot{0%,100%{transform:rotate(0deg)}50%{transform:rotate(34deg)}}`);
  css.push(`#pac-top{transform-origin:0 0;animation:chompTop 0.26s ease-in-out infinite}`);
  css.push(`#pac-bot{transform-origin:0 0;animation:chompBot 0.26s ease-in-out infinite}`);

  // Power pellet pulse
  css.push(`@keyframes pelletPulse{0%,100%{transform:scale(0.85)}50%{transform:scale(1.18)}}`);
  css.push(`.pellet{transform-box:fill-box;transform-origin:center;animation:pelletPulse 0.75s ease-in-out infinite}`);

  // Ghosts movement + scared state
  [0, 1, 2].forEach((gi) => {
    const gFrames = sim.frames.map((f, i) => {
      const p = i === 0 ? '0%' : `${pct(i)}%`;
      const g = f.gh[gi];
      return `${p}{transform:translate(${px(g.c).toFixed(1)}px,${py(g.r).toFixed(1)}px)}`;
    });
    const lastG = sim.frames[sim.frames.length - 1].gh[gi];
    gFrames.push(`98%,100%{transform:translate(${px(lastG.c).toFixed(1)}px,${py(lastG.r).toFixed(1)}px)}`);
    css.push(`@keyframes gMove${gi}{${gFrames.join(' ')}}`);
    css.push(`#ghost${gi}{animation:gMove${gi} ${DURATION}s linear infinite}`);

    // Scared overlay opacity
    const scFrames = [];
    let prevSc = null;
    sim.frames.forEach((f, i) => {
      const sc = f.gh[gi].sc ? 1 : 0;
      if (sc !== prevSc) {
        const p = Number(pct(i));
        if (i > 0) scFrames.push(`${Math.max(0, p - 0.01).toFixed(2)}%{opacity:${prevSc}}`);
        scFrames.push(`${p}%{opacity:${sc}}`);
        prevSc = sc;
      }
    });
    if (scFrames.length > 0) {
      scFrames.push(`100%{opacity:0}`);
      css.push(`@keyframes gScared${gi}{${scFrames.join(' ')}}`);
      css.push(`#ghost${gi}-sc{animation:gScared${gi} ${DURATION}s linear infinite}`);
    } else {
      css.push(`#ghost${gi}-sc{opacity:0}`);
    }
  });

  // Month labels
  let monthNodes = '';
  if (Array.isArray(monthMarkers) && monthMarkers.length > 0) {
    monthNodes = monthMarkers
      .map(
        (m) =>
          `<text x="${PAD + m.col * S}" y="${BOARD_TOP - 10}" fill="${COLORS.mute}" font-family="'Courier New', Consolas, monospace" font-size="10">${esc(m.label)}</text>`
      )
      .join('\n    ');
  } else {
    monthNodes = months
      .map(
        (m, i) =>
          `<text x="${PAD + Math.round((i * COLS) / 12) * S}" y="${BOARD_TOP - 10}" fill="${COLORS.mute}" font-family="'Courier New', Consolas, monospace" font-size="10">${esc(m)}</text>`
      )
      .join('\n    ');
  }

  // Grid cells: base empty cell always rendered, plus colored active cell on top with eat animation
  const baseCells = [];
  const activeCells = [];
  const levelColor = { 1: COLORS.l1, 2: COLORS.l2, 3: COLORS.l3, 4: COLORS.l4 };

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = PAD + c * S + 2;
      const y = BOARD_TOP + r * S + 2;
      const size = S - 4;
      baseCells.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${COLORS.l0}"/>`);

      const v = sim.initialGrid[r][c];
      if (v === 5) {
        activeCells.push(
          `<g id="c_${r}_${c}"><circle class="pellet" cx="${px(c)}" cy="${py(r)}" r="4.8" fill="${COLORS.yellow}" filter="url(#neon)"/></g>`
        );
      } else if (v > 0) {
        activeCells.push(
          `<rect id="c_${r}_${c}" x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${levelColor[v]}"/>`
        );
      }
    }
  }

  const ghostCols = ['#ff2e97', '#ff8a3d', '#a855f7'];
  const ghostMarkup = ghostCols
    .map((col, gi) => {
      const bodyPath = 'M -7 0 A 7 7 0 0 1 7 0 L 7 7 L 4.5 4.5 L 2 7 L 0 4.5 L -2 7 L -4.5 4.5 L -7 7 Z';
      return `<g id="ghost${gi}">
      <path d="${bodyPath}" fill="${col}"/>
      <g id="ghost${gi}-sc"><path d="${bodyPath}" fill="#7a3cff"/></g>
      <circle cx="-2.6" cy="-1.2" r="2" fill="#fff"/>
      <circle cx="2.6" cy="-1.2" r="2" fill="#fff"/>
      <circle cx="-2.6" cy="-1.2" r="1" fill="#1b1536"/>
      <circle cx="2.6" cy="-1.2" r="1" fill="#1b1536"/>
    </g>`;
    })
    .join('\n    ');

  const legendX = W - PAD - 122;
  const legendY = H - 27;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Contribution Maze Pac-Man Animation">
  <defs>
    <filter id="neon" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="3" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <style>
      ${css.join('\n      ')}
    </style>
  </defs>

  <rect width="${W}" height="${H}" rx="18" fill="${COLORS.surface}"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="17" fill="none" stroke="${COLORS.yellow}" stroke-opacity="0.22" stroke-width="1.2"/>

  <!-- Header & HUD -->
  <text x="${PAD}" y="34" fill="${COLORS.yellow}" font-family="'Courier New', Consolas, monospace" font-weight="700" font-size="16" letter-spacing="1">CONTRIBUTION MAZE</text>
  <text x="${PAD}" y="54" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="12.5">Pac-Man eats every commit across the contribution graph while 3 ghosts hunt him.</text>

  <g transform="translate(${PAD}, 78)" font-family="'Courier New', Consolas, monospace" font-weight="700" font-size="11.5">
    <text x="0" y="0" fill="${COLORS.ink}">SCORE <tspan fill="${COLORS.yellow}">${sim.finalScore}</tspan></text>
    <text x="145" y="0" fill="${COLORS.ink}">LIVES <tspan fill="${COLORS.yellow}">♥♥♥</tspan></text>
    <text x="275" y="0" fill="${COLORS.ink}">COMMITS EATEN <tspan fill="${COLORS.yellow}">${sim.eatenAtTick.size}</tspan></text>
    <text x="${W - PAD * 2}" y="0" text-anchor="end" fill="${COLORS.mute}">AUTOPILOT · LIVE LOOP</text>
  </g>

  <!-- Maze Board -->
  <rect x="${PAD - 8}" y="${BOARD_TOP - 24}" width="${COLS * S + 16}" height="${ROWS * S + 32}" rx="10" fill="${COLORS.bg}" stroke="${COLORS.line}"/>

  <!-- Month labels -->
  <g>
    ${monthNodes}
  </g>

  <!-- Base Empty Grid -->
  <g>
    ${baseCells.join('\n    ')}
  </g>

  <!-- Eatable Commits & Pellets -->
  <g>
    ${activeCells.join('\n    ')}
  </g>

  <!-- Pac-Man -->
  <g id="pac">
    <g id="pac-dir">
      <circle r="7.6" fill="${COLORS.pac}" opacity="0.18" filter="url(#neon)"/>
      <path id="pac-top" d="M 0 0 L 7.5 0 A 7.5 7.5 0 1 0 -7.5 0 Z" fill="${COLORS.pac}"/>
      <path id="pac-bot" d="M 0 0 L -7.5 0 A 7.5 7.5 0 1 0 7.5 0 Z" fill="${COLORS.pac}"/>
    </g>
  </g>

  <!-- Ghosts -->
  <g>
    ${ghostMarkup}
  </g>

  <!-- Legend -->
  <g transform="translate(${legendX}, ${legendY})" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="11.5" fill="${COLORS.mute}">
    <text x="0" y="10">Less</text>
    <rect x="30" y="0" width="12" height="12" rx="2.5" fill="${COLORS.l0}"/>
    <rect x="46" y="0" width="12" height="12" rx="2.5" fill="${COLORS.l1}"/>
    <rect x="62" y="0" width="12" height="12" rx="2.5" fill="${COLORS.l2}"/>
    <rect x="78" y="0" width="12" height="12" rx="2.5" fill="${COLORS.l3}"/>
    <rect x="94" y="0" width="12" height="12" rx="2.5" fill="${COLORS.l4}"/>
    <text x="112" y="10">More</text>
  </g>
</svg>`;
}

function generateProjectCardSvg(project) {
  const W = 468;
  const H = 148;
  const lines = wrapText(project.desc, 49);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(project.name)}">
  <rect width="${W}" height="${H}" rx="14" fill="${COLORS.surface}"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="13" fill="none" stroke="${COLORS.yellow}" stroke-opacity="0.24" stroke-width="1.2"/>
  <text x="22" y="34" fill="${COLORS.ink}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-weight="700" font-size="17">${esc(project.name)}</text>
  ${lines
    .slice(0, 3)
    .map(
      (ln, idx) =>
        `<text x="22" y="${62 + idx * 20}" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="13.5">${esc(ln)}</text>`
    )
    .join('\n  ')}
  <circle cx="27" cy="${H - 24}" r="5" fill="${project.color}"/>
  <text x="39" y="${H - 20}" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="12.5">${esc(project.lang)}</text>
  <text x="${W - 22}" y="${H - 20}" text-anchor="end" fill="${COLORS.yellow}" font-family="'Courier New', Consolas, monospace" font-size="11">OPEN REPO ▶</text>
</svg>`;
}

function generateAchievementSvg() {
  const W = 960;
  const H = 86;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Pair Extraordinaire Achievement">
  <rect width="${W}" height="${H}" rx="14" fill="${COLORS.surface}"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="13" fill="none" stroke="${COLORS.yellow}" stroke-opacity="0.24" stroke-width="1.2"/>
  <text x="28" y="54" font-size="34">🤝</text>
  <text x="82" y="38" fill="${COLORS.ink}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-weight="700" font-size="16">Pair Extraordinaire</text>
  <text x="82" y="61" fill="${COLORS.mute}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-size="13.5">Earned on GitHub for co-authored, merged pull requests.</text>
</svg>`;
}

function generateStackSvg() {
  const W = 960;
  const H = 64;
  let x = 0;
  const pills = PROFILE.stack
    .map((tech) => {
      const pw = Math.max(96, tech.length * 10 + 38);
      const pill = `  <g transform="translate(${x}, 10)">
    <rect width="${pw}" height="42" rx="8" fill="${COLORS.surface}" stroke="${COLORS.line}"/>
    <rect width="4" height="42" rx="2" fill="${COLORS.yellow}"/>
    <text x="20" y="26" fill="${COLORS.ink}" font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-weight="500" font-size="14">${esc(tech)}</text>
  </g>`;
      x += pw + 14;
      return pill;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Tech Seen in Repos">
  <rect width="${W}" height="${H}" fill="${COLORS.bg}" rx="8"/>
${pills}
</svg>`;
}

async function main() {
  const remote = await fetchGitHubData();
  const stats = remote?.stats || PROFILE.stats;
  const calendar = remote?.calendar || sampleGrid();

  fs.writeFileSync(path.join(OUT_DIR, 'hero.svg'), generateHeroSvg(), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'stats.svg'), generateStatsSvg(stats), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'pacman-maze.svg'), generatePacmanMazeSvg(calendar), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'achievement.svg'), generateAchievementSvg(), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'stack.svg'), generateStackSvg(), 'utf8');

  for (const project of PROFILE.projects) {
    const fname = `card-${project.slug.toLowerCase()}.svg`;
    fs.writeFileSync(path.join(OUT_DIR, fname), generateProjectCardSvg(project), 'utf8');
  }

  console.log(`Generated arcade SVGs in ${OUT_DIR}`);
}

main();
