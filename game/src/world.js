// Emberfall — the world: generation, the day/night clock, hunger and health,
// gathering, crafting, building, and the wolves that hunt after dark.
// Everything the renderer paints comes from this state, and every verb the
// player uses (gather, eat, craft, build, swing) lives here.
import {
  DAY_LENGTH, FOODS, NIGHT_END, NIGHT_START, NODES, PLAYER,
  RECIPES, SCORE, WOLF, WORLD,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;
export const EVENT_DAY = 16;
export const EVENT_WOLF_DOWN = 32;

const WALL_RADIUS = 26;
const CAMPFIRE_LIGHT = 320;
const SHELTER_RADIUS = 130;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** 0 = full daylight, 1 = full night, smooth through dawn and dusk. */
export function darknessAt(phase) {
  if (phase < 0.45) return 0;
  if (phase < NIGHT_START) return (phase - 0.45) / (NIGHT_START - 0.45) * 0.55;
  if (phase < NIGHT_END) return 0.55 + ((phase - NIGHT_START) / (NIGHT_END - NIGHT_START)) * 0.45;
  return 1 - ((phase - NIGHT_END) / (1 - NIGHT_END)) * 1;
}

export function phaseName(phase) {
  if (phase < 0.08) return 'Dawn';
  if (phase < 0.42) return 'Day';
  if (phase < NIGHT_START) return 'Dusk';
  if (phase < 0.9) return 'Night';
  return 'Dawn';
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const state = {
    seed,
    time: 0,
    day: 1,
    phase: 0.12,
    player: freshPlayer(),
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    nodes: [],
    structures: [],
    wolves: [],
    particles: [],
    floaters: [],
    gathered: 0,
    wolvesSlain: 0,
    built: 0,
    crafted: 0,
    score: 0,
    banner: null,
    gameOver: false,
    overStats: null,
    wolvesSpawnedTonight: 0,
    wolvesTargetTonight: 0,
    message: '',
    messageUntil: 0,
    shake: 0,
  };
  scatterNodes(state, rng);
  // Methods close over `state` so callers use world.step(dt, cmd) and the
  // renderer can keep one reference to state across a reset.
  return {
    state,
    step: (dt, cmd) => stepState(state, dt, cmd),
    reset: () => {
      const fresh = createWorld(seed);
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, fresh.state);
    },
    craft: (recipeId) => craftState(state, recipeId),
    buildAt: (recipeId, x, y) => buildState(state, recipeId, x, y),
    canAfford: (cost) => canAfford(state, cost),
    nearestNode: () => nearestNode(state),
    scoreBreakdown: () => scoreBreakdownState(state),
  };
}

function freshPlayer() {
  return {
    x: WORLD.width / 2, y: WORLD.height / 2,
    face: -Math.PI / 2, moving: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    attackTimer: 0, attackCooldown: 0, swing: 0,
    hurtTimer: 0, lastHurtAt: -99,
    gatherNode: null, gatherProgress: 0,
    hasAxe: false, hasSpear: false, hasTorch: false,
    nearFire: false, nearShelter: false,
  };
}

function scatterNodes(state, rng) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  for (const [kind, spec] of Object.entries(NODES)) {
    for (let i = 0; i < spec.count; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = 90 + rng() * (WORLD.width - 180);
        y = 90 + rng() * (WORLD.height - 180);
        tries += 1;
      } while (tries < 20 && dist(x, y, cx, cy) < 130);
      state.nodes.push({ kind, x, y, id: `${kind}-${i}`, hiddenUntil: 0, sway: rng() * Math.PI * 2 });
    }
  }
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, life: 1.4, maxLife: 1.4, color: color ?? '#fff' });
}

function burst(state, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, maxLife: 0.7, color, size: 3 + Math.random() * 3 });
  }
}

function say(state, text) {
  state.message = text;
  state.messageUntil = state.time + 3.5;
}

