// Emberfall — everything the player sees: the camera, the world (ground, trees,
// rocks, campfires, wolves, the survivor), the night with its pools of
// firelight, the HUD, the build panel, and the title / pause / game-over
// screens. All art is drawn shapes — no image files.
import { PALETTE, RECIPES, VIEW_H, VIEW_W } from './config.js';
import { darknessAt, phaseName } from './world.js';
import { hash2 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE = 64;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const darkCanvas = document.createElement('canvas');
  darkCanvas.width = VIEW_W;
  darkCanvas.height = VIEW_H;
  const darkCtx = darkCanvas.getContext('2d');

  function drawGround(state, cam, time) {
    const dark = darknessAt(state.phase);
    ctx.fillStyle = dark > 0.6 ? PALETTE.grassNight : dark > 0.25 ? PALETTE.grassDusk : PALETTE.grassDay;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(Math.ceil((cam.x + VIEW_W) / TILE), Math.ceil(2600 / TILE));
    const y1 = Math.min(Math.ceil((cam.y + VIEW_H) / TILE), Math.ceil(1800 / TILE));
    for (let ty = y0; ty < y1; ty += 1) {
      for (let tx = x0; tx < x1; tx += 1) {
        const sx = tx * TILE - cam.x;
        const sy = ty * TILE - cam.y;
        const h = hash2(tx, ty, 7);
        if (h < 0.5) {
          // A few grass blades.
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 2;
          for (let b = 0; b < 3; b += 1) {
            const bx = sx + 8 + hash2(tx, ty, 20 + b) * 48;
            const by = sy + 10 + hash2(tx, ty, 40 + b) * 44;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + 3, by - 9);
            ctx.stroke();
          }
        } else if (h < 0.62) {
          // A wildflower.
          const fx = sx + 12 + hash2(tx, ty, 60) * 40;
          const fy = sy + 12 + hash2(tx, ty, 80) * 40;
          ctx.fillStyle = hash2(tx, ty, 90) < 0.5 ? '#e8e36a' : '#e89ac0';
          ctx.beginPath();
          ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (h < 0.72) {
          // A pebble.
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.beginPath();
          ctx.ellipse(sx + 20 + hash2(tx, ty, 100) * 24, sy + 20 + hash2(tx, ty, 120) * 24, 6, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The world's edge: a ring of dark pines hems the clearing in.
    ctx.strokeStyle = 'rgba(20,40,20,0.5)';
    ctx.lineWidth = 26;
    ctx.strokeRect(13 - cam.x, 13 - cam.y, 2600, 1800);
  }

  function drawNode(state, n, cam, time) {
    if (n.hiddenUntil > state.time) return;
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -80 || x > VIEW_W + 80 || y < -100 || y > VIEW_H + 80) return;
    const sway = Math.sin(time * 1.2 + n.sway) * 2;
    if (n.kind === 'tree' || n.kind === 'oak') {
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(x - 5, y - 6, 10, 26);
      if (n.kind === 'tree') {
        ctx.fillStyle = PALETTE.pine;
        for (let i = 0; i < 3; i += 1) {
          const w = 44 - i * 11;
          const ty = y - 8 - i * 20;
          ctx.beginPath();
          ctx.moveTo(x - w / 2 + sway * (i + 1) * 0.4, ty + 16);
          ctx.lineTo(x + sway * (i + 1) * 0.4, ty - 14);
          ctx.lineTo(x + w / 2 + sway * (i + 1) * 0.4, ty + 16);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = PALETTE.oakLeaf;
        for (const [ox, oy, r] of [[-16, -22, 17], [14, -24, 18], [0, -38, 20]]) {
          ctx.beginPath();
          ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (n.kind === 'rock') {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 10);
      ctx.lineTo(x - 12, y - 16);
      ctx.lineTo(x + 10, y - 20);
      ctx.lineTo(x + 22, y + 2);
      ctx.lineTo(x + 12, y + 14);
      ctx.lineTo(x - 14, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 6);
      ctx.lineTo(x - 8, y - 12);
      ctx.lineTo(x + 8, y - 14);
      ctx.lineTo(x + 14, y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = '#3f7a2e';
      for (const [ox, oy, r] of [[-12, 0, 12], [10, 2, 13], [0, -10, 13]]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 6; i += 1) {
        const a = hash2(n.id.length, i, 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 11, y + Math.sin(a) * 8 - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (n.kind === 'tuft') {
      ctx.strokeStyle = PALETTE.fiber;
      ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 6, y + 8);
        ctx.quadraticCurveTo(x + i * 7 + sway, y - 6, x + i * 9 + sway, y - 14);
        ctx.stroke();
      }
    }
    // A node being gathered shows a progress ring.
    const p = state.player;
    if (p.gatherNode === n && p.gatherProgress > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 46, 14, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStructure(state, s, cam, time) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) return;
    if (s.kind === 'campfire') {
      // Warm glow under the fire (the night layer carves the real light).
      const glow = ctx.createRadialGradient(x, y, 8, x, y, 130);
      glow.addColorStop(0, 'rgba(255,154,46,0.35)');
      glow.addColorStop(1, 'rgba(255,154,46,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.rockDark;
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = PALETTE.trunk;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 6);
      ctx.lineTo(x + 14, y - 4);
      ctx.moveTo(x + 14, y + 6);
      ctx.lineTo(x - 14, y - 4);
      ctx.stroke();
      const flick = Math.sin(time * 9) * 3 + Math.sin(time * 23) * 1.5;
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 2);
      ctx.quadraticCurveTo(x - 12, y - 18 + flick, x, y - 30 + flick);
      ctx.quadraticCurveTo(x + 12, y - 18 + flick, x + 10, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 2);
      ctx.quadraticCurveTo(x - 6, y - 10 + flick, x, y - 18 + flick);
      ctx.quadraticCurveTo(x + 6, y - 10 + flick, x + 5, y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = '#7a5230';
      roundRect(ctx, x - 26, y - 12, 52, 24, 6);
      ctx.fill();
      ctx.strokeStyle = '#5d3c22';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 17, y - 12);
        ctx.lineTo(x + i * 17, y + 12);
        ctx.stroke();
      }
      if (s.hp < 30) {
        ctx.fillStyle = '#e04848';
        ctx.fillRect(x - 20, y - 22, 40 * (s.hp / 30), 4);
      }
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#a9805a';
      ctx.beginPath();
      ctx.moveTo(x - 42, y + 16);
      ctx.lineTo(x, y - 34);
      ctx.lineTo(x + 42, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b4a2b';
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 16);
      ctx.lineTo(x, y - 12);
      ctx.lineTo(x + 12, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a6b45';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - 34);
      ctx.lineTo(x, y - 44);
      ctx.stroke();
    }
  }

  function drawPlayer(state, cam, time) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = p.moving ? Math.sin(time * 12) * 2 : 0;
    // Swing arc while attacking.
    if (p.attackTimer > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 52, p.swing - 1.1, p.swing + 1.1);
      ctx.stroke();
    }
    // Cloak.
    ctx.fillStyle = p.hurtTimer > 0 ? '#d06060' : PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(x, y - 24 + bob);
    ctx.quadraticCurveTo(x - 15, y + 2, x - 12, y + 14);
    ctx.lineTo(x + 12, y + 14);
    ctx.quadraticCurveTo(x + 15, y + 2, x, y - 24 + bob);
    ctx.closePath();
    ctx.fill();
    // Hood + face.
    ctx.fillStyle = PALETTE.cloakDark;
    ctx.beginPath();
    ctx.arc(x, y - 22 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.face) * 4, y - 21 + bob + Math.sin(p.face) * 3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Backpack.
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 16, y - 12 + bob, 7, 12);
    // Weapon in hand.
    const hx = x + Math.cos(p.face) * 16;
    const hy = y + bob + Math.sin(p.face) * 12;
    if (p.hasSpear) {
      ctx.strokeStyle = '#8a6b45';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - Math.cos(p.face) * 18, hy - Math.sin(p.face) * 18);
      ctx.lineTo(hx + Math.cos(p.face) * 26, hy + Math.sin(p.face) * 26);
      ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(p.face) * 34, hy + Math.sin(p.face) * 34);
      ctx.lineTo(hx + Math.cos(p.face) * 24, hy + Math.sin(p.face) * 24);
      ctx.lineTo(hx + Math.cos(p.face) * 26, hy + Math.sin(p.face) * 22);
      ctx.closePath();
      ctx.fill();
    } else if (p.hasAxe) {
      ctx.strokeStyle = '#8a6b45';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(p.face) * 20, hy + Math.sin(p.face) * 20);
      ctx.stroke();
      ctx.fillStyle = '#9aa2ad';
      ctx.beginPath();
      ctx.arc(hx + Math.cos(p.face) * 22, hy + Math.sin(p.face) * 22, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.hasTorch) {
      const glow = ctx.createRadialGradient(x, y, 6, x, y, 90);
      glow.addColorStop(0, 'rgba(255,200,90,0.4)');
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 90, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWolf(state, w, cam, time) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) return;
    const run = Math.sin(time * 10 + w.x * 0.05) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = Math.atan2(state.player.y - w.y, state.player.x - w.x);
    ctx.fillStyle = w.flash > 0 ? '#c9cdd6' : PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(x, y, 20, 11, dir, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(dir) * 18, y - Math.sin(dir) * 10);
    ctx.lineTo(x - Math.cos(dir) * 30, y - Math.sin(dir) * 10 - 8 + run);
    ctx.stroke();
    // Head + ears.
    const hx = x + Math.cos(dir) * 18;
    const hy = y + Math.sin(dir) * 8;
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 8);
    ctx.lineTo(hx - 3, hy - 16);
    ctx.lineTo(hx + 1, hy - 8);
    ctx.moveTo(hx + 6, hy - 8);
    ctx.lineTo(hx + 9, hy - 16);
    ctx.lineTo(hx + 11, hy - 7);
    ctx.fill();
    ctx.fillStyle = w.flash > 0 ? '#c9cdd6' : PALETTE.wolf;
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e04848';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(dir) * 4 - 2, hy - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(hx + Math.cos(dir) * 4 + 3, hy + 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < 6) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 16, y - 26, 32, 5);
      ctx.fillStyle = '#e04848';
      ctx.fillRect(x - 15, y - 25, 30 * (w.hp / 6), 3);
    }
  }

  function drawNight(state, cam) {
    const dark = darknessAt(state.phase);
    if (dark <= 0.02) return;
    darkCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.fillStyle = `rgba(8, 14, 42, ${dark * 0.62})`;
    darkCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Punch holes of light: campfires, the torch, the shelter's lantern.
    darkCtx.globalCompositeOperation = 'destination-out';
    function hole(wx, wy, r, strength) {
      const g = darkCtx.createRadialGradient(wx - cam.x, wy - cam.y, 6, wx - cam.x, wy - cam.y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(wx - cam.x, wy - cam.y, r, 0, Math.PI * 2);
      darkCtx.fill();
    }
    for (const s of state.structures) {
      if (s.kind === 'campfire') hole(s.x, s.y, 320, 0.95);
      if (s.kind === 'shelter') hole(s.x, s.y, 150, 0.6);
    }
    hole(state.player.x, state.player.y, state.player.hasTorch ? 260 : 150, state.player.hasTorch ? 0.85 : 0.5);
    ctx.drawImage(darkCanvas, 0, 0);
    // Stars and the moon when it is properly dark.
    if (dark > 0.5) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = hash2(i, 3, 11) * VIEW_W;
        const sy = hash2(i, 5, 13) * VIEW_H * 0.5;
        ctx.globalAlpha = 0.3 + hash2(i, 7, 17) * 0.6;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      const mx = VIEW_W - 320;
      const my = 96;
      ctx.fillStyle = '#f4ecd8';
      ctx.beginPath();
      ctx.arc(mx, my, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200,190,160,0.6)';
      ctx.beginPath();
      ctx.arc(mx - 7, my - 4, 5, 0, Math.PI * 2);
      ctx.arc(mx + 6, my + 7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFloaters(state, cam) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floaters) {
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(state, cam) {
    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, ui) {
    const p = state.player;
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, 14, 12, 300, 86, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 14, 12, 300, 86, 10);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`EMBERFALL  ·  Day ${state.day} — ${phaseName(state.phase)}`, 26, 30);
    bar(ctx, 26, 44, 276, 16, p.health / 100, '#d84a4a', `HP ${Math.ceil(p.health)}`);
    bar(ctx, 26, 66, 276, 16, p.hunger / 100, '#e08a2e', `HUNGER ${Math.ceil(p.hunger)}`);

    // Day dial: a sun/moon dot travelling an arc under the label.
    const cx = VIEW_W / 2;
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, cx - 90, 12, 180, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(darknessAt(state.phase) > 0.5 ? 'NIGHT — wolves hunt' : 'DAY — gather & build', cx, 28);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, 52, 13, Math.PI, Math.PI * 2);
    ctx.stroke();
    const a = Math.PI + state.phase * Math.PI;
    const dx = cx + Math.cos(a) * 13;
    const dy = 52 + Math.sin(a) * 13;
    ctx.fillStyle = darknessAt(state.phase) > 0.5 ? '#f4ecd8' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(dx, dy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Score, top right.
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, VIEW_W - 214, 12, 200, 62, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Score ${state.score}`, VIEW_W - 28, 36);
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Best ${ui.best}   ·   Wolves ${state.wolvesSlain}`, VIEW_W - 28, 60);

    // Hotbar: the small inventory, bottom centre.
    const slots = [
      ['WOOD', state.inv.wood], ['STONE', state.inv.stone], ['BERRY', state.inv.berry],
      ['FIBER', state.inv.fiber], ['MEAT', state.inv.meat],
      [p.hasTorch ? 'TORCH ✓' : 'TORCH', p.hasTorch ? 1 : 0],
    ];
    const slotW = 86;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = (VIEW_W - totalW) / 2;
    const sy = VIEW_H - 108;
    slots.forEach(([label, count], i) => {
      ctx.fillStyle = count > 0 ? 'rgba(20,30,22,0.85)' : 'rgba(20,30,22,0.55)';
      roundRect(ctx, sx, sy, slotW, 44, 8);
      ctx.fill();
      ctx.strokeStyle = count > 0 ? PALETTE.hudEdge : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, sx, sy, slotW, 44, 8);
      ctx.stroke();
      ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx + slotW / 2, sy + 15);
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(String(count), sx + slotW / 2, sy + 33);
      sx += slotW + 8;
    });
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · E gather · Click / Space attack · Q eat berry · F eat meat · B build & craft · P pause · M mute', 16, VIEW_H - 14);

    // Toast message.
    if (state.message && state.time < state.messageUntil) {
      ctx.font = 'bold 14px system-ui, sans-serif';
      const w = ctx.measureText(state.message).width + 28;
      ctx.fillStyle = PALETTE.hudBg;
      roundRect(ctx, (VIEW_W - w) / 2, 60, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW_W / 2, 76);
    }
    // Day banner.
    if (state.banner) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 200, VIEW_W, 110);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.banner.text, VIEW_W / 2, 248);
      ctx.fillStyle = '#fff';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(state.banner.sub, VIEW_W / 2, 284);
    }
  }

  function drawBuildPanel(state, ui) {
    if (!ui.buildOpen) return;
    const px = VIEW_W - 330;
    const py = 96;
    ctx.fillStyle = 'rgba(10,16,12,0.92)';
    roundRect(ctx, px, py, 316, 46 + RECIPES.length * 62, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, 316, 46 + RECIPES.length * 62, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Build & Craft  (B to close)', px + 16, py + 26);
    RECIPES.forEach((r, i) => {
      const y = py + 40 + i * 62;
      const afford = ui.canAfford(r.cost);
      const owned = (r.id === 'axe' && state.player.hasAxe) || (r.id === 'spear' && state.player.hasSpear) || (r.id === 'torch' && state.player.hasTorch);
      ctx.fillStyle = i === ui.selectedRecipe ? 'rgba(255,210,62,0.18)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, px + 8, y, 300, 54, 8);
      ctx.fill();
      ctx.fillStyle = owned ? '#9fe08a' : afford ? '#fff' : 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`${i + 1}  ${r.name}${owned ? '  — owned' : ''}`, px + 18, y + 18);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '12px system-ui, sans-serif';
      const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      ctx.fillText(`${cost}   —   ${r.desc}`, px + 18, y + 38);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Click a recipe, or press 1–6.', px + 16, py + 46 + RECIPES.length * 62 - 8);
  }

  function drawGhost(state, ui, cam) {
    if (!ui.buildOpen || ui.selectedRecipe === null) return;
    const r = RECIPES[ui.selectedRecipe];
    if (!r || r.kind !== 'build') return;
    const m = ui.mouse();
    const wx = m.x + cam.x;
    const wy = m.y + cam.y;
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#9fe08a';
    ctx.beginPath();
    ctx.arc(wx, wy, r.id === 'wall' ? 26 : 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.name, wx, wy - 48);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,10,8,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBERFALL', VIEW_W / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText('Survive the Long Night', VIEW_W / 2, 296);
    ctx.font = '17px system-ui, sans-serif';
    const lines = [
      'Gather wood, stone, berries and fibre by day.',
      'Craft an axe, a spear and a torch — then build a campfire, walls and a shelter.',
      'When night falls the wolves come. Eat to stay alive. See the dawn.',
      '',
      'WASD move   ·   E gather   ·   Click / Space attack   ·   Q eat berry   ·   F eat meat',
      'B build & craft   ·   P pause   ·   M mute',
    ];
    lines.forEach((line, i) => {
      ctx.fillStyle = line === '' ? '#fff' : 'rgba(255,255,255,0.9)';
      ctx.fillText(line, VIEW_W / 2, 350 + i * 28);
    });
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to start', VIEW_W / 2, 590);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 626);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,8,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', VIEW_W / 2, 380);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P or Enter to keep surviving', VIEW_W / 2, 420);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6,10,8,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ff7a5c';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The night took you', VIEW_W / 2, 220);
    const stats = state.overStats;
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`You survived ${stats.days} day${stats.days === 1 ? '' : 's'}  ·  Score ${stats.score}`, VIEW_W / 2, 268);
    ctx.font = '17px system-ui, sans-serif';
    stats.lines.forEach((line, i) => {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(line, VIEW_W / 2, 316 + i * 28);
    });
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 316 + stats.lines.length * 28 + 22);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press Enter to try again', VIEW_W / 2, 316 + stats.lines.length * 28 + 62);
  }

  function draw(state, screen, ui, time) {
    // Camera follows the player, clamped to the world.
    const cam = {
      x: clamp(state.player.x - VIEW_W / 2, 0, 2600 - VIEW_W),
      y: clamp(state.player.y - VIEW_H / 2, 0, 1800 - VIEW_H),
    };
    if (screen === SCREEN_TITLE) {
      // A slow pan across the dawn clearing behind the title.
      cam.x = clamp(300 + Math.sin(time * 0.05) * 200, 0, 2600 - VIEW_W);
      cam.y = clamp(300 + Math.cos(time * 0.04) * 120, 0, 1800 - VIEW_H);
    }
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawGround(state, cam, time);
    const drawables = [];
    for (const n of state.nodes) drawables.push({ y: n.y, fn: () => drawNode(state, n, cam, time) });
    for (const s of state.structures) drawables.push({ y: s.y, fn: () => drawStructure(state, s, cam, time) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(state, w, cam, time) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state, cam, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state, cam);
    drawFloaters(state, cam);
    drawNight(state, cam);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawGhost(state, ui, cam);
    }
    ctx.restore();
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state, ui);
      drawBuildPanel(state, ui);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, ui.best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, ui.best);
  }

  return { draw };
}
