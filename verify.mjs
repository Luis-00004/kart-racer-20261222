// HOOKSHOT GP autotest — pure-logic simulation + file checks.
// Reads the real constants and track control points out of
// game/index.html so the test cannot drift away from the game.
// Run: node verify.mjs   (exit 0 = PASS)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'game/index.html'), 'utf8');
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};
const num = (name) => {
  const m = html.match(new RegExp(name + '\\s*=\\s*([0-9.]+)'));
  if (!m) throw new Error('constant not found in index.html: ' + name);
  return parseFloat(m[1]);
};

/* ---- hook: apex release must beat the spin penalty by a wide margin ---- */
const APEX_ALIGN = num('APEX_ALIGN');
const APEX_BOOST = num('APEX_BOOST_SPEED');
const SPIN = num('SPIN_SPEED');
const HOOK_RANGE = num('HOOK_RANGE');
const HOOK_RANGE_CHARGED = num('HOOK_RANGE_CHARGED');
check('apex alignment threshold is demanding but reachable',
  APEX_ALIGN > 0.7 && APEX_ALIGN < 0.95, `APEX_ALIGN=${APEX_ALIGN}`);
check('apex boost speed >> spin speed', APEX_BOOST > SPIN * 4,
  `boost=${APEX_BOOST} spin=${SPIN} ratio=${(APEX_BOOST / SPIN).toFixed(1)}x`);
check('hook charge extends range', HOOK_RANGE_CHARGED > HOOK_RANGE + 60,
  `${HOOK_RANGE} -> ${HOOK_RANGE_CHARGED}`);

// Simulate a swing: alignment sweeps -1..1 as the kart rounds the pylon;
// the green window must exist, be hittable at 60fps, and close again.
{
  let greenFrames = 0, sawRed = false, sawGreen = false, closedAfter = false;
  for (let swept = 0; swept <= 2.65; swept += (340 / 88) / 60) {
    const align = Math.cos(swept - 1.45);          // tangent vs road, model sweep
    if (align < 0.42) sawRed = true;
    if (align >= APEX_ALIGN) { sawGreen = true; greenFrames++; }
    else if (sawGreen && align < APEX_ALIGN) closedAfter = true;
  }
  check('swing passes red -> green apex -> closed (timing skill)',
    sawRed && sawGreen && closedAfter && greenFrames >= 3,
    `green window ~${greenFrames} frames at 60fps`);
}

/* ---- laps: progress unwrap over 3 laps reaches finish exactly ---- */
const ctrlMatch = html.match(/const CTRL = \[([\s\S]*?)\];/);
const CTRL = [...ctrlMatch[1].matchAll(/\[(\d+),(\d+)\]/g)]
  .map(m => [Number(m[1]), Number(m[2])]);
check('track control points parsed', CTRL.length >= 12, `${CTRL.length} points`);