function canAfford(state, cost) {
  return Object.entries(cost).every(([key, amount]) => (state.inv[key] ?? 0) >= amount);
}

function pay(state, cost) {
  for (const [key, amount] of Object.entries(cost)) state.inv[key] -= amount;
}

function craftState(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId && r.kind === 'craft');
  if (!recipe || state.gameOver) return false;
  if (recipeId === 'axe' && state.player.hasAxe) return false;
  if (recipeId === 'spear' && state.player.hasSpear) return false;
  if (recipeId === 'torch' && state.player.hasTorch) return false;
  if (!canAfford(state, recipe.cost)) { say(state, `Need more for ${recipe.name}`); return false; }
  pay(state, recipe.cost);
  if (recipeId === 'axe') state.player.hasAxe = true;
  if (recipeId === 'spear') state.player.hasSpear = true;
  if (recipeId === 'torch') state.player.hasTorch = true;
  state.crafted += 1;
  state.score += SCORE.perCraft;
  addFloater(state, state.player.x, state.player.y - 34, `Crafted ${recipe.name}!`, '#ffd23e');
  burst(state, state.player.x, state.player.y, '#ffd23e', 14, 120);
  return true;
}

function buildState(state, recipeId, x, y) {
  const recipe = RECIPES.find((r) => r.id === recipeId && r.kind === 'build');
  if (!recipe || state.gameOver) return false;
  if (!canAfford(state, recipe.cost)) { say(state, `Need more for ${recipe.name}`); return false; }
  const px = clamp(x, 60, WORLD.width - 60);
  const py = clamp(y, 60, WORLD.height - 60);
  if (dist(px, py, state.player.x, state.player.y) < 46) { say(state, 'Too close to you — step back'); return false; }
  for (const s of state.structures) {
    if (dist(px, py, s.x, s.y) < (s.kind === 'wall' ? 40 : 70)) { say(state, 'Too close to another build'); return false; }
  }
  for (const n of state.nodes) {
    if (n.hiddenUntil <= state.time && dist(px, py, n.x, n.y) < 46) { say(state, 'Something grows there'); return false; }
  }
  pay(state, recipe.cost);
  const hp = recipeId === 'wall' ? 30 : 999;
  state.structures.push({ kind: recipeId, x: px, y: py, hp, lit: recipeId === 'campfire' });
  state.built += 1;
  state.score += SCORE.perBuild;
  addFloater(state, px, py - 30, `${recipe.name} built!`, '#9fe08a');
  burst(state, px, py, '#c9a86a', 12, 100);
  return true;
}

function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const n of state.nodes) {
    if (n.hiddenUntil > state.time) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function eatFood(state, kind) {
  if (state.gameOver) return false;
  if ((state.inv[kind] ?? 0) <= 0) { say(state, `No ${FOODS[kind].label.toLowerCase()}s to eat`); return false; }
  if (state.player.hunger >= PLAYER.maxHunger && state.player.health >= PLAYER.maxHealth) {
    say(state, 'Already full and healthy');
    return false;
  }
  state.inv[kind] -= 1;
  state.player.hunger = clamp(state.player.hunger + FOODS[kind].hunger, 0, PLAYER.maxHunger);
  state.player.health = clamp(state.player.health + FOODS[kind].health, 0, PLAYER.maxHealth);
  addFloater(state, state.player.x, state.player.y - 34, `+${FOODS[kind].hunger} hunger`, '#ffb347');
  return true;
}

function damagePlayer(state, amount, fromX, fromY) {
  const p = state.player;
  p.health -= amount;
  p.hurtTimer = 0.35;
  p.lastHurtAt = state.time;
  state.shake = Math.max(state.shake, 7);
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  p.x = clamp(p.x + Math.cos(a) * 22, 20, WORLD.width - 20);
  p.y = clamp(p.y + Math.sin(a) * 22, 20, WORLD.height - 20);
  burst(state, p.x, p.y, '#e04848', 10, 130);
}

function swingWeapon(state) {
  const p = state.player;
  if (p.attackCooldown > 0 || state.gameOver) return;
  p.attackCooldown = PLAYER.attackCooldown;
  p.attackTimer = 0.22;
  p.swing = p.face;
  const reach = p.hasSpear ? 74 : PLAYER.attackRange;
  const dmg = p.hasSpear ? 3 : p.hasAxe ? 2 : 1;
  let hitAny = false;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > reach + WOLF.radius) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > PLAYER.attackArc) continue;
    w.hp -= dmg;
    const ka = Math.atan2(w.y - p.y, w.x - p.x);
    w.x = clamp(w.x + Math.cos(ka) * 26, 20, WORLD.width - 20);
    w.y = clamp(w.y + Math.sin(ka) * 26, 20, WORLD.height - 20);
    burst(state, w.x, w.y, '#ffd23e', 8, 140);
    addFloater(state, w.x, w.y - 22, `-${dmg}`, '#ffd23e');
    hitAny = true;
  }
  if (!hitAny) burst(state, p.x + Math.cos(p.face) * 44, p.y + Math.sin(p.face) * 44, 'rgba(255,255,255,0.5)', 4, 60);
}

