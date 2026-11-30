// The look of the game: one canvas, one dusk-to-dawn family of colours,
// the world drawn in depth order, firelight that actually pushes the
// night back, and a HUD in the same wood-and-parchment art as the vale.
import { VIEW, WORLD, DAY_LENGTH, DAY_TOTAL, PALETTE, PLAYER, WOLF, RECIPES, ITEMS } from './config.js';
import { hotbarSlots, canCraft } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = 'Georgia, serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
  }
  resize();
  window.addEventListener('resize', resize);

  // The camera keeps the player centred, clamped to the vale's edge.
  function camera(player) {
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2)),
    };
  }

  // Ground: grass tinted by the hour, mown patches for texture, the pond
  // with a slow shimmer, and the flower meadows.
  function drawGround(c, world, light, time) {
    const base = light > 0.6 ? PALETTE.grassDay : light > 0.25 ? PALETTE.grassDusk : PALETTE.grassNight;
    c.fillStyle = base;
    c.fillRect(0, 0, WORLD.width, WORLD.height);
    c.save();
    c.globalAlpha = 0.16;
    for (let i = 0; i < 90; i += 1) {
      const gx = (i * 373) % WORLD.width;
      const gy = (i * 911) % WORLD.height;
      c.fillStyle = i % 3 === 0 ? '#6f9a55' : '#4a743c';
      c.beginPath();
      c.ellipse(gx, gy, 60 + (i % 5) * 18, 40 + (i % 4) * 12, (i % 7) * 0.4, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    const pond = world.state.pond;
    c.fillStyle = light > 0.25 ? PALETTE.water : PALETTE.waterNight;
    c.beginPath();
    c.ellipse(pond.x, pond.y, pond.r, pond.r * 0.72, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(220,240,245,0.35)';
    c.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const rr = pond.r * (0.35 + i * 0.22);
      c.beginPath();
      c.ellipse(pond.x, pond.y, rr, rr * 0.72, 0, time * 0.4 + i * 2, time * 0.4 + i * 2 + 1.6);
      c.stroke();
    }
    for (const f of world.state.flowers) {
      c.fillStyle = f.color;
      c.beginPath();
      c.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f7e9a0';
      c.beginPath();
      c.arc(f.x, f.y, 1.4, 0, Math.PI * 2);
      c.fill();
    }
  }

  function healthPips(c, y, frac, color) {
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(-16, y, 32, 5);
    c.fillStyle = color;
    c.fillRect(-16, y, 32 * frac, 5);
  }

  function drawTree(c, t, light, time) {
    const sway = Math.sin(time * 0.9 + t.sway) * 2;
    c.save();
    c.translate(t.x + sway, t.y);
    c.scale(t.size, t.size);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(0, 6, 20, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PALETTE.trunk;
    c.fillRect(-4, -6, 8, 18);
    if (t.kind === 'pine') {
      c.fillStyle = light > 0.25 ? PALETTE.pine : PALETTE.pineNight;
      for (let i = 0; i < 3; i += 1) {
        const w = 34 - i * 9;
        const y = -8 - i * 16;
        c.beginPath();
        c.moveTo(0, y - 18);
        c.lineTo(-w / 2, y + 8);
        c.lineTo(w / 2, y + 8);
        c.closePath();
        c.fill();
      }
    } else {
      c.fillStyle = light > 0.25 ? '#4d7a35' : '#24402a';
      c.beginPath();
      c.arc(-12, -18, 15, 0, Math.PI * 2);
      c.arc(10, -22, 17, 0, Math.PI * 2);
      c.arc(0, -32, 16, 0, Math.PI * 2);
      c.fill();
    }
    if (t.hp < t.maxHp) healthPips(c, -58, t.hp / t.maxHp, '#e8b06a');
    c.restore();
  }

  function drawRock(c, r, light) {
    c.save();
    c.translate(r.x, r.y);
    c.scale(r.size, r.size);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(0, 8, 20, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = light > 0.25 ? PALETTE.rock : PALETTE.rockNight;
    c.beginPath();
    c.moveTo(-18, 8);
    c.lineTo(-12, -12);
    c.lineTo(4, -16);
    c.lineTo(18, 0);
    c.lineTo(12, 10);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.beginPath();
    c.moveTo(-12, -12);
    c.lineTo(4, -16);
    c.lineTo(8, -6);
    c.lineTo(-6, -4);
    c.closePath();
    c.fill();
    if (r.hp < r.maxHp) healthPips(c, -26, r.hp / r.maxHp, '#c9d2da');
    c.restore();
  }

  function drawBush(c, b) {
    c.save();
    c.translate(b.x, b.y);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.beginPath();
    c.ellipse(0, 6, 18, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3d6b2f';
    c.beginPath();
    c.arc(-8, -4, 11, 0, Math.PI * 2);
    c.arc(8, -6, 12, 0, Math.PI * 2);
    c.arc(0, -12, 11, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < b.berries; i += 1) {
      const a = (i / Math.max(1, b.berries)) * Math.PI * 2;
      c.fillStyle = PALETTE.berry;
      c.beginPath();
      c.arc(Math.cos(a) * 9, -6 + Math.sin(a) * 6, 3.2, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  // One flame, three nested tongues, flickering with the clock.
  function drawFlame(c, x, y, scale, time) {
    const flick = 1 + Math.sin(time * 11) * 0.12 + Math.sin(time * 23 + 1) * 0.08;
    c.save();
    c.translate(x, y);
    c.scale(scale * flick, scale * (2 - flick) * 0.9);
    const tongue = (top, wide, tall, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, top);
      c.quadraticCurveTo(wide, -6, wide * 0.55, tall);
      c.quadraticCurveTo(0, tall + 6, -wide * 0.55, tall);
      c.quadraticCurveTo(-wide, -6, 0, top);
      c.fill();
    };
    tongue(-26, 14, 6, PALETTE.fireEdge);
    tongue(-18, 9, 5, PALETTE.fireMid);
    tongue(-10, 5, 4, PALETTE.fireCore);
    c.restore();
  }

  function drawFire(c, f, time) {
    c.save();
    c.translate(f.x, f.y);
    if (f.kind === 'beacon') {
      // Tall pyre: stacked logs, a flame on top, a smoke signal.
      c.fillStyle = '#5a3a22';
      c.fillRect(-16, -34, 32, 40);
      c.fillStyle = '#7a5230';
      c.fillRect(-20, -40, 40, 8);
      c.fillRect(-14, -18, 28, 6);
      if (f.lit) {
        drawFlame(c, 0, -44, 2.2, time);
        c.fillStyle = 'rgba(230,230,230,0.5)';
        for (let i = 0; i < 5; i += 1) {
          const sy = -70 - ((time * 22 + i * 34) % 170);
          const sx = Math.sin(time * 0.7 + i * 1.7) * 12 + i * 3;
          c.beginPath();
          c.arc(sx, sy, 10 + i * 2.5, 0, Math.PI * 2);
          c.fill();
        }
      } else {
        c.fillStyle = PALETTE.hudParchment;
        c.font = `bold 11px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('unlit', 0, -52);
      }
    } else {
      // Stone ring, crossed logs, flame — or cold ash when it is out.
      c.fillStyle = '#7d838a';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        c.beginPath();
        c.arc(Math.cos(a) * 17, Math.sin(a) * 12 + 4, 5, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#5a3a22';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-10, 6);
      c.lineTo(10, -4);
      c.moveTo(10, 6);
      c.lineTo(-10, -4);
      c.stroke();
      if (f.lit) drawFlame(c, 0, -2, 1.4, time);
      else {
        c.fillStyle = '#555';
        c.beginPath();
        c.arc(0, 0, 8, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  function drawRabbit(c, r) {
    const hop = Math.abs(Math.sin(r.hop * 6)) * 4;
    c.save();
    c.translate(r.x, r.y - hop);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath();
    c.ellipse(0, 8 + hop, 12, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#cbb59a';
    c.beginPath();
    c.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(8, -6, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8d9c2';
    c.fillRect(4, -18, 3, 10);
    c.fillRect(9, -18, 3, 10);
    c.fillStyle = '#2a2118';
    c.beginPath();
    c.arc(10, -7, 1.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawWolf(c, w, time) {
    const bob = Math.sin(time * 8 + w.x) * 1.5;
    c.save();
    c.translate(w.x, w.y + bob);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.ellipse(0, 10, 18, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = w.hitFlash > 0 ? '#8a4a4a' : PALETTE.wolf;
    c.beginPath();
    c.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(16, -6, 9, 0, Math.PI * 2);
    c.fill();
    // Ears.
    c.beginPath();
    c.moveTo(10, -12);
    c.lineTo(13, -22);
    c.lineTo(17, -12);
    c.closePath();
    c.moveTo(18, -13);
    c.lineTo(21, -23);
    c.lineTo(25, -13);
    c.closePath();
    c.fill();
    // Tail.
    c.strokeStyle = PALETTE.wolf;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-18, -2);
    c.quadraticCurveTo(-30, -8, -28, 4);
    c.stroke();
    // Ember eyes — the thing you see first at night.
    c.fillStyle = PALETTE.wolfEye;
    c.beginPath();
    c.arc(19, -8, 2.2, 0, Math.PI * 2);
    c.arc(14, -8, 2.2, 0, Math.PI * 2);
    c.fill();
    if (w.hp < WOLF.hp) healthPips(c, -30, w.hp / WOLF.hp, '#e85d2a');
    c.restore();
  }

  function drawTool(c, kind, time) {
    // The tool in hand, held out toward the aim. Returns nothing; draws at
    // the origin, already rotated toward the aim by the caller.
    if (kind === 'hatchet') {
      c.fillStyle = '#6b4a2f';
      c.fillRect(-1.5, -12, 3, 22);
      c.fillStyle = '#b9c2cc';
      c.beginPath();
      c.moveTo(0, -14);
      c.lineTo(9, -8);
      c.lineTo(0, -4);
      c.closePath();
      c.fill();
    } else if (kind === 'pick') {
      c.fillStyle = '#6b4a2f';
      c.fillRect(-1.5, -10, 3, 20);
      c.strokeStyle = '#b9c2cc';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-8, -12);
      c.quadraticCurveTo(0, -18, 8, -12);
      c.stroke();
    } else if (kind === 'spear') {
      c.fillStyle = '#6b4a2f';
      c.fillRect(-1.5, -16, 3, 30);
      c.fillStyle = '#c9d2da';
      c.beginPath();
      c.moveTo(0, -24);
      c.lineTo(4, -14);
      c.lineTo(-4, -14);
      c.closePath();
      c.fill();
    } else if (kind === 'torch') {
      c.fillStyle = '#6b4a2f';
      c.fillRect(-2, -8, 4, 16);
      drawFlame(c, 0, -12, 0.55, time);
    }
  }

  function drawPlayer(c, p, time) {
    const swinging = p.swingTimer > 0;
    const swingT = swinging ? 1 - p.swingTimer / PLAYER.swingTime : 0;
    const rolling = p.rollTimer > 0;
    c.save();
    c.translate(p.x, p.y);
    if (p.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0) c.globalAlpha = 0.55;
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.ellipse(0, 12, 15, 5, 0, 0, Math.PI * 2);
    c.fill();
    if (rolling) c.rotate(p.rollTimer * 18);
    // Cloak body.
    c.fillStyle = PALETTE.playerCloak;
    c.beginPath();
    c.moveTo(0, -14);
    c.quadraticCurveTo(13, -2, 11, 12);
    c.quadraticCurveTo(0, 16, -11, 12);
    c.quadraticCurveTo(-13, -2, 0, -14);
    c.fill();
    // Belt + satchel.
    c.fillStyle = '#5a3a22';
    c.fillRect(-11, 2, 22, 3);
    c.fillStyle = '#8a6a48';
    c.fillRect(6, 4, 7, 8);
    // Hood + face, turned toward the aim.
    c.fillStyle = PALETTE.playerHood;
    c.beginPath();
    c.arc(0, -16, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8c39a';
    c.beginPath();
    c.arc(Math.cos(p.face) * 3, -16 + Math.sin(p.face) * 3, 6.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2a2118';
    c.beginPath();
    c.arc(Math.cos(p.face) * 5 - Math.sin(p.face) * 2.4, -16 + Math.sin(p.face) * 5 + Math.cos(p.face) * 2.4, 1.3, 0, Math.PI * 2);
    c.arc(Math.cos(p.face) * 5 + Math.sin(p.face) * 2.4, -16 + Math.sin(p.face) * 5 - Math.cos(p.face) * 2.4, 1.3, 0, Math.PI * 2);
    c.fill();
    // Tool in hand, swung in an arc while attacking.
    if (p.selected !== 'hands') {
      const ang = p.face + (swinging ? -1.2 + swingT * 2.2 : -0.5);
      const hx = Math.cos(ang) * 16;
      const hy = Math.sin(ang) * 16 - 4;
      c.save();
      c.translate(hx, hy);
      c.rotate(ang + Math.PI / 2);
      drawTool(c, p.selected, time);
      c.restore();
      if (swinging) {
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, -4, 30, p.face - 1.1 + swingT * 1.6, p.face - 0.5 + swingT * 1.6);
        c.stroke();
      }
    }
    c.restore();
  }

  function drawParticles(c, world) {
    for (const p of world.state.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'ember') {
        c.fillStyle = p.color;
        c.globalAlpha = a;
        c.beginPath();
        c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        c.fill();
      } else if (p.kind === 'firefly') {
        c.fillStyle = '#d8f79a';
        c.globalAlpha = a * (0.5 + 0.5 * Math.sin(p.life * 9));
        c.beginPath();
        c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        c.fill();
      } else if (p.kind === 'rain') {
        c.strokeStyle = 'rgba(160,190,210,0.5)';
        c.globalAlpha = a;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - 3, p.y + 14);
        c.stroke();
      } else if (p.kind === 'leaf') {
        c.fillStyle = p.color;
        c.globalAlpha = a * 0.8;
        c.fillRect(p.x, p.y, p.size, p.size * 0.6);
      }
    }
    c.globalAlpha = 1;
    // Floating pickup text.
    c.font = `bold 13px ${FONT}`;
    c.textAlign = 'center';
    for (const f of world.state.floats) {
      c.globalAlpha = Math.min(1, f.life / 0.5);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
  }

  // Night darkness with holes of warm light around fires, the torch and
  // the player — then a warm tint inside the lit areas.
  function drawLighting(c, world, player, light, cam) {
    if (light > 0.55) return;
    const time = world.state.time;
    const darkness = 1 - light;
    const off = document.createElement('canvas');
    off.width = VIEW.width;
    off.height = VIEW.height;
    const oc = off.getContext('2d');
    oc.fillStyle = `rgba(8,12,34,${0.82 * darkness})`;
    oc.fillRect(0, 0, VIEW.width, VIEW.height);
    oc.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, r, strength) => {
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      const grad = oc.createRadialGradient(sx, sy, 8, sx, sy, r);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      oc.fillStyle = grad;
      oc.beginPath();
      oc.arc(sx, sy, r, 0, Math.PI * 2);
      oc.fill();
    };
    for (const f of world.state.fires) {
      if (f.lit) hole(f.x, f.y, f.kind === 'beacon' ? 320 : 230, 0.95);
    }
    if (player.torchLit) hole(player.x, player.y, 170 + Math.sin(time * 11) * 6, 0.9);
    hole(player.x, player.y, 90, 0.55);
    c.drawImage(off, 0, 0, VIEW.width, VIEW.height);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const f of world.state.fires) {
      if (!f.lit) continue;
      const sx = f.x - cam.x;
      const sy = f.y - cam.y;
      const r = f.kind === 'beacon' ? 260 : 180;
      const grad = c.createRadialGradient(sx, sy, 10, sx, sy, r);
      grad.addColorStop(0, 'rgba(255,150,60,0.20)');
      grad.addColorStop(1, 'rgba(255,150,60,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  // One labelled stat bar.
  function bar(c, x, y, w, h, frac, color, label) {
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.beginPath();
    c.roundRect(x, y, w, h, 4);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x + 1.5, y + 1.5, Math.max(0, (w - 3) * Math.max(0, Math.min(1, frac))), h - 3, 3);
    c.fill();
    c.fillStyle = PALETTE.hudParchment;
    c.font = `bold 11px ${FONT}`;
    c.textAlign = 'left';
    c.fillText(label, x + 6, y + h - 4.5);
  }

  function panel(c, x, y, w, h) {
    c.fillStyle = 'rgba(30,20,12,0.72)';
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fill();
    c.strokeStyle = 'rgba(242,227,194,0.5)';
    c.lineWidth = 1.5;
    c.stroke();
  }

  function drawHUD(c, g) {
    const { world, player, screen, wolves } = g;
    const time = world.state.time;
    const tod = world.timeOfDay();
    const dayFrac = tod / DAY_TOTAL;

    // Top-left: vitals.
    c.save();
    panel(c, 14, 12, 250, 108);
    const lowHp = player.hp <= 30;
    bar(c, 26, 22, 226, 16, player.hp / 100, lowHp ? '#ff3b30' : '#d95f4b', `HP  Health ${Math.ceil(player.hp)}`);
    bar(c, 26, 44, 226, 16, player.hunger / 100, '#e8a04c', `FOOD  Hunger ${Math.ceil(player.hunger)}`);
    bar(c, 26, 66, 226, 16, player.warmth / 100, '#e8b04c', `HEAT  Warmth ${Math.ceil(player.warmth)}`);
    bar(c, 26, 88, 226, 16, player.stamina / 100, '#7fb069', `RUN  Stamina ${Math.ceil(player.stamina)}`);
    c.restore();

    // Top-centre: day dial, weather, and a wolf warning at night.
    c.save();
    panel(c, VIEW.width / 2 - 190, 12, 380, 62);
    c.fillStyle = PALETTE.hudParchment;
    c.font = `bold 17px ${FONT}`;
    c.textAlign = 'center';
    const phase = world.isNight() ? 'Night' : tod < DAY_LENGTH - 12 ? 'Day' : 'Dusk';
    c.fillText(`Day ${world.state.day} — ${phase}`, VIEW.width / 2, 36);
    // Sun/moon travelling its arc.
    c.strokeStyle = 'rgba(242,227,194,0.6)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(VIEW.width / 2, 62, 34, Math.PI, 0);
    c.stroke();
    const a = Math.PI + dayFrac * Math.PI;
    const ox = VIEW.width / 2 + Math.cos(a) * 34;
    const oy = 62 - Math.sin(a) * 34;
    c.fillStyle = world.isNight() ? '#e8ecf5' : '#ffd27a';
    c.beginPath();
    c.arc(ox, oy, 7, 0, Math.PI * 2);
    c.fill();
    c.font = `12px ${FONT}`;
    const weatherLabel = world.state.weather === 'clear' ? 'Clear skies' : world.state.weather === 'drizzle' ? 'Light drizzle' : 'Rain';
    const nearWolves = wolves.filter((w) => Math.hypot(w.x - player.x, w.y - player.y) < 420).length;
    const rightLabel = world.isNight() && nearWolves > 0
      ? `${weatherLabel}  ·  ${nearWolves} ${nearWolves === 1 ? 'wolf' : 'wolves'} close!`
      : weatherLabel;
    c.fillStyle = world.isNight() && nearWolves > 0 ? '#ffb347' : PALETTE.hudParchment;
    c.fillText(rightLabel, VIEW.width / 2, 68);
    c.restore();

    // Objective banner.
    if (screen === SCREEN_PLAY) {
      c.save();
      c.font = `italic 14px ${FONT}`;
      c.textAlign = 'center';
      const obj = g.objective;
      const w = c.measureText(obj).width + 28;
      c.fillStyle = 'rgba(30,20,12,0.66)';
      c.beginPath();
      c.roundRect(VIEW.width / 2 - w / 2, 82, w, 26, 8);
      c.fill();
      c.fillStyle = '#ffe9b0';
      c.fillText(obj, VIEW.width / 2, 100);
      c.restore();
    }

    // Top-right: inventory counts.
    c.save();
    panel(c, VIEW.width - 214, 12, 200, 108);
    c.fillStyle = PALETTE.hudParchment;
    c.font = `bold 13px ${FONT}`;
    c.textAlign = 'left';
    const inv = player.inv;
    const rows = [
      ['Wood', inv.wood, '#b07a45'], ['Stone', inv.stone, '#9aa3ad'],
      ['Fiber', inv.fiber, '#c9d67a'], ['Berries', inv.berry, '#e05a7a'],
      ['Raw meat', inv.meat, '#d97b6c'], ['Cooked', inv.cooked, '#e8a04c'],
    ];
    rows.forEach((row, i) => {
      const y = 32 + i * 14;
      c.fillStyle = row[2];
      c.beginPath();
      c.arc(VIEW.width - 196, y - 4, 4.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PALETTE.hudParchment;
      c.fillText(`${row[0]}: ${row[1]}`, VIEW.width - 184, y);
    });
    c.restore();

    // Bottom: hotbar.
    const slots = hotbarSlots(player);
    const slotW = 64;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = VIEW.width / 2 - totalW / 2;
    const sy = VIEW.height - 72;
    slots.forEach((slot, i) => {
      const sel = player.selected === slot.id;
      c.save();
      c.fillStyle = sel ? 'rgba(201,111,46,0.9)' : 'rgba(30,20,12,0.78)';
      c.beginPath();
      c.roundRect(sx, sy, slotW, 52, 8);
      c.fill();
      c.strokeStyle = sel ? '#ffd27a' : 'rgba(242,227,194,0.45)';
      c.lineWidth = sel ? 2.5 : 1.5;
      c.stroke();
      c.fillStyle = PALETTE.hudParchment;
      c.font = `bold 11px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(slot.name, sx + slotW / 2, sy + 34);
      c.fillStyle = 'rgba(242,227,194,0.7)';
      c.font = `10px ${FONT}`;
      c.fillText(`${i + 1}`, sx + slotW / 2, sy + 48);
      sx += slotW + 8;
      c.restore();
    });
    c.save();
    c.fillStyle = 'rgba(242,227,194,0.85)';
    c.font = `12px ${FONT}`;
    c.textAlign = 'center';
    c.fillText('WASD move · Mouse aim · Click use tool · E gather / interact · Q eat · C craft · Space roll · Shift sprint · M mute', VIEW.width / 2, VIEW.height - 8);
    c.restore();

    // Toasts under the objective banner.
    c.save();
    c.font = `italic 14px ${FONT}`;
    c.textAlign = 'center';
    world.state.toasts.forEach((t, i) => {
      c.globalAlpha = Math.min(1, t.life);
      c.fillStyle = '#ffe9b0';
      c.fillText(t.text, VIEW.width / 2, 128 + i * 22);
    });
    c.restore();

    if (g.craftOpen) drawCraft(c, g);

    // Low-stat warnings, blinking.
    if (screen === SCREEN_PLAY) {
      c.save();
      c.font = `bold 15px ${FONT}`;
      c.textAlign = 'center';
      let warn = '';
      if (player.hp < 30) warn = 'You are badly hurt — bandage or rest by a fire!';
      else if (player.hunger < 25) warn = 'Hungry — press Q to eat.';
      else if (player.warmth < 25 && world.isNight()) warn = 'Freezing — get to a campfire!';
      if (warn) {
        c.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#ff6b5e' : '#ffb3ab';
        c.fillText(warn, VIEW.width / 2, 160);
      }
      c.restore();
    }
  }

  function drawCraft(c, g) {
    const { player, world } = g;
    const w = 430;
    const h = 34 + RECIPES.length * 40 + 16;
    const x = VIEW.width - w - 16;
    const y = 130;
    c.save();
    c.fillStyle = 'rgba(28,18,10,0.92)';
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fill();
    c.strokeStyle = '#c96f2e';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#ffd27a';
    c.font = `bold 16px ${FONT}`;
    c.textAlign = 'left';
    c.fillText('Crafting  (C to close)', x + 16, y + 24);
    RECIPES.forEach((r, i) => {
      const ry = y + 34 + i * 40;
      const check = canCraft(player, world, r);
      c.fillStyle = i === g.craftIndex ? 'rgba(201,111,46,0.35)' : 'rgba(255,255,255,0.04)';
      c.beginPath();
      c.roundRect(x + 8, ry, w - 16, 36, 6);
      c.fill();
      c.fillStyle = check.ok ? PALETTE.hudParchment : 'rgba(242,227,194,0.45)';
      c.font = `bold 13px ${FONT}`;
      c.fillText(`${i + 1}. ${r.name}`, x + 16, ry + 15);
      c.font = `11px ${FONT}`;
      c.fillStyle = check.ok ? '#c9d67a' : '#d97b6c';
      const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${ITEMS[k].name}`).join(' + ');
      c.fillText(cost + (r.needsFire ? '  · needs fire' : ''), x + 16, ry + 30);
      c.fillStyle = 'rgba(242,227,194,0.75)';
      c.font = `italic 11px ${FONT}`;
      c.textAlign = 'right';
      c.fillText(r.desc, x + w - 14, ry + 15);
      c.textAlign = 'left';
    });
    c.restore();
  }

  // A centred title panel for the title, pause, game-over and win screens.
  function drawPanel(c, title, lines, accent) {
    c.save();
    const w = 560;
    const h = 120 + lines.length * 26;
    const x = VIEW.width / 2 - w / 2;
    const y = VIEW.height / 2 - h / 2;
    c.fillStyle = 'rgba(20,14,8,0.88)';
    c.beginPath();
    c.roundRect(x, y, w, h, 14);
    c.fill();
    c.strokeStyle = accent || '#c96f2e';
    c.lineWidth = 2.5;
    c.stroke();
    c.fillStyle = '#ffd27a';
    c.font = `bold 30px ${FONT}`;
    c.textAlign = 'center';
    c.fillText(title, VIEW.width / 2, y + 52);
    c.fillStyle = PALETTE.hudParchment;
    c.font = `15px ${FONT}`;
    lines.forEach((line, i) => c.fillText(line, VIEW.width / 2, y + 92 + i * 26));
    c.restore();
  }

  function draw(g) {
    const { world, player, wolves, rabbits, screen } = g;
    const time = world.state.time;
    const light = world.lightLevel();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    const cam = camera(player);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawGround(ctx, world, light, time);
    // Everything that stands in the world, drawn in depth order.
    const items = [];
    for (const t of world.state.trees) if (t.hp > 0) items.push({ y: t.y, f: (c) => drawTree(c, t, light, time) });
    for (const r of world.state.rocks) if (r.hp > 0) items.push({ y: r.y, f: (c) => drawRock(c, r, light) });
    for (const b of world.state.bushes) items.push({ y: b.y, f: (c) => drawBush(c, b) });
    for (const gr of world.state.grass) {
      if (gr.fiber <= 0) continue;
      items.push({ y: gr.y, f: (c) => {
        c.strokeStyle = '#7fae56';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(gr.x - 5, gr.y);
        c.lineTo(gr.x - 7, gr.y - 12 * gr.size);
        c.moveTo(gr.x, gr.y);
        c.lineTo(gr.x, gr.y - 14 * gr.size);
        c.moveTo(gr.x + 5, gr.y);
        c.lineTo(gr.x + 7, gr.y - 12 * gr.size);
        c.stroke();
      } });
    }
    for (const l of world.state.logs) {
      if (l.wood <= 0) continue;
      items.push({ y: l.y, f: (c) => {
        c.fillStyle = '#7a5230';
        c.beginPath();
        c.roundRect(l.x - 20, l.y - 7, 40, 14, 6);
        c.fill();
        c.fillStyle = '#c9a06a';
        c.beginPath();
        c.arc(l.x - 20, l.y, 7, 0, Math.PI * 2);
        c.fill();
      } });
    }
    for (const f of world.state.fires) items.push({ y: f.y, f: (c) => drawFire(c, f, time) });
    for (const r of rabbits) items.push({ y: r.y, f: (c) => drawRabbit(c, r) });
    for (const w of wolves) items.push({ y: w.y, f: (c) => drawWolf(c, w, time) });
    items.push({ y: player.y, f: (c) => drawPlayer(c, player, time) });
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.f(ctx);
    drawParticles(ctx, world);
    ctx.restore();
    drawLighting(ctx, world, player, light, cam);
    // Rain streaks over everything, day or night.
    if (world.state.weather !== 'clear') {
      ctx.save();
      ctx.strokeStyle = 'rgba(170,200,220,0.25)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 197 + time * 60) % VIEW.width;
        const ry = (i * 331 + time * 420) % VIEW.height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 18);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Vignette: darkened corners, so the middle of the frame reads first.
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(ctx, g);
    if (screen === SCREEN_TITLE) {
      drawHUD(ctx, g);
      drawPanel(ctx, 'EMBERWOOD', [
        'Survive the Ashen Vale. Gather by day, endure the wolves by night,',
        'raise the Signal Beacon and hold until dawn to be rescued.',
        '',
        'Click to begin — WASD to move, mouse to aim, click to use your tool.',
      ], '#c96f2e');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel(ctx, 'Paused', ['Take a breath. The vale waits.', 'Press P or Esc to return.'], '#8a6f3c');
    } else if (screen === SCREEN_OVER) {
      drawPanel(ctx, 'The Vale Claims You', [
        `You survived ${world.state.day} day${world.state.day === 1 ? '' : 's'} — ${world.state.stats.gathered} gathered, ${world.state.stats.kills} creatures taken.`,
        `Best so far: ${g.best} day${g.best === 1 ? '' : 's'}.`,
        'Click to try again.',
      ], '#8a3a2a');
    } else if (screen === SCREEN_WIN) {
      drawPanel(ctx, 'Rescued!', [
        `At dawn the boat saw your beacon. You survived ${world.state.day} day${world.state.day === 1 ? '' : 's'} in the Ashen Vale.`,
        `${world.state.stats.gathered} gathered · ${world.state.stats.built} built · ${world.state.stats.kills} creatures taken.`,
        'Click to play again.',
      ], '#7fb069');
    }
  }

  return { draw, resize };
}