// Rebuild the centreline the same way the game does (Catmull-Rom, 28/seg).
const line = [];
{
  const n = CTRL.length, SEG = 28;
  for (let i = 0; i < n; i++) {
    const p0 = CTRL[(i - 1 + n) % n], p1 = CTRL[i], p2 = CTRL[(i + 1) % n], p3 = CTRL[(i + 2) % n];
    for (let j = 0; j < SEG; j++) {
      const t = j / SEG, t2 = t * t, t3 = t2 * t;
      line.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
}
const N = line.length;
const TOTAL_LAPS = num('TOTAL_LAPS');
{
  // Walk the start index forward 3 full laps with the game's unwrap rule.
  let progress = -30, lastIdx = ((0 - 30) % N + N) % N, lapSeen = new Set();
  for (let step = 0; step < 3 * N + 60; step++) {
    const idx = (lastIdx + 1) % N;
    let d = idx - lastIdx; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
    if (Math.abs(d) < N / 4) progress += d;
    lastIdx = idx;
    lapSeen.add(Math.min(TOTAL_LAPS, Math.floor(Math.max(0, progress) / N) + 1));
  }
  check('lap counting visits 1,2,3 and finish threshold is crossed',
    lapSeen.has(1) && lapSeen.has(2) && lapSeen.has(3) && progress >= TOTAL_LAPS * N,
    `final progress=${progress} threshold=${TOTAL_LAPS * N}`);
}

/* ---- items: each pad type has a real, bounded effect in the source ---- */
check('boost pad grants speed', /pad\.type==='boost'[\s\S]{0,120}boostT=1\.25/.test(html));
check('hook pad grants charge', /pad\.type==='hook'[\s\S]{0,120}hookCharge/.test(html));
check('tar pad stocks a puck and E drops it',
  /pad\.type==='tar'[\s\S]{0,120}tarStock/.test(html) && /function dropTar/.test(html));
check('tar slows AI (slowT)', /HIT TAR/.test(html) && /slowT=2\.3/.test(html));
check('pads respawn on cooldown', /pad\.cooldown=6/.test(html));

/* ---- AI: pure-pursuit waypoint driving makes progress, no NaN ---- */
{
  const nearest = (x, y) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i++) {
      const d = (x - line[i].x) ** 2 + (y - line[i].y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const angDiff = (a, b) => {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  let allOk = true, lapsDone = [];
  for (let ai = 0; ai < 7; ai++) {
    let x = line[0].x, y = line[0].y, angle = 0, speed = 0;
    let idx = 0, lastIdx = 0, progress = 0, nan = false;
    const pace = 228 + ai * 4, dt = 1 / 60;
    for (let step = 0; step < 60 * 240 && progress < TOTAL_LAPS * N; step++) {
      const ahead = line[(idx + 20) % N];
      const want = Math.atan2(ahead.y - y, ahead.x - x);
      const steer = Math.max(-1, Math.min(1, angDiff(want, angle) * 2.1));
      angle += steer * 2.55 * Math.max(0.25, Math.min(1, speed / 150)) * dt;
      speed = Math.min(pace, speed + 185 * dt);
      x += Math.cos(angle) * speed * dt;
      y += Math.sin(angle) * speed * dt;
      if (!Number.isFinite(x + y + angle + speed)) { nan = true; break; }
      idx = nearest(x, y);
      let d = idx - lastIdx; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
      if (Math.abs(d) < N / 4) progress += d;
      lastIdx = idx;
    }
    lapsDone.push((progress / N).toFixed(2));
    if (nan || progress < TOTAL_LAPS * N) allOk = false;
  }
  check('all 7 AI pace profiles complete 3 laps, no NaN', allOk,
    `laps per AI: ${lapsDone.join(', ')}`);
}

/* ---- anti-softlock + controls present ---- */
check('soft wall slides instead of sticking', /Soft wall/.test(html));
check('respawn key + stuck auto-respawn', /respawn\(player\(\)\)/.test(html) && /stuckT>2\.6/.test(html));
check('keyboard + mouse controls', /keys\.a/.test(html) && /pointerdown/.test(html) && /hookHeld/.test(html));
check('countdown grid + finish state', /mode==='countdown'/.test(html) && /mode='finish'/.test(html));
check('screenshot states cover/race/item/finish',
  ['cover', 'race', 'item', 'finish'].every(s => html.includes(`'${s}'`)));

/* ---- files: sizes, offline, screenshot caps ---- */
const indexBytes = statSync(join(root, 'game/index.html')).size;
check('game/index.html <= 1MiB', indexBytes <= 1024 * 1024, `${indexBytes} bytes`);
check('no network references in game',
  !/https?:\/\//.test(html) && !/fetch\(|XMLHttpRequest|WebSocket/.test(html));
const shots = readdirSync(join(root, 'screenshots'))
  .filter(f => /\.(png|jpe?g)$/i.test(f)).sort();
check('3-4 screenshots', shots.length >= 3 && shots.length <= 4, shots.join(', '));
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
for (const s of shots) {
  const p = join(root, 'screenshots', s);
  const bytes = statSync(p).size;
  const dim = /\.jpe?g$/i.test(s) ? jpegSize(readFileSync(p)) : null;
  check(`screenshot ${s} <= 256KiB, long<=1280, short>=480`,
    bytes <= 262144 && dim && Math.max(dim.w, dim.h) <= 1280 && Math.min(dim.w, dim.h) >= 480,
    `${bytes} bytes ${dim ? dim.w + 'x' + dim.h : '?'}`);
}
const mainTs = readFileSync(join(root, 'main.ts'), 'utf8');
check('main.ts uses kit caps + buildDossier',
  /163840/.test(mainTs) && /262144/.test(mainTs) && /buildDossier/.test(mainTs));
check('vendor helper present', statSync(join(root, 'vendor/makefun-game.ts')).size > 10000);
check('LICENSE is MIT', /MIT License/.test(readFileSync(join(root, 'LICENSE'), 'utf8')));
check('README has BADGES placeholder line',
  /^BADGES$/m.test(readFileSync(join(root, 'README.md'), 'utf8')));

console.log(failures === 0 ? '\nALL CHECKS PASS' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