function spawnWolf(state, nearX, nearY) {
  const angle = Math.random() * Math.PI * 2;
  const r = 620 + Math.random() * 260;
  const x = clamp(nearX + Math.cos(angle) * r, 40, WORLD.width - 40);
  const y = clamp(nearY + Math.sin(angle) * r, 40, WORLD.height - 40);
  state.wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, growl: 0, flash: 0 });
}

function stepState(state, dt, cmd) {
  if (state.gameOver) return EVENT_NONE;
  let events = EVENT_NONE;
  state.time += dt;
  const prevPhase = state.phase;
  state.phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
  const dark = darknessAt(state.phase);
  const night = dark > 0.55;

  // A new day dawns: heal a little, score the survived night, banner it.
  if (prevPhase > 0.9 && state.phase < 0.1 && state.time > 5) {
    state.day += 1;
    state.score += SCORE.perDay;
    state.player.health = clamp(state.player.health + 12, 0, PLAYER.maxHealth);
    state.banner = { text: `Day ${state.day}`, sub: 'You survived the night', until: state.time + 3 };
    state.wolvesSpawnedTonight = 0;
    events |= EVENT_DAY;
  }

  // Night falls: decide how many wolves this night brings.
  if (night && state.wolvesTargetTonight === 0) {
    state.wolvesTargetTonight = Math.min(2 + state.day, 6);
  }
  if (night && state.wolvesSpawnedTonight < state.wolvesTargetTonight && Math.random() < dt * 0.5) {
    spawnWolf(state, state.player.x, state.player.y);
    state.wolvesSpawnedTonight += 1;
  }
  if (!night) state.wolvesTargetTonight = 0;

  const p = state.player;
  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  state.shake = Math.max(0, state.shake - dt * 30);

  // Movement, blocked softly by trees, rocks and walls.
  const len = Math.hypot(cmd.mx, cmd.my);
  p.moving = len > 0.05;
  if (p.moving) {
    const nx = cmd.mx / (len || 1);
    const ny = cmd.my / (len || 1);
    p.face = Math.atan2(ny, nx);
    let nxPos = clamp(p.x + nx * PLAYER.speed * dt, 20, WORLD.width - 20);
    let nyPos = clamp(p.y + ny * PLAYER.speed * dt, 20, WORLD.height - 20);
    for (const n of state.nodes) {
      if (n.hiddenUntil > state.time) continue;
      if (n.kind !== 'tree' && n.kind !== 'oak' && n.kind !== 'rock') continue;
      const d = dist(nxPos, nyPos, n.x, n.y);
      if (d < PLAYER.radius + 20) {
        const a = Math.atan2(nyPos - n.y, nxPos - n.x);
        nxPos = n.x + Math.cos(a) * (PLAYER.radius + 20);
        nyPos = n.y + Math.sin(a) * (PLAYER.radius + 20);
      }
    }
    for (const s of state.structures) {
      if (s.kind !== 'wall') continue;
      const d = dist(nxPos, nyPos, s.x, s.y);
      if (d < PLAYER.radius + WALL_RADIUS) {
        const a = Math.atan2(nyPos - s.y, nxPos - s.x);
        nxPos = s.x + Math.cos(a) * (PLAYER.radius + WALL_RADIUS);
        nyPos = s.y + Math.sin(a) * (PLAYER.radius + WALL_RADIUS);
      }
    }
    p.x = nxPos;
    p.y = nyPos;
  }

  // Gathering: hold near a node and the ring fills; the axe halves the time.
  const node = nearestNode(state);
  if (cmd.gatherHeld && node && !p.moving) {
    const spec = NODES[node.kind];
    const rate = (p.hasAxe ? 2 : 1) / spec.time;
    p.gatherNode = node;
    p.gatherProgress += rate * dt;
    if (Math.random() < dt * 6) {
      burst(state, node.x, node.y - 10, node.kind === 'rock' ? '#b9b9c0' : '#9fe08a', 1, 40);
    }
    if (p.gatherProgress >= 1) {
      p.gatherProgress = 0;
      p.gatherNode = null;
      state.inv[spec.yield] += spec.amount;
      state.gathered += 1;
      state.score += SCORE.perGather;
      addFloater(state, node.x, node.y - 26, `+${spec.amount} ${spec.yield}`, '#cfe8a8');
      if (spec.regrows) node.hiddenUntil = state.time + spec.regrows;
      else state.nodes = state.nodes.filter((n) => n !== node);
      events |= EVENT_PICKUP;
    }
  } else {
    p.gatherNode = null;
    p.gatherProgress = 0;
  }

  if (cmd.attack) swingWeapon(state);
  if (cmd.eat === 'berry') eatFood(state, 'berry');
  if (cmd.eat === 'meat') eatFood(state, 'meat');
  if (cmd.craftId) {
    if (craftState(state, cmd.craftId)) events |= EVENT_CRAFT;
  }
  if (cmd.buildId) {
    if (buildState(state, cmd.buildId, cmd.buildX ?? p.x + 60, cmd.buildY ?? p.y + 60)) events |= EVENT_CRAFT;
  }

  // Warmth: campfire and shelter change what the night costs you.
  p.nearFire = state.structures.some((s) => s.kind === 'campfire' && dist(p.x, p.y, s.x, s.y) < CAMPFIRE_LIGHT * 0.55);
  p.nearShelter = state.structures.some((s) => s.kind === 'shelter' && dist(p.x, p.y, s.x, s.y) < SHELTER_RADIUS);
  const drain = (night ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay) * (p.nearShelter && night ? 0.5 : 1);
  p.hunger = clamp(p.hunger - drain * dt, 0, PLAYER.maxHunger);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamage * dt;
    if (Math.random() < dt * 0.5) addFloater(state, p.x, p.y - 30, 'Starving!', '#ff7a5c');
  } else if (p.hunger > PLAYER.regenHungerFloor && state.time - p.lastHurtAt > 5) {
    let regen = PLAYER.regenRate;
    if (p.nearFire) regen += 2;
    if (p.nearShelter && night) regen += 3;
    p.health = clamp(p.health + regen * dt, 0, PLAYER.maxHealth);
  }

  // Wolves: hunt the player, shy of firelight, chew through log walls.
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    w.biteTimer = Math.max(0, w.biteTimer - dt);
    w.flash = Math.max(0, w.flash - dt);
    if (w.hp <= 0) {
      state.wolves.splice(i, 1);
      state.wolvesSlain += 1;
      state.score += SCORE.perWolf;
      state.inv.meat += WOLF.meatDrop;
      addFloater(state, w.x, w.y - 24, `+${WOLF.meatDrop} meat`, '#ffb347');
      burst(state, w.x, w.y, '#8a8f9a', 16, 150);
      events |= EVENT_WOLF_DOWN;
      continue;
    }
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const fire = state.structures.find((s) => s.kind === 'campfire' && dist(w.x, w.y, s.x, s.y) < WOLF.fireKeepOut);
    const torchClose = p.hasTorch && dPlayer < 220;
    let speed = WOLF.speed * (night ? 1 : 0.55);
    let tx = p.x;
    let ty = p.y;
    if (fire) {
      // Pace around the fire's edge instead of charging through it.
      const a = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.5;
      tx = fire.x + Math.cos(a) * (WOLF.fireKeepOut + 20);
      ty = fire.y + Math.sin(a) * (WOLF.fireKeepOut + 20);
      speed *= 0.7;
    } else if (torchClose && dPlayer < WOLF.torchKeepOut) {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      tx = p.x + Math.cos(a) * (WOLF.torchKeepOut + 30);
      ty = p.y + Math.sin(a) * (WOLF.torchKeepOut + 30);
    }
    if (torchClose) speed *= 0.6;
    const dTarget = dist(w.x, w.y, tx, ty);
    if (dTarget > 4) {
      w.x += ((tx - w.x) / dTarget) * speed * dt;
      w.y += ((ty - w.y) / dTarget) * speed * dt;
    }
    // A wall in the way gets chewed, not walked through.
    for (let j = state.structures.length - 1; j >= 0; j -= 1) {
      const s = state.structures[j];
      if (s.kind !== 'wall') continue;
      if (dist(w.x, w.y, s.x, s.y) < WOLF.radius + WALL_RADIUS + 4) {
        const a = Math.atan2(w.y - s.y, w.x - s.x);
        w.x = s.x + Math.cos(a) * (WOLF.radius + WALL_RADIUS + 4);
        w.y = s.y + Math.sin(a) * (WOLF.radius + WALL_RADIUS + 4);
        s.hp -= 5 * dt;
        if (Math.random() < dt * 4) burst(state, s.x, s.y - 8, '#c9a86a', 1, 50);
        if (s.hp <= 0) {
          state.structures.splice(j, 1);
          addFloater(state, s.x, s.y - 26, 'Wall broken!', '#ff7a5c');
        }
      }
    }
    if (dPlayer < WOLF.biteRange && w.biteTimer <= 0) {
      w.biteTimer = WOLF.biteCooldown;
      damagePlayer(state, WOLF.damage, w.x, w.y);
      events |= EVENT_HIT;
    }
  }

  // Particles and floaters age out.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.y -= 26 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.banner && state.time > state.banner.until) state.banner = null;

  if (p.health <= 0) {
    p.health = 0;
    state.gameOver = true;
    state.overStats = scoreBreakdownState(state);
    events |= EVENT_OVER;
  }
  return events;
}

function scoreBreakdownState(state) {
  const s = state;
  return {
    days: s.day,
    gathered: s.gathered,
    wolvesSlain: s.wolvesSlain,
    built: s.built,
    crafted: s.crafted,
    score: s.score,
    lines: [
      `Days survived: ${s.day} x ${SCORE.perDay} = ${s.day * SCORE.perDay}`,
      `Gathered: ${s.gathered} x ${SCORE.perGather} = ${s.gathered * SCORE.perGather}`,
      `Wolves driven off: ${s.wolvesSlain} x ${SCORE.perWolf} = ${s.wolvesSlain * SCORE.perWolf}`,
      `Built: ${s.built} x ${SCORE.perBuild} = ${s.built * SCORE.perBuild}`,
      `Crafted: ${s.crafted} x ${SCORE.perCraft} = ${s.crafted * SCORE.perCraft}`,
    ],
  };
}
