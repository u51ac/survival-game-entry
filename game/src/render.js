// Drawing: the vale, its creatures, the firelight, and the HUD. Everything
// is canvas shapes in a woodcut palette — no images, no fonts but the
// system ones, so the game looks the same offline anywhere.

import { TUNE, PACK_LABELS } from './config.js';
import { darknessOf, isNight, phaseLeft } from './world.js';
import { BLUEPRINTS, blockedReason, costText } from './crafting.js';
import { wobble } from './random.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

/** The camera keeps the forager near the middle, never past the vale's edge. */
export function updateCamera(game, dt) {
  const p = game.forager;
  const tx = clamp(p.x + Math.cos(p.face) * TUNE.camera.lookahead - VIEW_W / 2, 0, game.vale.width - VIEW_W);
  const ty = clamp(p.y + Math.sin(p.face) * TUNE.camera.lookahead - VIEW_H / 2, 0, game.vale.height - VIEW_H);
  const k = Math.min(1, TUNE.camera.smooth * dt);
  game.cam.x += (tx - game.cam.x) * k;
  game.cam.y += (ty - game.cam.y) * k;
}

// ---- ground and growth ----

function paintGround(ctx, game) {
  const dark = darknessOf(game.vale);
  const base = mix([122, 148, 84], [34, 44, 34], dark);
  ctx.fillStyle = rgb(base);
  ctx.fillRect(game.cam.x - 40, game.cam.y - 40, VIEW_W + 80, VIEW_H + 80);

  // The clearing: a pale meadow worn bare at the vale's heart.
  const c = TUNE.vale.clearing;
  ctx.fillStyle = rgba(mix([178, 168, 116], [52, 58, 44], dark), 0.9);
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, c.r, c.r * 0.72, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Mottled grass patches, seeded by position so they never move.
  ctx.save();
  ctx.beginPath();
  ctx.rect(game.cam.x, game.cam.y, VIEW_W, VIEW_H);
  ctx.clip();
  for (let i = 0; i < 260; i++) {
    const gx = ((i * 613) % game.vale.width) + ((i * 37) % 53);
    const gy = ((i * 941) % game.vale.height) + ((i * 53) % 41);
    if (gx < game.cam.x - 30 || gx > game.cam.x + VIEW_W + 30) continue;
    if (gy < game.cam.y - 30 || gy > game.cam.y + VIEW_H + 30) continue;
    const shade = (i % 3) - 1;
    ctx.fillStyle = rgba(mix([104 + shade * 14, 132 + shade * 12, 70 + shade * 8], [28, 36, 28], dark), 0.35);
    ctx.beginPath();
    ctx.ellipse(gx, gy, 20 + (i % 5) * 5, 10 + (i % 3) * 4, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function rgb(c) {
  return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
}
function rgba(c, a) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
}

function drawPine(ctx, n, dark, t) {
  const sway = Math.sin(t * 0.8 + n.sway) * 0.03;
  const scale = n.state === 2 ? 0.45 : 1; // saplings are small
  ctx.save();
  ctx.translate(n.x, n.y);
  // A spent tree is only a stump until it regrows.
  if (n.state === 1) {
    ctx.fillStyle = rgb(mix([120, 92, 58], [40, 30, 20], dark));
    ctx.beginPath();
    ctx.ellipse(0, 4, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgb(mix([150, 118, 74], [52, 40, 26], dark));
    ctx.beginPath();
    ctx.ellipse(0, 2, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.rotate(sway);
  ctx.scale(scale, scale);
  // Trunk
  ctx.fillStyle = rgb(mix([94, 66, 40], [30, 22, 16], dark));
  ctx.fillRect(-5, -6, 10, 18);
  // Three stacked boughs, darker toward the sky
  const greens = [[58, 104, 52], [46, 88, 44], [36, 74, 38]];
  for (let i = 0; i < 3; i++) {
    const w = 46 - i * 11;
    const y = -14 - i * 17;
    ctx.fillStyle = rgb(mix(greens[i], [14, 22, 16], dark));
    ctx.beginPath();
    ctx.moveTo(0, y - 20);
    ctx.lineTo(-w / 2, y + 8);
    ctx.lineTo(w / 2, y + 8);
    ctx.closePath();
    ctx.fill();
  }
  // A few ember-red cones on an old pine
  if (n.state === 0) {
    ctx.fillStyle = rgb(mix([196, 92, 44], [90, 40, 20], dark));
    ctx.beginPath();
    ctx.arc(-9, -26, 2.6, 0, Math.PI * 2);
    ctx.arc(8, -38, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBoulder(ctx, n, dark) {
  ctx.save();
  ctx.translate(n.x, n.y);
  const g = mix([128, 128, 122], [44, 46, 48], dark);
  ctx.fillStyle = rgb(g);
  ctx.beginPath();
  ctx.moveTo(-n.radius, 6);
  ctx.lineTo(-n.radius * 0.7, -n.radius * 0.8);
  ctx.lineTo(n.radius * 0.2, -n.radius);
  ctx.lineTo(n.radius, -n.radius * 0.3);
  ctx.lineTo(n.radius * 0.8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba(mix([200, 200, 192], [70, 72, 74], dark), 0.5);
  ctx.beginPath();
  ctx.moveTo(-n.radius * 0.7, -n.radius * 0.8);
  ctx.lineTo(n.radius * 0.2, -n.radius);
  ctx.lineTo(n.radius * 0.5, -n.radius * 0.5);
  ctx.lineTo(-n.radius * 0.2, -n.radius * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTuft(ctx, n, dark, t) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.strokeStyle = rgb(mix([168, 178, 92], [60, 64, 36], dark));
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const bend = Math.sin(t * 1.3 + n.sway + i) * 3;
    ctx.beginPath();
    ctx.moveTo(i * 5, 4);
    ctx.quadraticCurveTo(i * 5 + bend, -8, i * 7 + bend * 1.6, -16 - Math.abs(i) * -2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBramble(ctx, n, dark) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.fillStyle = rgb(mix([52, 92, 48], [18, 30, 18], dark));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + n.sway;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 9, Math.sin(a) * 7 - 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n.state === 0) {
    ctx.fillStyle = rgb(mix([178, 52, 78], [80, 24, 36], dark));
    const spots = [[-8, -8], [4, -12], [10, -2], [-2, 2], [0, -8]];
    for (const [bx, by] of spots) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = rgba([255, 255, 255], 0.35);
    ctx.beginPath();
    ctx.arc(-8, -9, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFire(ctx, f, dark, t) {
  const flick = 1 + (wobble(t, TUNE.light.flickerHz, f.phase) - 0.5) * TUNE.light.flickerAmp * 2;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.kind === 'beacon') {
    // The beacon is a stacked pyre on a stone ring.
    ctx.fillStyle = rgb(mix([120, 118, 110], [46, 46, 46], dark));
    ctx.beginPath();
    ctx.ellipse(0, 10, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgb(mix([94, 66, 40], [30, 22, 16], dark));
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const a of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * 26, 8);
      ctx.lineTo(-Math.sin(a) * 26, -26);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = rgb(mix([120, 118, 110], [46, 46, 46], dark));
    ctx.beginPath();
    ctx.ellipse(0, 8, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgb(mix([94, 66, 40], [30, 22, 16], dark));
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 6);
    ctx.lineTo(16, -4);
    ctx.moveTo(16, 6);
    ctx.lineTo(-16, -4);
    ctx.stroke();
  }
  if (f.lit) {
    // Flame: three tongues, the outer one widest, all breathing.
    const h = (f.kind === 'beacon' ? 52 : 30) * flick;
    const flame = (w, hh, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.quadraticCurveTo(w, -hh * 0.45, w * 0.4, 4);
      ctx.quadraticCurveTo(0, 10, -w * 0.4, 4);
      ctx.quadraticCurveTo(-w, -hh * 0.45, 0, -hh);
      ctx.fill();
    };
    flame(20 * flick, h, 'rgba(226, 88, 32, 0.9)');
    flame(13 * flick, h * 0.72, 'rgba(242, 158, 44, 0.95)');
    flame(7 * flick, h * 0.45, 'rgba(250, 220, 120, 0.95)');
    // Rising sparks
    ctx.fillStyle = 'rgba(250, 190, 90, 0.8)';
    for (let i = 0; i < 4; i++) {
      const s = ((t * 0.5 + f.phase + i * 0.37) % 1);
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2.4 + t) * 10, -h * s - 6, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---- creatures ----

function drawForager(ctx, p, game, t) {
  const dark = darknessOf(game.vale);
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  if (p.iframes > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  if (p.rollT > 0) ctx.rotate(p.rollT * 10);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak and shoulders
  ctx.fillStyle = rgb(mix([96, 84, 60], [34, 30, 24], dark));
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(-13, 12);
  ctx.quadraticCurveTo(0, 17, 13, 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head
  ctx.fillStyle = rgb(mix([150, 118, 86], [58, 46, 34], dark));
  ctx.beginPath();
  ctx.arc(0, -14, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgb(mix([72, 62, 44], [26, 22, 16], dark));
  ctx.beginPath();
  ctx.arc(0, -16, 10, Math.PI, 0);
  ctx.fill();
  // Eyes in the hood's shade, looking where you aim
  const ex = Math.cos(p.face) * 3;
  const ey = Math.sin(p.face) * 2;
  ctx.fillStyle = 'rgba(255, 236, 180, 0.95)';
  ctx.beginPath();
  ctx.arc(-3.4 + ex, -14 + ey, 1.5, 0, Math.PI * 2);
  ctx.arc(3.4 + ex, -14 + ey, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // The tool in hand, swung with the arc
  const tool = game.tools.spear ? 'spear' : game.tools.hatchet ? 'hatchet' : game.tools.pick ? 'pick' : 'stick';
  const swingK = p.swingT > 0 ? Math.sin((1 - p.swingT / TUNE.forager.swingSeconds) * Math.PI) : 0;
  const armA = p.face + (swingK * 1.6 - 0.5);
  const hx = Math.cos(armA) * 18;
  const hy = Math.sin(armA) * 18;
  ctx.strokeStyle = rgb(mix([120, 92, 58], [44, 34, 22], dark));
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(armA);
  if (tool === 'spear') {
    ctx.strokeStyle = rgb(mix([120, 92, 58], [44, 34, 22], dark));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();
    ctx.fillStyle = rgb(mix([190, 196, 200], [70, 74, 78], dark));
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(32, -4);
    ctx.lineTo(32, 4);
    ctx.closePath();
    ctx.fill();
  } else if (tool === 'hatchet' || tool === 'pick') {
    ctx.strokeStyle = rgb(mix([120, 92, 58], [44, 34, 22], dark));
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = rgb(mix([150, 156, 160], [58, 60, 62], dark));
    ctx.beginPath();
    ctx.arc(12, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = rgb(mix([120, 92, 58], [44, 34, 22], dark));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Torch flame, carried in the off hand
  if (game.tools.torch) {
    const tx = -Math.cos(p.face) * 14 - 6;
    const ty = -Math.sin(p.face) * 14 + 4;
    const fl = 1 + (wobble(t, 7, 2) - 0.5) * 0.3;
    ctx.fillStyle = 'rgba(242, 158, 44, 0.95)';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 8 * fl, 4.5, 8 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(250, 220, 120, 0.95)';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 6 * fl, 2.2, 4.5 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Swing arc, a pale slash that reads instantly
  if (p.swingT > 0) {
    const k = 1 - p.swingT / TUNE.forager.swingSeconds;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(255, 244, 200, ${0.75 * (1 - k)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, TUNE.forager.swingReach * 0.8, p.swingAngle - 0.9 + k * 1.4, p.swingAngle - 0.9 + k * 1.4 + 0.9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWolf(ctx, w, dark, t) {
  const crouch = w.state === 'windup' ? 0.72 : 1;
  const bob = Math.sin(w.stepPhase) * 2;
  ctx.save();
  ctx.translate(w.x, w.y + bob * 0.3);
  ctx.scale(1, crouch);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(w.face);
  // Body and tail
  ctx.fillStyle = rgb(mix([74, 72, 82], [22, 22, 26], dark));
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-22, -2);
  ctx.quadraticCurveTo(-34, -8, -36, 2);
  ctx.quadraticCurveTo(-30, 6, -22, 4);
  ctx.fill();
  // Head, ears, snout
  ctx.beginPath();
  ctx.arc(22, -2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -10);
  ctx.lineTo(19, -18);
  ctx.lineTo(23, -10);
  ctx.moveTo(24, -11);
  ctx.lineTo(28, -18);
  ctx.lineTo(30, -9);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(30, -4);
  ctx.lineTo(40, 0);
  ctx.lineTo(30, 4);
  ctx.closePath();
  ctx.fill();
  // Ember eyes
  ctx.fillStyle = 'rgba(255, 120, 40, 0.95)';
  ctx.beginPath();
  ctx.arc(24, -5, 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride
  ctx.strokeStyle = rgb(mix([58, 56, 66], [18, 18, 22], dark));
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  const lp = Math.sin(w.stepPhase) * 5;
  for (const [lx, ly] of [[-14, 8], [12, 8]]) {
    ctx.beginPath();
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx + (lx < 0 ? lp : -lp), 13);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHare(ctx, h, dark, t) {
  const hop = h.state === 'flee' ? Math.abs(Math.sin(h.hopPhase)) * 5 : Math.sin(t * 2 + h.hopPhase) * 1;
  ctx.save();
  ctx.translate(h.x, h.y - hop);
  ctx.rotate(h.face);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 10 + hop, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const fur = mix([168, 148, 122], [56, 50, 42], dark);
  ctx.fillStyle = rgb(fur);
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears, up when grazing, flat when fleeing
  const earTilt = h.state === 'flee' ? 1.1 : 0.15;
  ctx.rotate(earTilt * 0.4);
  ctx.beginPath();
  ctx.ellipse(9, -9, 2.6, 7, 0.25, 0, Math.PI * 2);
  ctx.ellipse(5, -10, 2.6, 7, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(-earTilt * 0.4);
  ctx.beginPath();
  ctx.arc(11, -1, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgb(20,14,10)';
  ctx.beginPath();
  ctx.arc(13, -2, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- the world frame ----

export function paintWorld(ctx, game) {
  const vale = game.vale;
  const t = vale.elapsed;
  const dark = darknessOf(vale);
  ctx.save();
  ctx.translate(-game.cam.x, -game.cam.y);
  paintGround(ctx, game);

  // Nodes, fires, creatures and the forager, sorted by depth.
  const drawables = [];
  for (const n of vale.nodes) drawables.push({ y: n.y, draw: () => {
    if (n.kind === 'pine') drawPine(ctx, n, dark, t);
    else if (n.kind === 'boulder') drawBoulder(ctx, n, dark);
    else if (n.kind === 'tuft') drawTuft(ctx, n, dark, t);
    else drawBramble(ctx, n, dark);
  }});
  for (const f of vale.fires) drawables.push({ y: f.y, draw: () => drawFire(ctx, f, dark, t) });
  for (const h of game.hares) if (!h.dead) drawables.push({ y: h.y, draw: () => drawHare(ctx, h, dark, t) });
  for (const w of game.wolves) if (!w.dead) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, dark, t) });
  drawables.push({ y: game.forager.y, draw: () => drawForager(ctx, game.forager, game, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Night embers drift over everything.
  if (isNight(vale)) {
    ctx.fillStyle = 'rgba(255, 170, 80, 0.5)';
    for (const e of vale.embers) {
      const tw = 0.3 + 0.7 * wobble(t, 0.6, e.phase);
      ctx.globalAlpha = tw * 0.55;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Rain streaks, only when the sky says so.
  if (vale.rain > 0.12) {
    ctx.strokeStyle = `rgba(180, 200, 220, ${0.35 * vale.rain})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const rx = game.cam.x + ((i * 197 + t * 260) % (VIEW_W + 40)) - 20;
      const ry = game.cam.y + ((i * 311 + t * 420) % (VIEW_H + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
    }
    ctx.stroke();
  }
  ctx.restore();

  paintLight(ctx, game);
  paintVignette(ctx);
}

function paintLight(ctx, game) {
  const dark = darknessOf(game.vale);
  if (dark <= 0.02 && !isNight(game.vale)) return;
  if (!game.lightCanvas) {
    game.lightCanvas = document.createElement('canvas');
    game.lightCanvas.width = VIEW_W;
    game.lightCanvas.height = VIEW_H;
  }
  const lc = game.lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  lc.fillStyle = `rgba(8, 10, 26, ${dark})`;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, r, strength) => {
    const sx = wx - game.cam.x;
    const sy = wy - game.cam.y;
    if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
    const g = lc.createRadialGradient(sx, sy, r * 0.12, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, r, 0, Math.PI * 2);
    lc.fill();
  };
  const t = game.vale.elapsed;
  for (const f of game.vale.fires) {
    if (!f.lit) continue;
    const flick = 1 + (wobble(t, TUNE.light.flickerHz, f.phase) - 0.5) * TUNE.light.flickerAmp * 2;
    const r = (f.kind === 'beacon' ? TUNE.light.beaconRadius : TUNE.light.fireRadius) * flick;
    hole(f.x, f.y, r, 0.96);
  }
  if (game.tools.torch) {
    const flick = 1 + (wobble(t, TUNE.light.flickerHz + 1.3, 3) - 0.5) * 0.3;
    hole(game.forager.x, game.forager.y, TUNE.light.torchRadius * flick, 0.85);
  }
  // A little sight around the forager even without a flame.
  hole(game.forager.x, game.forager.y, 120, 0.5);
  lc.globalCompositeOperation = 'source-over';
  ctx.drawImage(game.lightCanvas, 0, 0);
}

function paintVignette(ctx) {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10, 12, 10, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(4, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label} ${Math.ceil(frac * 100)}`, x + 8, y + h / 2 + 0.5);
}

export function paintHud(ctx, game) {
  const p = game.forager;
  const F = TUNE.forager;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Vital bars, top left.
  bar(ctx, 18, 16, 240, 20, p.hp / F.maxHealth, '#c8452e', 'Health', '♥');
  bar(ctx, 18, 42, 240, 20, p.hunger / F.maxHunger, '#d9932e', 'Hunger', '◐');
  bar(ctx, 18, 68, 240, 20, p.warmth / F.maxWarmth, '#3e8fd9', 'Warmth', '♦');

  // The objective line, under the bars.
  ctx.fillStyle = '#f4ecd8';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.textAlign = 'left';
  let goal = 'Goal: gather wood, stone and fiber — raise the Signal Beacon';
  if (game.beacon && !game.beacon.lit) goal = 'Goal: light the Beacon with E, then live until dawn';
  if (game.beacon && game.beacon.lit) goal = 'Goal: the Beacon burns — survive until dawn!';
  ctx.fillText(goal, 18, 108);

  // Day and night clock, top centre.
  const left = phaseLeft(game.vale);
  const mm = Math.floor(left / 60);
  const ss = Math.floor(left % 60).toString().padStart(2, '0');
  const phaseName = isNight(game.vale) ? 'Night' : 'Day';
  ctx.fillStyle = 'rgba(10, 12, 10, 0.55)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 110, 12, 220, 56, 10);
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${phaseName} ${game.vale.day} · ${mm}:${ss}`, VIEW_W / 2, 29);
  // A little sun/moon dial under the text.
  const total = isNight(game.vale) ? TUNE.clock.nightSeconds : TUNE.clock.daySeconds;
  const frac = 1 - left / total;
  ctx.strokeStyle = 'rgba(244, 236, 216, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 58, 0, Math.PI, 0);
  ctx.stroke();
  const ax = VIEW_W / 2 - 26 + frac * 52;
  const ay = 58 - Math.sin(frac * Math.PI) * 10;
  ctx.fillStyle = isNight(game.vale) ? '#e8e4d0' : '#f7c948';
  ctx.beginPath();
  ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
  ctx.fill();
  if (isNight(game.vale)) {
    ctx.fillStyle = 'rgba(10, 12, 10, 0.85)';
    ctx.beginPath();
    ctx.arc(ax - 2.5, ay - 1.2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inventory, top right: one pill holding every count, so it never runs
  // into the clock in the middle.
  ctx.font = 'bold 13px Georgia, serif';
  const invText = Object.keys(PACK_LABELS).map((k) => `${PACK_LABELS[k]} ${game.inv[k]}`).join(' · ');
  const iw = ctx.measureText(invText).width + 20;
  ctx.fillStyle = 'rgba(10, 12, 10, 0.55)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 18 - iw, 14, iw, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  ctx.textAlign = 'center';
  ctx.fillText(invText, VIEW_W - 18 - iw / 2, 31);
  // Tools row under the pack.
  const tools = [];
  if (game.tools.hatchet) tools.push('Hatchet');
  if (game.tools.pick) tools.push('Pick');
  if (game.tools.spear) tools.push('Spear');
  if (game.tools.torch) tools.push('Torch');
  if (tools.length > 0) {
    ctx.fillStyle = 'rgba(10, 12, 10, 0.55)';
    ctx.font = '13px Georgia, serif';
    const tw = ctx.measureText(tools.join(' · ')).width + 18;
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 18 - tw, 44, tw, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#e8d9a0';
    ctx.textAlign = 'center';
    ctx.fillText(tools.join(' · '), VIEW_W - 18 - tw / 2, 60);
  }

  // Wolf warning, amber, centre top under the clock.
  if (game.warnWolves > 0 && isNight(game.vale)) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    const pulse = 0.75 + 0.25 * Math.sin(game.vale.elapsed * 5);
    ctx.globalAlpha = pulse;
    ctx.fillText(`⚠ ${game.warnWolves} ${game.warnWolves === 1 ? 'wolf' : 'wolves'} close!`, VIEW_W / 2, 92);
    ctx.globalAlpha = 1;
  }

  // Toast message, bottom centre.
  if (game.toast && game.toast.t > 0) {
    ctx.globalAlpha = clamp(game.toast.t, 0, 1);
    ctx.fillStyle = 'rgba(10, 12, 10, 0.65)';
    ctx.font = '15px Georgia, serif';
    const tw = ctx.measureText(game.toast.text).width + 28;
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - tw / 2, VIEW_H - 64, tw, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#f4ecd8';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast.text, VIEW_W / 2, VIEW_H - 44);
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom left.
  ctx.fillStyle = 'rgba(244, 236, 216, 0.75)';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click swing · E gather · Q eat · C craft · Space roll · Shift sprint · P pause', 18, VIEW_H - 14);

  // Crosshair at the mouse.
  const m = game.keys.mouse;
  ctx.strokeStyle = 'rgba(244, 236, 216, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(m.x, m.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(m.x - 13, m.y);
  ctx.lineTo(m.x - 5, m.y);
  ctx.moveTo(m.x + 5, m.y);
  ctx.lineTo(m.x + 13, m.y);
  ctx.moveTo(m.x, m.y - 13);
  ctx.lineTo(m.x, m.y - 5);
  ctx.moveTo(m.x, m.y + 5);
  ctx.lineTo(m.x, m.y + 13);
  ctx.stroke();

  if (game.craftOpen) paintCraftPanel(ctx, game);
  if (game.banner && game.banner.t > 0) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp(game.banner.t, 0, 1);
    ctx.fillText(game.banner.text, VIEW_W / 2, 150);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---- the crafting panel ----

export function craftPanelRects(game) {
  const rects = [];
  const x = VIEW_W - 348;
  let y = 140; // below the panel's title and subtitle
  for (const bp of BLUEPRINTS) {
    rects.push({ id: bp.id, x, y, w: 330, h: 56 });
    y += 62;
  }
  return rects;
}

function paintCraftPanel(ctx, game) {
  const rects = craftPanelRects(game);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 14, 10, 0.82)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 360, 84, 342, 62 * BLUEPRINTS.length + 96, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 217, 160, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Crafting  [C to close]', VIEW_W - 344, 110);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = 'rgba(244, 236, 216, 0.7)';
  ctx.fillText('Click a recipe, or press its number key.', VIEW_W - 344, 128);

  const m = game.keys.mouse;
  BLUEPRINTS.forEach((bp, i) => {
    const r = rects[i];
    const why = blockedReason(game, bp);
    const hover = m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;
    ctx.fillStyle = hover ? 'rgba(232, 217, 160, 0.16)' : 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.fillStyle = why ? 'rgba(244, 236, 216, 0.45)' : '#f4ecd8';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`[${bp.key}] ${bp.name}`, r.x + 10, r.y + 20);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = 'rgba(244, 236, 216, 0.75)';
    ctx.fillText(bp.blurb, r.x + 10, r.y + 37, r.w - 20);
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = why ? '#e08a7a' : '#a8d18a';
    ctx.fillText(why ?? costText(bp.cost), r.x + r.w - 10, r.y + 20);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

// ---- screens ----

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(6, 8, 12, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function titleText(ctx, lines, y0) {
  let y = y0;
  for (const { text, font, color } of lines) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, VIEW_W / 2, y);
    y += parseInt(font.match(/(\d+)px/)[1], 10) * 1.5;
  }
}

export function paintTitle(ctx, game) {
  paintWorld(ctx, game);
  dim(ctx, 0.55);
  titleText(ctx, [
    { text: 'EMBERWOOD', font: 'bold 64px Georgia, serif', color: '#f7c948' },
    { text: 'Survive the Ashen Vale', font: 'italic 26px Georgia, serif', color: '#f4ecd8' },
    { text: 'A forager, a valley, one long night at a time.', font: '17px Georgia, serif', color: '#cfc4a4' },
    { text: 'Gather by day. Craft a campfire before dark. Raise the Beacon —', font: '17px Georgia, serif', color: '#cfc4a4' },
    { text: 'light it, and live until dawn to be rescued.', font: '17px Georgia, serif', color: '#cfc4a4' },
    { text: 'Click or press Enter to begin', font: 'bold 20px Georgia, serif', color: '#ffe9a8' },
    { text: 'WASD move · mouse aim · Click swing · E gather · Q eat · C craft · Space roll · Shift sprint', font: '14px Georgia, serif', color: '#a8b09a' },
  ], 150);
}

export function paintPause(ctx, game) {
  paintWorld(ctx, game);
  paintHud(ctx, game);
  dim(ctx, 0.5);
  titleText(ctx, [
    { text: 'Paused', font: 'bold 48px Georgia, serif', color: '#f4ecd8' },
    { text: 'The vale waits. Press P to keep surviving.', font: '18px Georgia, serif', color: '#cfc4a4' },
  ], 300);
}

export function paintEnd(ctx, game, won) {
  paintWorld(ctx, game);
  dim(ctx, won ? 0.35 : 0.6);
  const s = game.stats;
  const lines = won
    ? [
      { text: 'RESCUED AT DAWN', font: 'bold 56px Georgia, serif', color: '#ffe9a8' },
      { text: 'The Beacon burned all night, and the rescue came with the sun.', font: '19px Georgia, serif', color: '#f4ecd8' },
    ]
    : [
      { text: 'THE VALE KEEPS YOU', font: 'bold 52px Georgia, serif', color: '#e08a7a' },
      { text: game.deathCause || 'The cold and the dark were stronger this time.', font: '19px Georgia, serif', color: '#f4ecd8' },
    ];
  lines.push(
    { text: `Survived ${game.vale.day - 1} ${game.vale.day - 1 === 1 ? 'night' : 'nights'} · Gathered ${s.gathered} times · Built ${s.built} things · Wolves driven off: ${s.wolvesSlain}`, font: '16px Georgia, serif', color: '#cfc4a4' },
    { text: 'Press Enter to play again', font: 'bold 19px Georgia, serif', color: '#ffe9a8' },
  );
  titleText(ctx, lines, 250);
}
